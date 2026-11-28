// 4. 利用者宅・アセスメント画面（佐藤様宅／田中様宅）

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintSatoRoom, paintTanakaRoom } from '../gfx/scenes';
import { SATO_CHECKS, SATO_PROFILE, TANAKA_CHECKS, TANAKA_PROFILE, TANAKA_ACTIONS, type TanakaActionId } from '../data/clients';
import { judgeFit } from '../systems/evaluation';
import { header, travelGroup, afterAction } from './common';
import type { App } from './app';

export function renderHome(app: App): void {
  if (app.game.s.location === 'tanakaHome') renderTanaka(app);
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
      product: showProduct ? p?.product ?? null : null,
      position: showProduct ? p?.position ?? null : null,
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
        const why = game.canSpend(c.minutes);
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
    return h('li', { class: done ? 'ok' : '' }, h('span', { class: 'mark' }, done ? '✓' : '・'), `${c.label}`, h('span', { class: 'min' }, done ? '確認済' : `${c.minutes}分`));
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
  ui.paint((px) => paintTanakaRoom(px, t.actions.includes('height'), t.done && good));
  ui.clearOverlay();
  if (!t.done) {
    for (const c of TANAKA_CHECKS) {
      const done = t.checks.includes(c.id);
      ui.hotspot(c.hotspot, c.label, done, () => {
        if (done) {
          void ui.say([{ who: 'narration', text: `【確認済み】${c.memo}` }]);
          return;
        }
        const why = game.canSpend(c.minutes);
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
