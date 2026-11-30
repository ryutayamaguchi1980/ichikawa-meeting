// 5. 商品選定・設置画面（お部屋の絵の上で設置する／場面の切り替え／動きを確かめる）

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { Pix, C } from '../gfx/pixel';
import { SW, SH, drawFigureScaled } from '../gfx/scenes';
import { drawProductIcon } from '../gfx/items';
import { paintCaseScene, mirrorX, PERSON_POS } from '../gfx/rooms';
import { PRODUCTS, PRODUCT_ORDER, OPTIONS, OPTION_ORDER, GROUP_LABEL, type ProductId, type OptionId, type ProductGroup } from '../data/products';
import { SCENE_LABEL, type CaseId, type SceneId, type ResolvedCase } from '../data/cases';
import type { Line, Speaker } from '../data/clients';
import type { Placement } from '../core/state';
import { fmtYen } from '../core/state';
import { caseOf, judgeFit, judgePlacement, missingChecks, optionFit, spotLabel } from '../systems/evaluation';
import { audio } from '../core/audio';
import { header, afterAction, clientGuard, sceneTabs } from './common';
import type { App } from './app';

interface Draft {
  caseId: CaseId;
  tool: ProductId | null;
  group: ProductGroup;
  scene: SceneId;
  placements: Placement[];
  adjustments: string[];
  explainFamily: boolean;
}

let draft: Draft | null = null;

export function renderPlacement(app: App): void {
  const { ui, game } = app;
  const s = game.s;
  const id = s.activeCase ?? game.caseAt();
  if (!id) return;
  const st = s.cases[id]!;
  const c = caseOf(s, id);
  if (!draft || draft.caseId !== id) {
    const p = st.proposal;
    draft = {
      caseId: id, tool: null, group: c.scenes.includes('bath') ? 'bath' : 'rail', scene: c.scenes[0],
      placements: p ? p.placements.map((x) => ({ ...x })) : [],
      adjustments: p ? [...p.adjustments] : [],
      explainFamily: p?.explainFamily ?? false,
    };
  }
  const d = draft;
  const isRe = !!st.proposal;
  const checks = st.checks;
  const withNishino = game.accompanied() && s.hints;
  const rerender = () => renderPlacement(app);

  // ---- 絵：お部屋の上で設置する
  ui.paint((p) => paintCaseScene(p, { scene: d.scene, c, placements: d.placements, adjustments: d.adjustments, person: null }));
  ui.clearOverlay();
  sceneTabs(app, c.scenes, d.scene, (sc) => { d.scene = sc; rerender(); });
  for (const sp of c.spots.filter((x) => x.scene === d.scene)) {
    const placed = d.placements.find((x) => x.spot === sp.id);
    const x = mirrorX(c, d.scene, sp.x);
    const adv = advice(sp.id);
    ui.overlay.append(h('button', {
      class: `spot-marker ${placed ? 'on' : ''}`,
      style: `left:${(x / SW) * 100}%;top:${(Math.min(sp.floor - 30, 150) / SH) * 100}%`,
      'aria-label': sp.label,
      onclick: () => tapSpot(sp.id),
    }, h('span', { class: 'sm-letter' }, sp.label.charAt(0)), adv ? h('span', { class: `sm-adv ${adv.cls}` }, adv.mark) : null));
  }

  function advice(spot: string): { mark: string; cls: string } | null {
    if (!withNishino || !d.tool) return null;
    const f = judgePlacement(c, { product: d.tool, spot }, d.adjustments);
    return f.level === 'good' ? { mark: '◎', cls: 'good' } : f.level === 'partial' ? { mark: '△', cls: 'mid' } : { mark: '×', cls: 'bad' };
  }

  function tapSpot(spot: string) {
    if (ui.busy) return;
    const placed = d.placements.find((x) => x.spot === spot);
    if (!d.tool) {
      if (placed) {
        audio.play('cancel');
        d.placements = d.placements.filter((x) => x !== placed);
        rerender();
        return;
      }
      audio.play('warn');
      void ui.say([{ who: 'narration', text: '先に、置きたい用具を下の一覧から選んでください。' }]);
      return;
    }
    if (placed) {
      placed.product = d.tool;
      placed.option = undefined;
    } else {
      if (d.placements.length >= c.maxPlacements) {
        audio.play('warn');
        void ui.say([{ who: 'narration', text: `このお宅で一度に提案できるのは${c.maxPlacements}点までです。いらないものを外してください。` }]);
        return;
      }
      d.placements.push({ product: d.tool, spot });
    }
    audio.play('confirm');
    rerender();
  }

  // ---- 用具の一覧（種類ごとのタブ）
  const groups = (['rail', 'walk', 'bath', 'other'] as ProductGroup[]).filter((g) => PRODUCT_ORDER.some((p) => PRODUCTS[p].group === g));
  const groupTabs = h('div', { class: 'who-tabs' }, ...groups.map((g) => h('button', {
    class: `who-tab ${d.group === g ? 'on' : ''}`,
    onclick: () => { audio.play('click'); d.group = g; rerender(); },
  }, GROUP_LABEL[g])));
  const cards = h('div', { class: 'product-grid compact' }, ...PRODUCT_ORDER.filter((pid) => PRODUCTS[pid].group === d.group).map((pid) => {
    const def = PRODUCTS[pid];
    const cv = h('canvas', { class: 'product-icon' });
    drawProductIcon(new Pix(cv, 48, 48), pid);
    const sel = d.tool === pid;
    return h('div', { class: `product-card ${sel ? 'on' : ''}` },
      h('button', { class: 'product-pick', 'aria-pressed': String(sel), onclick: () => { if (ui.busy) return; audio.play('click'); d.tool = pid; rerender(); } },
        cv, h('span', { class: 'pc-name' }, def.name), h('span', { class: 'pc-kind' }, `${def.kind}${def.salePrice ? '（販売）' : ''}`)),
      h('button', { class: 'btn small pc-more', onclick: () => showProduct(pid) }, '詳しく'),
    );
  }));

  function showProduct(pid: ProductId) {
    const def = PRODUCTS[pid];
    const cv = h('canvas', { class: 'product-icon big' });
    drawProductIcon(new Pix(cv, 48, 48), pid);
    const sec = (t: string, items: string[]) => h('div', { class: 'pd-sec' }, h('h3', {}, t), h('ul', {}, ...items.map((i) => h('li', {}, i))));
    void ui.modal(def.name, h('div', { class: 'product-detail' },
      h('div', { class: 'pd-head' }, cv, h('div', {}, h('div', { class: 'pc-kind' }, def.kind), h('p', {}, def.tagline))),
      sec('特徴', def.features), sec('用途', def.uses), sec('適合条件', def.conditions), sec('注意点', def.cautions),
      h('p', { class: 'note' }, def.rentPerDay ? `レンタル：1日あたり${fmtYen(def.rentPerDay)}（ゲーム内の仮の金額）` : `販売：${fmtYen(def.salePrice ?? 0)}（入浴用品などはレンタルではなく販売です）`),
      def.hasOptions ? h('p', { class: 'note' }, `付属手すり：${OPTION_ORDER.map((o) => OPTIONS[o].name).join('・')}`) : null,
      h('p', { class: 'note' }, '※ 商品名は架空です。'),
    ));
  }

  // ---- 提案の一覧（付属手すりの選択つき）
  const list = h('div', { class: 'placement-list' },
    d.placements.length
      ? h('ul', {}, ...d.placements.map((pl) => h('li', {},
          h('span', {},
            `${spotLabel(c, pl.spot)}：${PRODUCTS[pl.product].name}`,
            PRODUCTS[pl.product].hasOptions
              ? h('span', { class: 'option-row' }, ...([undefined, ...OPTION_ORDER] as (OptionId | undefined)[]).map((op) => h('button', {
                  class: `btn small ${pl.option === op ? 'on' : ''}`,
                  onclick: () => {
                    audio.play('click');
                    pl.option = op;
                    if (withNishino && op) {
                      const f = optionFit(c, pl);
                      void ui.say([{ who: 'nishino', text: f && f.ok ? `うん、${OPTIONS[op].name}で合ってる。${f.reason}` : `うーん、${f ? f.reason : 'ここには合わないな。'}`, face: f && f.ok ? 'smile' : 'worry' }]);
                    }
                    rerender();
                  },
                }, op ? `＋${OPTIONS[op].name}` : '付属なし')))
              : null,
          ),
          h('button', { class: 'btn small', onclick: () => { audio.play('cancel'); d.placements = d.placements.filter((x) => x !== pl); rerender(); } }, '外す'),
        )))
      : h('p', { class: 'note' }, 'まだ何も置いていません。用具を選んでから、絵の中の丸い印をタップします。'),
  );

  const adjBtns = c.adjustments.length
    ? h('div', { class: 'btn-grid compact' }, ...c.adjustments.map((a) => {
        const unlocked = checks.includes(a.unlockedBy);
        const on = d.adjustments.includes(a.id);
        const lbl = c.checks.find((x) => x.id === a.unlockedBy)?.label ?? '';
        return h('button', {
          class: `btn choice-btn ${on ? 'on' : ''} ${unlocked ? '' : 'locked'}`,
          onclick: () => {
            if (ui.busy) return;
            if (!unlocked) {
              audio.play('warn');
              void ui.say([{ who: 'narration', text: `「${lbl}」を確認していないので、この調整が必要かどうか判断できない。` }]);
              return;
            }
            audio.play('click');
            d.adjustments = on ? d.adjustments.filter((x) => x !== a.id) : [...d.adjustments, a.id];
            rerender();
          },
        }, h('span', { class: 'btn-label' }, `${on ? '■' : '□'} ${a.label}`), h('span', { class: 'btn-sub' }, unlocked ? a.desc : `未確認（${lbl}）`));
      }))
    : h('p', { class: 'note' }, 'このお宅で必要な環境の調整は、特にありません。');

  const famBtn = h('button', {
    class: `btn choice-btn ${d.explainFamily ? 'on' : ''}`,
    onclick: () => { if (ui.busy) return; audio.play('click'); d.explainFamily = !d.explainFamily; rerender(); },
  }, h('span', { class: 'btn-label' }, `${d.explainFamily ? '■' : '□'} ご家族にも使い方と注意点を説明する`), h('span', { class: 'btn-sub' }, '＋10分'));

  const memo = h('details', { class: 'memo-box' },
    h('summary', {}, `確認できた情報（${checks.length}/${c.checks.length}）`),
    h('ul', {}, ...c.checks.map((x) => h('li', { class: checks.includes(x.id) ? 'ok' : 'ng' }, checks.includes(x.id) ? x.memo : `${x.label}：未確認`))),
  );

  const minutes = game.installMinutes(id, d.placements.length) + (d.explainFamily ? 10 : 0);
  const parts = (pls: Placement[]) => pls.reduce((a, pl) => a + (pl.option ? OPTIONS[pl.option].price : 0), 0);
  const proposal = () => ({ placements: d.placements.map((x) => ({ ...x })), adjustments: [...d.adjustments], explainFamily: d.explainFamily });

  const install = () => {
    const pr = proposal();
    const missing = missingChecks(c, { ...pr, day: s.day }, checks);
    if (missing.length) {
      audio.play('warn');
      void ui.modal('安全確認が不足しています', h('div', {},
        h('p', {}, 'このままでは安全に納品できません。次の項目を確認してください。'),
        h('ul', {}, ...missing.map((m) => h('li', {}, `${c.checks.find((x) => x.id === m)?.label}（${SCENE_LABEL[c.checks.find((x) => x.id === m)!.scene]}）`))),
      ), [{ label: '選び直す' }, { label: '確認しに戻る', primary: true, onClick: goBack }]);
      return;
    }
    clientGuard(app, minutes, id, () => confirmInstall(pr));
  };
  const confirmInstall = (pr: ReturnType<typeof proposal>) => {
    void ui.modal(isRe ? 'この内容で再提案しますか？' : 'この内容で設置しますか？', h('div', {},
      pr.placements.length ? h('ul', {}, ...pr.placements.map((pl) => h('li', {}, `${spotLabel(c, pl.spot)}：${PRODUCTS[pl.product].name}${pl.option ? `＋${OPTIONS[pl.option].name}` : ''}`))) : h('p', {}, '用具：なし（環境の調整のみ）'),
      h('p', {}, `環境の調整：${pr.adjustments.length ? pr.adjustments.map((a) => c.adjustments.find((x) => x.id === a)?.label).join('、') : 'なし'}`),
      h('p', { class: 'note' }, `所要時間：${minutes}分${parts(pr.placements) ? `／付属手すりの部品代：${fmtYen(parts(pr.placements))}` : ''}`),
    ), [{ label: 'やめる' }, { label: isRe ? '再提案する' : '設置する', primary: true, onClick: () => void doInstall(pr) }]);
  };

  async function doInstall(pr: ReturnType<typeof proposal>) {
    const r = game.install(id!, pr);
    draft = null;
    const lines: Line[] = [];
    for (const pl of pr.placements) lines.push({ who: 'narration', text: `${spotLabel(c, pl.spot).slice(2)}：${PRODUCTS[pl.product].name}${pl.option ? `（${OPTIONS[pl.option].name}つき）` : ''}を設置し、ぐらつきがないことを確かめた。` });
    for (const a of pr.adjustments) lines.push({ who: 'narration', text: `${c.adjustments.find((x) => x.id === a)?.label}。` });
    lines.push({ who: 'narration', text: pr.explainFamily ? 'ご本人とご家族に、使い方と注意点を説明した。' : 'ご本人に使い方を説明した。' });
    const fit = judgeFit(c, { ...pr, day: s.day });
    lines.push(fit.solvesCore ? { who: c.speaker, text: 'おや……これなら、だいぶ楽にできそうだよ。', face: 'smile' } : { who: c.speaker, text: 'うーん……まだ大変そうだねえ。', face: 'worry' });
    if (isRe) {
      lines.push({ who: 'player', text: '（見直した内容で、もう一度生活の様子を確かめよう）' });
      game.goto('result');
    } else {
      lines.push({ who: 'player', text: '2日後に、使い心地を伺いに来ますね。' });
      game.goto('home');
    }
    await afterAction(app, { lines: [...lines, ...r.lines], toasts: [{ text: `設置 ${pr.placements.length}点`, tone: 'info' }, ...r.toasts] });
  }

  function goBack() {
    game.goto('home');
    app.render();
  }

  ui.setPanel(
    header(isRe ? '再提案（用具の選定・設置）' : '用具の選定・設置', `${c.name}様　｜　最大${c.maxPlacements}点　｜　希望：${c.goal}`),
    h('div', { class: 'group-title' }, `1. 用具を選ぶ${d.tool ? `（いま：${PRODUCTS[d.tool].name}）` : ''}`),
    groupTabs,
    cards,
    withNishino ? h('p', { class: 'note' }, '西野さんが同行中：用具を選ぶと、絵の中の置き場所に◎／△／×が出ます。') : null,
    h('div', { class: 'group-title' }, `2. 絵の中の置き場所をタップ（${c.scenes.map((x) => SCENE_LABEL[x]).join('・')}を切り替えられます）`),
    list,
    h('div', { class: 'group-title' }, '3. 住まいの環境の調整'),
    adjBtns,
    h('div', { class: 'group-title' }, '4. 説明・フォロー'),
    famBtn,
    memo,
  );
  ui.setBar(
    h('div', { class: 'who-card' }, h('span', { class: 'who-name' }, `提案 ${d.placements.length}/${c.maxPlacements}点`), h('span', { class: 'who-style' }, d.tool ? `${PRODUCTS[d.tool].name} → 絵の中の丸い印をタップ` : '下の一覧で用具を選ぶ')),
    h('div', { class: 'bar-actions' },
      actionBtn(ui, { label: '動きを確かめる', sub: '時間は進みません', onClick: () => void walkSim(app, c, d) }),
      actionBtn(ui, { label: 'もう一度確認する', sub: 'お宅の確認へ', onClick: goBack }),
      actionBtn(ui, { label: isRe ? '再提案して設置' : 'この内容で設置', sub: `${minutes}分`, primary: true, onClick: install }),
    ),
  );
}

/** 「動きを確かめる」：利用者さんが、生活の動線を実際に歩いて見せる */
async function walkSim(app: App, c: ResolvedCase, d: Draft): Promise<void> {
  const { ui, game } = app;
  if (ui.busy) return;
  const fit = judgeFit(c, { placements: d.placements, adjustments: d.adjustments, explainFamily: d.explainFamily, day: game.s.day });
  const needIds = new Set(c.needs.map((n) => n.id));
  const path = c.walk.filter((w) => !w.need || needIds.has(w.need));
  const scenes: SceneId[] = [];
  for (const w of path) if (scenes[scenes.length - 1] !== w.scene) scenes.push(w.scene);
  const trouble: string[] = [];
  ui.clearOverlay();
  ui.root.classList.add('talking');
  for (const scene of scenes) {
    const pts = path.filter((w) => w.scene === scene);
    await new Promise<void>((resolve) => {
      const start = performance.now();
      const per = 700;
      const dur = per * Math.max(1, pts.length - 1) + 600;
      const floor = PERSON_POS[scene].floor;
      ui.paint(
        (p) => paintCaseScene(p, { scene, c, placements: d.placements, adjustments: d.adjustments, person: null }),
        (p, t) => {
          const e = Math.min(dur, t - start);
          const seg = Math.min(pts.length - 1, Math.floor(e / per));
          const f = Math.min(1, (e - seg * per) / per);
          const a = pts[seg], b = pts[Math.min(pts.length - 1, seg + 1)];
          const x = mirrorX(c, scene, a.x + (b.x - a.x) * f);
          drawFigureScaled(p, c.speaker as Exclude<Speaker, 'narration'>, x, floor, 2, Math.floor(e / 180) % 2 ? 'walk' : 'stand', false);
          for (let i = 0; i <= seg; i++) {
            const pt = pts[i];
            if (!pt.need) continue;
            const ok = fit.covered.includes(pt.need);
            if (!ok && !game.s.hints) continue;
            bubble(p, mirrorX(c, scene, pt.x), floor - 100, ok);
          }
          if (t - start > dur) resolve();
        },
      );
    });
    for (const pt of pts) if (pt.need && !fit.covered.includes(pt.need)) trouble.push(pt.need);
  }
  ui.stopAnim();
  ui.root.classList.remove('talking');
  const labels = [...new Set(trouble)].map((n) => c.needs.find((x) => x.id === n)?.label ?? n);
  const lines: Line[] = fit.major
    ? [{ who: 'narration', text: '用具に体重をかけたとき、ぐらっと揺れた。このままでは危ない。' }]
    : !labels.length
      ? [{ who: c.speaker, text: 'うん、これなら最後まで行けそうだ。', face: 'smile' }]
      : game.s.hints
        ? [{ who: 'player', text: `（${labels.join('・')}で、動きが止まった。ここにも対策が必要だ）` }]
        : [{ who: 'narration', text: `途中で${labels.length}か所、足が止まったり、ふらついたりした所があった。` }];
  await ui.say(lines);
  renderPlacement(app);
}

function bubble(p: Pix, x: number, y: number, ok: boolean): void {
  p.ellipse(x, y, 8, 7, C.ink);
  p.ellipse(x, y, 7, 6, ok ? '#e4f2e8' : '#fff0c0');
  if (ok) {
    p.line(x - 3, y, x - 1, y + 2, '#377a66');
    p.line(x - 1, y + 2, x + 3, y - 3, '#377a66');
  } else {
    p.rect(x - 1, y - 4, 2, 5, C.red);
    p.rect(x - 1, y + 2, 2, 2, C.red);
  }
}

export function resetPlacementDraft(): void {
  draft = null;
}
