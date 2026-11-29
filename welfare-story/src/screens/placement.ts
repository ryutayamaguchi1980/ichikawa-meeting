// 5. 商品選定・設置画面（間取り図）— 複数か所への提案に対応

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { Pix } from '../gfx/pixel';
import { paintPlan, SW, SH } from '../gfx/scenes';
import { drawProductIcon } from '../gfx/items';
import { PRODUCTS, PRODUCT_ORDER, OPTIONS, OPTION_ORDER, type ProductId, type OptionId } from '../data/products';
import { POSITIONS, POSITION_ORDER, ADJUSTMENTS, PLAN, MAX_PLACEMENTS, type PositionId, type AdjustId } from '../data/floorplan';
import { SATO_CHECKS, type Line, type SatoCheckId } from '../data/clients';
import type { Placement } from '../core/state';
import { judgeFit, judgePlacement, missingSafetyChecks, optionFit } from '../systems/evaluation';
import { fmtYen } from '../core/state';
import { audio } from '../core/audio';
import { header, afterAction, clientGuard } from './common';
import type { App } from './app';

interface Draft {
  tool: ProductId | null;
  placements: Placement[];
  adjustments: AdjustId[];
  explainFamily: boolean;
}

let draft: Draft | null = null;

const checkLabel = (id: SatoCheckId) => SATO_CHECKS.find((c) => c.id === id)!.label;

export function renderPlacement(app: App): void {
  const { ui, game } = app;
  const st = game.s.sato;
  if (!draft) {
    const p = st.proposal;
    draft = p
      ? { tool: null, placements: p.placements.map((x) => ({ ...x })), adjustments: [...p.adjustments], explainFamily: p.explainFamily }
      : { tool: null, placements: [], adjustments: [], explainFamily: false };
  }
  const d = draft;
  const isRe = !!st.proposal;
  const checks = st.checks;
  const products = PRODUCT_ORDER;
  const withNishino = game.accompanied();

  ui.paint((p) =>
    paintPlan(p, {
      placements: d.placements,
      rug: !d.adjustments.includes('removeRug'),
      clothesCase: !d.adjustments.includes('moveCase'),
      showBeam: checks.includes('floor'),
      showRug: checks.includes('rug'),
      showRoute: checks.includes('route'),
    }),
  );
  ui.clearOverlay();
  const label = (x: number, y: number, text: string, cls = '') =>
    ui.overlay.append(h('div', { class: `plan-label ${cls}`, style: `left:${(x / SW) * 100}%;top:${(y / SH) * 100}%` }, text));
  label(PLAN.bedroom.x + 110, PLAN.bedroom.y + 92, '寝室');
  label(PLAN.hall.x + 34, PLAN.hall.y + 24, '廊下');
  label(PLAN.toilet.x + 22, PLAN.toilet.y + 4, 'トイレ');
  label(PLAN.bed.x + 10, PLAN.bed.y + 70, 'ベッド');
  label(PLAN.bed.x + 14, PLAN.bed.y + 6, '枕', 'tiny');
  label(PLAN.chest.x + 6, PLAN.chest.y + 2, 'タンス', 'tiny');
  if (checks.includes('floor')) label(PLAN.bedroom.x + 120, PLAN.beamY - 10, '梁（天井）', 'tiny warn');
  for (const id of POSITION_ORDER) {
    const pos = POSITIONS[id];
    const placed = d.placements.find((x) => x.position === id);
    ui.overlay.append(h('button', {
      class: `plan-marker ${placed ? 'on' : ''}`,
      style: `left:${(pos.x / SW) * 100}%;top:${(pos.y / SH) * 100}%`,
      'aria-label': pos.label,
      onclick: () => tapPosition(id),
    }, pos.label.charAt(0)));
  }

  const rerender = () => renderPlacement(app);
  function tapPosition(id: PositionId) {
    if (ui.busy) return;
    const placed = d.placements.find((x) => x.position === id);
    if (!d.tool) {
      if (placed) {
        audio.play('cancel');
        d.placements = d.placements.filter((x) => x !== placed);
        rerender();
        return;
      }
      audio.play('warn');
      void ui.say([{ who: 'narration', text: '先に、置きたい福祉用具を「1. 福祉用具を選ぶ」から選んでください。' }]);
      return;
    }
    if (placed) {
      placed.product = d.tool;
    } else {
      if (d.placements.length >= MAX_PLACEMENTS) {
        audio.play('warn');
        void ui.say([{ who: 'narration', text: `一度に提案できるのは${MAX_PLACEMENTS}か所までです。いらないものを外してください。` }]);
        return;
      }
      d.placements.push({ product: d.tool, position: id });
    }
    audio.play('confirm');
    rerender();
  }

  // 商品カード
  const card = (id: ProductId) => {
    const def = PRODUCTS[id];
    const cv = h('canvas', { class: 'product-icon' });
    drawProductIcon(new Pix(cv, 48, 48), id);
    const sel = d.tool === id;
    return h('div', { class: `product-card ${sel ? 'on' : ''}` },
      h('button', {
        class: 'product-pick',
        'aria-pressed': String(sel),
        onclick: () => {
          if (ui.busy) return;
          audio.play('click');
          d.tool = id;
          rerender();
        },
      }, cv, h('span', { class: 'pc-name' }, def.name), h('span', { class: 'pc-kind' }, def.kind)),
      h('button', { class: 'btn small pc-more', onclick: () => showProduct(id) }, '詳しく'),
    );
  };
  function showProduct(id: ProductId) {
    const def = PRODUCTS[id];
    const cv = h('canvas', { class: 'product-icon big' });
    drawProductIcon(new Pix(cv, 48, 48), id);
    const sec = (t: string, items: string[]) => h('div', { class: 'pd-sec' }, h('h3', {}, t), h('ul', {}, ...items.map((i) => h('li', {}, i))));
    void ui.modal(def.name, h('div', { class: 'product-detail' },
      h('div', { class: 'pd-head' }, cv, h('div', {}, h('div', { class: 'pc-kind' }, def.kind), h('p', {}, def.tagline))),
      sec('特徴', def.features), sec('用途', def.uses), sec('適合条件', def.conditions), sec('注意点', def.cautions),
      h('p', { class: 'note' }, `設置前に必要な確認：${def.requiredChecks.map(checkLabel).join('・')}`),
      h('p', { class: 'note' }, '※ 商品名は仮名称です。'),
    ));
  }

  // 西野さんが同行していれば、選んでいる道具の置き場所の良し悪しを教えてくれる
  const advice = (id: PositionId): string => {
    if (!withNishino || !d.tool) return '';
    const f = judgePlacement({ product: d.tool, position: id }, { adjustments: d.adjustments });
    return f.level === 'good' ? '◎西野：ここはいい' : f.level === 'partial' ? '△西野：優先度は低い' : '×西野：ここはだめだ';
  };
  const posBtns = h('div', { class: 'btn-grid compact' }, ...POSITION_ORDER.map((id) => {
    const pos = POSITIONS[id];
    const placed = d.placements.find((x) => x.position === id);
    const adv = advice(id);
    return h('button', { class: `btn choice-btn ${placed ? 'on' : ''}`, onclick: () => tapPosition(id) },
      h('span', { class: 'btn-label' }, pos.label + (adv ? `　${adv.slice(0, 1)}` : '')),
      h('span', { class: 'btn-sub' }, adv ? adv.slice(1) : placed ? `設置：${PRODUCTS[placed.product].name}` : pos.desc));
  }));

  const list = h('div', { class: 'placement-list' },
    d.placements.length
      ? h('ul', {}, ...d.placements.map((pl) => h('li', {},
          h('span', {},
            `${POSITIONS[pl.position].label}：${PRODUCTS[pl.product].name}`,
            pl.product === 'bar'
              ? h('span', { class: 'option-row' }, ...[undefined, ...OPTION_ORDER].map((op) => h('button', {
                  class: `btn small ${pl.option === op ? 'on' : ''}`,
                  onclick: () => {
                    audio.play('click');
                    pl.option = op as OptionId | undefined;
                    if (withNishino && op) {
                      const f = optionFit(pl);
                      void ui.say([{ who: 'nishino', text: f && f.ok ? `うん、${OPTIONS[op as OptionId].name}で合ってる。${f.reason}` : `うーん、${f ? f.reason : 'ここには合わないな。'}`, face: f && f.ok ? 'smile' : 'worry' }]);
                    }
                    rerender();
                  },
                }, op ? `＋${OPTIONS[op as OptionId].name}（${fmtYen(OPTIONS[op as OptionId].price)}）` : '付属なし')))
              : null,
          ),
          h('button', {
            class: 'btn small',
            onclick: () => {
              audio.play('cancel');
              d.placements = d.placements.filter((x) => x !== pl);
              rerender();
            },
          }, '外す'),
        )))
      : h('p', { class: 'note' }, 'まだ何も置いていません。福祉用具を選んでから、場所（A〜E）をタップします。'),
  );

  const adjBtns = h('div', { class: 'btn-grid compact' }, ...(Object.keys(ADJUSTMENTS) as AdjustId[]).map((id) => {
    const a = ADJUSTMENTS[id];
    const unlocked = checks.includes(a.unlockedBy);
    const on = d.adjustments.includes(id);
    return h('button', {
      class: `btn choice-btn ${on ? 'on' : ''} ${unlocked ? '' : 'locked'}`,
      onclick: () => {
        if (ui.busy) return;
        if (!unlocked) {
          audio.play('warn');
          void ui.say([{ who: 'narration', text: `「${checkLabel(a.unlockedBy)}」を確認していないので、この調整が必要かどうか判断できない。` }]);
          return;
        }
        audio.play('click');
        d.adjustments = on ? d.adjustments.filter((x) => x !== id) : [...d.adjustments, id];
        rerender();
      },
    }, h('span', { class: 'btn-label' }, `${on ? '■' : '□'} ${a.label}`), h('span', { class: 'btn-sub' }, unlocked ? a.desc : `未確認（${checkLabel(a.unlockedBy)}）`));
  }));

  const famBtn = h('button', {
    class: `btn choice-btn ${d.explainFamily ? 'on' : ''}`,
    onclick: () => {
      if (ui.busy) return;
      audio.play('click');
      d.explainFamily = !d.explainFamily;
      rerender();
    },
  }, h('span', { class: 'btn-label' }, `${d.explainFamily ? '■' : '□'} 娘さんにも使い方と注意点を説明する`), h('span', { class: 'btn-sub' }, '＋10分'));

  const memo = h('details', { class: 'memo-box' },
    h('summary', {}, `確認できた情報（${checks.length}/${SATO_CHECKS.length}）`),
    h('ul', {}, ...SATO_CHECKS.map((c) => h('li', { class: checks.includes(c.id) ? 'ok' : 'ng' }, checks.includes(c.id) ? c.memo : `${c.label}：未確認`))),
  );

  const minutes = game.installMinutes(d.placements.length) + (d.explainFamily ? 10 : 0);
  const parts = (pr: { placements: Placement[] }) => pr.placements.reduce((a, pl) => a + (pl.option ? OPTIONS[pl.option].price : 0), 0);
  const proposal = () => ({ placements: d.placements.map((x) => ({ ...x })), adjustments: [...d.adjustments], explainFamily: d.explainFamily });
  const install = () => {
    const pr = proposal();
    const missing = missingSafetyChecks({ ...pr, day: game.s.day }, checks);
    if (missing.length) {
      audio.play('warn');
      void ui.modal('安全確認が不足しています', h('div', {},
        h('p', {}, 'このままでは安全に納品できません。次の項目を確認してください。'),
        h('ul', {}, ...missing.map((m) => h('li', {}, checkLabel(m)))),
        h('p', { class: 'note' }, '重大な安全条件は、確認しないまま設置できません。'),
      ), [
        { label: '選び直す' },
        { label: '確認しに戻る', primary: true, onClick: goBack },
      ]);
      return;
    }
    clientGuard(app, minutes, 'sato', () => confirmInstall(pr));
  };
  const confirmInstall = (pr: ReturnType<typeof proposal>) => {
    void ui.modal(isRe ? 'この内容で再提案しますか？' : 'この内容で設置しますか？', h('div', {},
      pr.placements.length
        ? h('ul', {}, ...pr.placements.map((pl) => h('li', {}, `${POSITIONS[pl.position].label}：${PRODUCTS[pl.product].name}（${PRODUCTS[pl.product].kind}）`)))
        : h('p', {}, '福祉用具：なし（環境の調整のみ）'),
      h('p', {}, `環境の調整：${pr.adjustments.length ? pr.adjustments.map((a) => ADJUSTMENTS[a].label).join('、') : 'なし'}`),
      h('p', {}, `説明：${pr.explainFamily ? '花子さんと娘さん' : '花子さんのみ'}`),
      h('p', { class: 'note' }, `所要時間：${minutes}分${parts(pr) ? `／付属手すりの部品代：${fmtYen(parts(pr))}` : ''}`),
    ), [
      { label: 'やめる' },
      { label: isRe ? '再提案する' : '設置する', primary: true, onClick: () => void doInstall(pr) },
    ]);
  };

  async function doInstall(pr: ReturnType<typeof proposal>) {
    const r = game.install(pr);
    draft = null;
    const lines: Line[] = [];
    for (const pl of pr.placements) {
      const where = POSITIONS[pl.position].label.slice(2);
      if (pl.product === 'bar') lines.push({ who: 'narration', text: `${where}：床と天井の間に突っ張り、緩みがないことを確かめた。${pl.option ? `${OPTIONS[pl.option].name}も取り付けた。` : ''}` });
      else if (pl.product === 'tachi' || pl.product === 'frame') lines.push({ who: 'narration', text: `${where}：ベースを床に置き、ぐらつきがないことを確かめた。` });
      else lines.push({ who: 'narration', text: `${where}：歩行車を組み立て、ブレーキの効きを確かめた。` });
    }
    if (!pr.placements.length) lines.push({ who: 'narration', text: '福祉用具は使わず、環境の調整だけを行った。' });
    if (pr.adjustments.includes('removeRug')) lines.push({ who: 'daughter', text: '敷物は片付けますね。足元が寒くないよう、靴下を用意します。' });
    if (pr.adjustments.includes('moveCase')) lines.push({ who: 'narration', text: '衣装ケースを部屋の奥へ移し、扉までの通路を広げた。' });
    lines.push({ who: 'narration', text: pr.explainFamily ? '花子さんと娘さんに、使い方と注意点を説明した。' : '花子さんに使い方を説明した。' });
    const fit = judgeFit({ ...pr, day: game.s.day });
    lines.push(fit.solvesStandup
      ? { who: 'sato', text: 'あら……すぐ横の手すりにつかまると、すっと立てるわ。', face: 'smile' }
      : { who: 'sato', text: 'うーん……ベッドから立ち上がるのは、まだ大変ねえ。', face: 'worry' });
    if (isRe) {
      lines.push({ who: 'player', text: '（見直した内容で、もう一度生活の様子を確かめよう）' });
      game.goto('result');
    } else {
      lines.push({ who: 'player', text: '2日後に、使い心地を伺いに来ますね。' });
      game.goto('home');
    }
    await afterAction(app, { lines: [...lines, ...r.lines], toasts: [{ text: `レンタル開始 ${pr.placements.length}点`, tone: 'info' }, ...r.toasts] });
  }

  function goBack() {
    // 選びかけの内容は保持したまま、お宅の確認に戻る
    game.goto('home');
    app.render();
  }

  ui.setPanel(
    header(isRe ? '再提案（商品選定・設置）' : '商品選定・設置', `佐藤花子様のお宅　間取り図　｜　最大${MAX_PLACEMENTS}か所`),
    memo,
    h('div', { class: 'group-title' }, '1. 福祉用具を選ぶ'),
    h('div', { class: 'product-grid' }, ...products.map((id) => card(id))),
    withNishino ? h('p', { class: 'note' }, '西野さんが同行中：道具を選ぶと、置き場所ごとに◎／△／×で教えてくれます。') : null,
    h('div', { class: 'group-title' }, `2. 置く場所を選ぶ（${d.tool ? `いま選んでいる道具：${PRODUCTS[d.tool].name}` : '先に道具を選んでください'}）`),
    posBtns,
    h('div', { class: 'group-title' }, `提案の内容（${d.placements.length}/${MAX_PLACEMENTS}）`),
    list,
    h('div', { class: 'group-title' }, '3. 既存環境の調整'),
    adjBtns,
    h('div', { class: 'group-title' }, '4. 説明・フォロー'),
    famBtn,
  );
  ui.setBar(
    h('div', { class: 'who-card' }, h('span', { class: 'who-name' }, `提案：${d.placements.length}/${MAX_PLACEMENTS}か所`), h('span', { class: 'who-style' }, d.tool ? `いま選んでいる道具：${PRODUCTS[d.tool].name} → 間取り図のA〜Eをタップ` : '下の一覧から道具を選び、間取り図のA〜Eをタップ')),
    h('div', { class: 'bar-actions' },
      actionBtn(ui, { label: 'もう一度確認する', sub: 'お宅の確認に戻る', onClick: goBack }),
      actionBtn(ui, { label: isRe ? '再提案して設置' : 'この内容で設置', sub: `${minutes}分`, primary: true, onClick: install }),
    ),
  );
}
