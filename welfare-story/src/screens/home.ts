// 4. 利用者宅・アセスメント画面（佐藤様宅／田中様宅）

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintSatoRoom, paintLivingRoom } from '../gfx/scenes';
import { SATO_CHECKS, SATO_PROFILE, TANAKA_CHECKS, TANAKA_PROFILE, TANAKA_ACTIONS, SUZUKI_CHECKS, SUZUKI_PROFILE, SUZUKI_OPTIONS, type TanakaActionId, type SuzukiOptionId } from '../data/clients';
import { PRODUCTS, type ProductId } from '../data/products';
import { judgeFit } from '../systems/evaluation';
import { header, travelGroup, afterAction } from './common';
import type { App } from './app';

export function renderHome(app: App): void {
  const loc = app.game.s.location;
  if (loc === 'tanakaHome') renderTanaka(app);
  else if (loc === 'suzukiHome') renderSuzuki(app);
  else renderSato(app);
}

function renderSato(app: App): void {
  const { ui, game } = app;
  const s = game.s;
  const st = s.sato;
  const mode = game.satoMode();
  const p = st.proposal;
  const adj = p?.adjustments ?? [];
  const showProduct = mode !== 'assess';
  const fit = p ? judgeFit(p) : null;
  ui.paint((px) =>
    paintSatoRoom(px, {
      rug: !(showProduct && adj.includes('removeRug')),
      clothesCase: !(showProduct && adj.includes('moveCase')),
      placements: showProduct ? visiblePlacements(app) : [],
      sato: 'sit',
      smile: mode === 'after' && fit?.outcome === 'A',
      unstable: mode === 'after' && fit?.major,
    }),
  );
  ui.clearOverlay();

  const canCheck = mode === 'assess' || mode === 'after';
  if (canCheck) {
    for (const c of SATO_CHECKS) {
      const done = st.checks.includes(c.id);
      ui.hotspot(c.hotspot, c.label, done, () => {
        if (done) {
          void ui.say([{ who: 'narration', text: `【確認済み】${c.memo}` }]);
          return;
        }
        const why = game.canSpend(game.checkMinutes(c.minutes));
        if (why) {
          void ui.say([{ who: 'narration', text: why }]);
          return;
        }
        void afterAction(app, game.checkSato(c.id));
      });
    }
  }

  const checklist = h('ul', { class: 'checklist' }, ...SATO_CHECKS.map((c) => {
    const done = st.checks.includes(c.id);
    return h('li', { class: done ? 'ok' : '' }, h('span', { class: 'mark' }, done ? '✓' : '・'), `${c.label}`, h('span', { class: 'min' }, done ? '確認済' : `${game.checkMinutes(c.minutes)}分`));
  }));

  const memo = () =>
    void ui.modal('アセスメント記録', h('div', { class: 'memo' },
      h('p', {}, `${SATO_PROFILE.name}様（${SATO_PROFILE.age}歳・${SATO_PROFILE.care}・${SATO_PROFILE.family}）`),
      h('p', {}, SATO_PROFILE.summary),
      st.checks.length
        ? h('ul', {}, ...SATO_CHECKS.filter((c) => st.checks.includes(c.id)).map((c) => h('li', {}, c.memo)))
        : h('p', { class: 'note' }, 'まだ何も確認していません。'),
    ));

  const nodes: (Node | null)[] = [header(`${SATO_PROFILE.name}様のお宅`, `${SATO_PROFILE.age}歳・${SATO_PROFILE.care}・${SATO_PROFILE.family}`)];

  if (mode === 'assess') {
    nodes.push(
      h('p', { class: 'hint' }, '部屋の中の気になるところをタップして確認しよう。'),
      checklist,
      h('div', { class: 'btn-grid' },
        actionBtn(ui, { label: '記録を見る', sub: '時間は進みません', onClick: memo }),
        actionBtn(ui, {
          label: '提案を考える',
          sub: '商品選定・設置へ',
          primary: st.checks.length >= 3,
          disabled: st.checks.length === 0 ? 'まずは部屋の中を確認しましょう。何も見ずに提案はできません。' : null,
          onClick: () => {
            game.goto('placement');
            app.render();
          },
        }),
      ),
    );
  } else if (mode === 'waiting') {
    nodes.push(
      h('p', { class: 'hint' }, '試用設置済み。3日目にモニタリングに伺います。'),
      h('div', { class: 'btn-grid' },
        actionBtn(ui, {
          label: '様子を伺う',
          sub: '時間は進みません',
          onClick: () =>
            void ui.say([
              { who: 'sato', text: 'まだ慣れないけれど、少しずつ使ってみているわ。', face: 'smile' },
              { who: 'player', text: '3日目に、改めて使い心地を伺いに来ますね。' },
            ]),
        }),
        actionBtn(ui, { label: '記録を見る', sub: '時間は進みません', onClick: memo }),
      ),
    );
  } else if (mode === 'monitor') {
    nodes.push(
      h('p', { class: 'hint' }, 'モニタリングの日。設置してからの生活の変化を確かめよう。'),
      h('div', { class: 'btn-grid' },
        actionBtn(ui, {
          label: '生活の様子を確認する',
          sub: '30分・モニタリング',
          primary: true,
          disabled: game.canSpend(30),
          onClick: async () => {
            const r = game.monitorSato();
            await ui.say(r.lines);
            game.goto('result');
            app.render();
          },
        }),
      ),
    );
  } else {
    nodes.push(
      h('p', { class: 'hint' }, st.reproposed ? '再提案済み。ケアマネへの報告も忘れずに。' : fit?.outcome === 'A' ? '生活が改善した！ ケアマネに報告しよう。' : '課題が残っている。再提案を検討しよう。'),
      h('div', { class: 'btn-grid' },
        actionBtn(ui, { label: 'モニタリング結果を見る', sub: '時間は進みません', onClick: () => { game.goto('result'); app.render(); } }),
        !st.reproposed && fit?.outcome !== 'A'
          ? actionBtn(ui, { label: '再提案する', sub: '商品選定・設置へ', primary: true, onClick: () => { game.goto('placement'); app.render(); } })
          : null,
        actionBtn(ui, { label: '記録を見る', sub: '時間は進みません', onClick: memo }),
      ),
    );
  }
  nodes.push(travelGroup(app));
  ui.setPanel(...nodes);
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
        const why = game.canSpend(game.checkMinutes(c.minutes));
        if (why) {
          void ui.say([{ who: 'narration', text: why }]);
          return;
        }
        void afterAction(app, game.checkTanaka(c.id));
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
        onClick: () => {
          const why = game.canSpend(20);
          if (why) {
            void ui.say([{ who: 'narration', text: why }]);
            return;
          }
          void afterAction(app, game.respondTanaka([...chosen]));
        },
      },
    ]);
  };

  ui.setPanel(
    header(`${TANAKA_PROFILE.name}様のお宅`, `${TANAKA_PROFILE.age}歳・${TANAKA_PROFILE.care}・${TANAKA_PROFILE.family}`),
    h('p', { class: 'hint' }, t.done ? 'モニタリング対応済み。伊藤ケアマネに報告しよう。' : `${TANAKA_PROFILE.summary} 気になるところをタップしよう。`),
    t.done ? null : checklist,
    h('div', { class: 'btn-grid' },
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
}

/** モニタリング後は引き上げた手すりを表示しない */
function visiblePlacements(app: App) {
  const st = app.game.s.sato;
  const p = st.proposal;
  if (!p) return [];
  if (!st.monitored) return p.placements;
  const rented = app.game.s.rentals.filter((r) => r.client === 'sato').length;
  if (rented === p.placements.length) return p.placements;
  const fit = judgeFit(p);
  return fit.items.filter((i) => i.level !== 'poor' && i.level !== 'major').map((i) => i.placement);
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
        const why = game.canSpend(game.checkMinutes(c.minutes));
        if (why) {
          void ui.say([{ who: 'narration', text: why }]);
          return;
        }
        void afterAction(app, game.checkSuzuki(c.id));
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
    const prodIds: ProductId[] = ['bar', 'tachi', 'walker'];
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
          const why = game.canSpend(30);
          if (why) {
            void ui.say([{ who: 'narration', text: why }]);
            return;
          }
          void afterAction(app, game.deliverSuzuki(product, [...opts]));
        },
      },
    ]);
  };

  ui.setPanel(
    header(`${SUZUKI_PROFILE.name}様のお宅`, `${SUZUKI_PROFILE.age}歳・${SUZUKI_PROFILE.care}・${SUZUKI_PROFILE.family}`),
    h('p', { class: 'hint' }, z.done ? '納品済み。紹介してくれたケアマネに報告しよう。' : `${SUZUKI_PROFILE.summary} 気になるところをタップしよう。`),
    z.done ? null : checklist,
    h('div', { class: 'btn-grid' },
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
}
