// 4. 利用者宅・アセスメント画面（ケース共通／田中様宅／鈴木様宅）

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintLivingRoom } from '../gfx/scenes';
import { paintCaseScene, isFlipped } from '../gfx/rooms';
import { TANAKA_CHECKS, TANAKA_PROFILE, TANAKA_ACTIONS, SUZUKI_CHECKS, SUZUKI_PROFILE, SUZUKI_OPTIONS, type TanakaActionId, type SuzukiOptionId } from '../data/clients';
import { PRODUCTS, type ProductId } from '../data/products';
import { SCENE_LABEL, type CaseId, type SceneId, type ResolvedCase, type Rect } from '../data/cases';
import { disease } from '../data/diseases';
import { caseOf, judgeFit, removableItems } from '../systems/evaluation';
import { SW } from '../gfx/scenes';
import { header, travelGroup, afterAction, clientGuard, guide, sceneTabs } from './common';
import type { App } from './app';

const viewScene: Partial<Record<CaseId, SceneId>> = {};

export function setViewScene(id: CaseId, scene: SceneId): void {
  viewScene[id] = scene;
}

export function renderHome(app: App): void {
  const loc = app.game.s.location;
  if (loc === 'tanakaHome') renderTanaka(app);
  else if (loc === 'suzukiHome') renderSuzuki(app);
  else {
    const id = app.game.caseAt(loc);
    if (id) renderCase(app, id);
  }
}

export function mirrorRect(c: ResolvedCase, scene: SceneId, r: Rect): Rect {
  return isFlipped(c, scene) ? { ...r, x: SW - r.x - r.w } : r;
}

/** モニタリング後は、引き上げた用具を表示しない */
function visiblePlacements(app: App, id: CaseId) {
  const st = app.game.s.cases[id]!;
  const p = st.proposal;
  if (!p) return [];
  if (!st.monitored) return p.placements;
  const fit = judgeFit(caseOf(app.game.s, id), p);
  const removed = removableItems(fit).map((r) => r.placement);
  return p.placements.filter((pl) => !removed.includes(pl));
}

function renderCase(app: App, id: CaseId): void {
  const { ui, game } = app;
  const s = game.s;
  const st = s.cases[id]!;
  const c = caseOf(s, id);
  const mode = game.caseMode(id);
  const scene = viewScene[id] ?? c.scenes[0];
  const showProducts = mode !== 'assess';
  const p = st.proposal;
  const fit = p ? judgeFit(c, p) : null;
  ui.paint((px) => paintCaseScene(px, {
    scene, c,
    placements: showProducts ? visiblePlacements(app, id) : [],
    adjustments: showProducts && p ? p.adjustments : [],
    person: { pose: scene === 'bedroom' ? 'sit' : 'stand', smile: mode === 'after' && fit?.outcome === 'A' },
  }));
  ui.clearOverlay();
  sceneTabs(app, c.scenes, scene, (sc) => { viewScene[id] = sc; renderCase(app, id); });

  const canCheck = mode === 'assess' || mode === 'after';
  if (canCheck) {
    for (const chk of c.checks.filter((x) => x.scene === scene)) {
      const done = st.checks.includes(chk.id);
      ui.hotspot(mirrorRect(c, scene, chk.hotspot), chk.label, done, () => {
        if (done) {
          void ui.say([{ who: 'narration', text: `【確認済み】${chk.memo}` }]);
          return;
        }
        clientGuard(app, game.checkMinutes(chk.minutes), id, () => afterAction(app, game.checkCase(id, chk.id)));
      });
    }
  }

  const otherScene = (sc: SceneId) => c.checks.filter((x) => x.scene === sc && !st.checks.includes(x.id)).length;
  const checklist = h('ul', { class: 'checklist' }, ...c.checks.map((chk) => {
    const done = st.checks.includes(chk.id);
    return h('li', { class: done ? 'ok' : '' }, h('span', { class: 'mark' }, done ? '✓' : '・'), `${chk.label}（${SCENE_LABEL[chk.scene]}）`, h('span', { class: 'min' }, done ? '確認済' : `${game.checkMinutes(chk.minutes)}分`));
  }));
  const dz = disease(c.disease);
  const memo = () => void ui.modal('アセスメント記録', h('div', { class: 'memo' },
    h('p', {}, `${c.name}様（${c.age}歳・${c.care}・${c.family}）`),
    h('p', {}, `病気：${dz.name}（特定疾病${dz.no}）`),
    h('p', {}, `希望：${c.goal}`),
    c.layout ? h('p', { class: 'note' }, `間取り：${c.layout.name}`) : null,
    st.checks.length ? h('ul', {}, ...c.checks.filter((x) => st.checks.includes(x.id)).map((x) => h('li', {}, x.memo))) : h('p', { class: 'note' }, 'まだ何も確認していません。'),
    s.hints ? h('div', {}, h('h3', {}, 'この病気で気をつけたいこと（ヒント）'), h('ul', {}, ...dz.traits.map((t) => h('li', {}, t)))) : null,
  ));

  const nodes: (Node | null)[] = [guide(app), header(`${c.name}様のお宅`, `${c.age}歳・${c.care}・${dz.name}`)];
  if (mode === 'assess') {
    const rest = c.scenes.filter((sc) => sc !== scene && otherScene(sc) > 0).map((sc) => SCENE_LABEL[sc]);
    nodes.push(
      h('p', { class: 'hint' }, `気になるところをタップして確認しよう。${rest.length ? `（${rest.join('・')}にも確認できる所があります。絵の左上で場面を切り替え）` : ''}`),
      checklist,
      h('div', { class: 'bar-actions' },
        actionBtn(ui, { label: '記録を見る', sub: '時間は進みません', onClick: memo }),
        actionBtn(ui, {
          label: '提案を考える', sub: '用具を選んで設置へ', primary: st.checks.length >= 3,
          disabled: st.checks.length === 0 ? 'まずはお宅の中を確認しましょう。何も見ずに提案はできません。' : null,
          onClick: () => { s.activeCase = id; game.goto('placement'); app.render(); },
        }),
      ),
    );
  } else if (mode === 'waiting') {
    nodes.push(
      h('p', { class: 'hint' }, '試用設置済み。設置の2日後（遅くとも金曜）にモニタリングに伺います。'),
      h('div', { class: 'bar-actions' },
        actionBtn(ui, { label: '様子を伺う', sub: '時間は進みません', onClick: () => void ui.say([{ who: c.speaker, text: 'まだ慣れないけれど、少しずつ使ってみているよ。', face: 'smile' }, { who: 'player', text: 'もう少ししたら、改めて使い心地を伺いに来ますね。' }]) }),
        actionBtn(ui, { label: '記録を見る', sub: '時間は進みません', onClick: memo }),
      ),
    );
  } else if (mode === 'monitor') {
    nodes.push(
      h('p', { class: 'hint' }, 'モニタリングの時期です。設置してからの生活の変化を確かめよう。'),
      h('div', { class: 'bar-actions' },
        actionBtn(ui, {
          label: '生活の様子を確認する', sub: '30分・モニタリング', primary: true,
          onClick: () => clientGuard(app, 30, id, async () => {
            const r = game.monitorCase(id);
            await ui.say(r.lines);
            ui.toast(r.toasts);
            s.activeCase = id;
            game.goto('result');
            app.render();
          }),
        }),
      ),
    );
  } else {
    nodes.push(
      h('p', { class: 'hint' }, st.reproposed ? '再提案済み。ケアマネへの報告も忘れずに。' : fit?.outcome === 'A' ? '生活が改善した！ ケアマネに報告しよう。' : '課題が残っている。再提案を検討しよう。'),
      h('div', { class: 'bar-actions' },
        actionBtn(ui, { label: '結果を見る', sub: '時間は進みません', onClick: () => { s.activeCase = id; game.goto('result'); app.render(); } }),
        !st.reproposed && fit?.outcome !== 'A' ? actionBtn(ui, { label: '再提案する', sub: '設置へ', primary: true, onClick: () => { s.activeCase = id; game.goto('placement'); app.render(); } }) : null,
        actionBtn(ui, { label: '記録を見る', sub: '時間は進みません', onClick: memo }),
      ),
    );
  }
  nodes.push(travelGroup(app));
  ui.setPanel(...nodes);
  ui.liftActions();
}

function renderTanaka(app: App): void {
  const { ui, game } = app;
  const t = game.s.tanaka;
  const good = t.actions.includes('height') && t.actions.includes('brake');
  ui.paint((px) => paintLivingRoom(px, { who: 'tanaka', walker: true, adjusted: t.actions.includes('height'), smile: t.done && good }));
  ui.clearOverlay();
  if (!t.done) {
    for (const c of TANAKA_CHECKS) {
      const done = t.checks.includes(c.id);
      ui.hotspot(c.hotspot, c.label, done, () => {
        if (done) {
          void ui.say([{ who: 'narration', text: `【確認済み】${c.memo}` }]);
          return;
        }
        clientGuard(app, game.checkMinutes(c.minutes), 'tanaka', () => afterAction(app, game.checkTanaka(c.id)));
      });
    }
  }
  const checklist = h('ul', { class: 'checklist' }, ...TANAKA_CHECKS.map((c) => {
    const done = t.checks.includes(c.id);
    return h('li', { class: done ? 'ok' : '' }, h('span', { class: 'mark' }, done ? '✓' : '・'), c.label, h('span', { class: 'min' }, done ? '確認済' : `${c.minutes}分`));
  }));

  const decide = () => {
    const chosen = new Set<TanakaActionId>();
    const list = h('div', { class: 'choice-list' }, ...TANAKA_ACTIONS.map((a) => {
      const btn: HTMLButtonElement = h('button', {
        class: 'choice',
        'aria-pressed': 'false',
        onclick: () => {
          if (chosen.has(a.id)) chosen.delete(a.id);
          else {
            chosen.add(a.id);
            if (a.id === 'wait') ['height', 'brake', 'swap'].forEach((x) => chosen.delete(x as TanakaActionId));
            else chosen.delete('wait');
          }
          list.querySelectorAll<HTMLButtonElement>('.choice').forEach((el, i) => {
            const on = chosen.has(TANAKA_ACTIONS[i].id);
            el.classList.toggle('on', on);
            el.setAttribute('aria-pressed', String(on));
          });
        },
      }, h('span', { class: 'choice-box' }), h('span', { class: 'choice-label' }, a.label), h('span', { class: 'choice-desc' }, a.desc));
      return btn;
    }));
    const memo = t.checks.length
      ? h('ul', { class: 'memo' }, ...TANAKA_CHECKS.filter((c) => t.checks.includes(c.id)).map((c) => h('li', {}, c.memo)))
      : h('p', { class: 'note' }, 'まだ何も確認していません。');
    void ui.modal('対応を決める（複数選択可・20分）', h('div', {}, h('h3', {}, '確認できたこと'), memo, h('h3', {}, '対応'), list), [
      { label: 'もう少し確認する' },
      {
        label: '決定する',
        primary: true,
        onClick: () => clientGuard(app, 20, 'tanaka', () => afterAction(app, game.respondTanaka([...chosen]))),
      },
    ]);
  };

  ui.setPanel(
    guide(app),
    header(`${TANAKA_PROFILE.name}様のお宅`, `${TANAKA_PROFILE.age}歳・${TANAKA_PROFILE.care}・${TANAKA_PROFILE.family}`),
    h('p', { class: 'hint' }, t.done ? 'モニタリング対応済み。伊藤ケアマネに報告しよう。' : `${TANAKA_PROFILE.summary} 気になるところをタップしよう。`),
    t.done ? null : checklist,
    h('div', { class: 'bar-actions' },
      t.done
        ? actionBtn(ui, { label: '様子を伺う', sub: '時間は進みません', onClick: () => void ui.say([{ who: 'tanaka', text: good ? 'おかげで毎朝の散歩が楽しみになったよ。' : 'まあ、ぼちぼちやってるよ。', face: good ? 'smile' : 'normal' }]) })
        : actionBtn(ui, {
            label: '対応を決める',
            sub: '20分',
            primary: t.checks.length >= 2,
            disabled: t.checks.length === 0 ? 'まずは田中様の様子を確認しましょう。' : null,
            onClick: decide,
          }),
    ),
    travelGroup(app),
  );
  ui.liftActions();
}

function renderSuzuki(app: App): void {
  const { ui, game } = app;
  const z = game.s.suzuki;
  const good = z.product === 'walker' && z.options.includes('height') && z.options.includes('brake');
  ui.paint((px) => paintLivingRoom(px, { who: 'suzuki', walker: z.product === 'walker', adjusted: z.options.includes('height'), smile: z.done && good }));
  ui.clearOverlay();
  if (!z.done) {
    for (const c of SUZUKI_CHECKS) {
      const done = z.checks.includes(c.id);
      ui.hotspot(c.hotspot, c.label, done, () => {
        if (done) {
          void ui.say([{ who: 'narration', text: `【確認済み】${c.memo}` }]);
          return;
        }
        clientGuard(app, game.checkMinutes(c.minutes), 'suzuki', () => afterAction(app, game.checkSuzuki(c.id)));
      });
    }
  }
  const checklist = h('ul', { class: 'checklist' }, ...SUZUKI_CHECKS.map((c) => {
    const done = z.checks.includes(c.id);
    return h('li', { class: done ? 'ok' : '' }, h('span', { class: 'mark' }, done ? '✓' : '・'), c.label, h('span', { class: 'min' }, done ? '確認済' : `${game.checkMinutes(c.minutes)}分`));
  }));

  const decide = () => {
    let product: ProductId | null = null;
    const opts = new Set<SuzukiOptionId>();
    const prodIds: ProductId[] = ['walker', 'iewalk', 'stick', 'tachi'];
    const prodList = h('div', { class: 'choice-list' });
    const optList = h('div', { class: 'choice-list' });
    const refresh = () => {
      prodList.replaceChildren(...prodIds.map((id) => h('button', {
        class: `choice ${product === id ? 'on' : ''}`,
        onclick: () => { product = id; refresh(); },
      }, h('span', { class: 'choice-box round' }), h('span', { class: 'choice-label' }, PRODUCTS[id].name), h('span', { class: 'choice-desc' }, PRODUCTS[id].kind))));
      optList.replaceChildren(...SUZUKI_OPTIONS.map((o) => h('button', {
        class: `choice ${opts.has(o.id) ? 'on' : ''}`,
        onclick: () => { if (opts.has(o.id)) opts.delete(o.id); else opts.add(o.id); refresh(); },
      }, h('span', { class: 'choice-box' }), h('span', { class: 'choice-label' }, o.label), h('span', { class: 'choice-desc' }, o.desc))));
    };
    refresh();
    const memo = h('ul', { class: 'memo' }, ...SUZUKI_CHECKS.filter((c) => z.checks.includes(c.id)).map((c) => h('li', {}, c.memo)));
    void ui.modal('福祉用具を選んで納品する（30分）', h('div', {}, h('h3', {}, '確認できたこと'), memo, h('h3', {}, '福祉用具'), prodList, h('h3', {}, '納品のときに行うこと（歩行車の場合）'), optList), [
      { label: 'もう少し確認する' },
      {
        label: '納品する',
        primary: true,
        onClick: () => {
          if (!product) {
            void ui.say([{ who: 'narration', text: '福祉用具を選んでください。' }]);
            return;
          }
          const pr = product;
          clientGuard(app, 30, 'suzuki', () => afterAction(app, game.deliverSuzuki(pr, [...opts])));
        },
      },
    ]);
  };

  ui.setPanel(
    guide(app),
    header(`${SUZUKI_PROFILE.name}様のお宅`, `${SUZUKI_PROFILE.age}歳・${SUZUKI_PROFILE.care}・${SUZUKI_PROFILE.family}`),
    h('p', { class: 'hint' }, z.done ? '納品済み。紹介してくれたケアマネに報告しよう。' : `${SUZUKI_PROFILE.summary} 気になるところをタップしよう。`),
    z.done ? null : checklist,
    h('div', { class: 'bar-actions' },
      z.done
        ? actionBtn(ui, { label: '様子を伺う', sub: '時間は進みません', onClick: () => void ui.say([{ who: 'suzuki', text: good ? '昨日はスーパーまで行けたのよ。ありがとう。' : 'まだ少し不安だけど、頑張ってみるわね。', face: good ? 'smile' : 'normal' }]) })
        : actionBtn(ui, {
            label: '福祉用具を選んで納品する',
            sub: '30分',
            primary: z.checks.length >= 2,
            disabled: !z.checks.includes('gait') ? '歩き方を確認していないので、合う福祉用具を選べません。' : null,
            onClick: decide,
          }),
    ),
    travelGroup(app),
  );
  ui.liftActions();
}
