// HUD・移動メニューなど、複数画面で使う部品

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { audio } from '../core/audio';
import { fmtTime, fmtDuration, DAY_END } from '../core/time';
import { LOCATIONS, AREAS } from '../data/locations';
import { OFFICES, GREET_LINES, type OfficeId } from '../data/offices';
import { fmtYen } from '../core/state';
import type { App } from './app';
import type { Line } from '../data/clients';
import type { Game, Toast } from '../systems/game';

export function renderHud(app: App): void {
  const s = app.game.s;
  const hud = app.ui.hud;
  hud.replaceChildren();
  if (s.screen === 'title') return;
  const left = Math.max(0, DAY_END - s.time);
  const gauge = (id: OfficeId) => {
    const t = app.game.officeTrust(id);
    return h('div', { class: 'gauge', title: `${OFFICES[id].name} 信頼度（平均） ${t}` },
      h('span', { class: `gauge-name ${id}` }, OFFICES[id].name.replace('居宅', '')),
      h('span', { class: 'gauge-bar' }, h('span', { class: `gauge-fill ${id}`, style: `width:${t}%` })),
      h('span', { class: 'gauge-num' }, String(t)),
    );
  };
  hud.append(
    h('div', { class: 'hud-time window small' },
      h('span', { class: 'hud-day' }, `${s.day}日目`),
      h('span', { class: 'hud-clock' }, fmtTime(s.time)),
      h('span', { class: 'hud-left' }, s.finished ? '' : `残り${fmtDuration(left)}`),
    ),
    h('div', { class: 'hud-loc window small' }, LOCATIONS[s.location].short),
    h('div', { class: 'hud-money window small', title: '所持金' }, fmtYen(s.money)),
    h('div', { class: 'hud-trust window small' }, gauge('sakura'), gauge('aozora')),
    h('button', { class: 'hud-menu btn small', 'aria-label': 'メニュー', onclick: () => openMenu(app) }, 'メニュー'),
  );
}

export function openMenu(app: App): void {
  if (app.ui.busy) return;
  audio.play('click');
  const s = app.game.s;
  const plan = app.game.todayPlan();
  const planEl = plan.list.length
    ? h('ol', { class: 'todo' }, ...plan.list.map((l, i) => h('li', { class: i < plan.step ? 'ok' : '' }, LOCATIONS[l].short)))
    : h('p', { class: 'note' }, '今日は予定を立てていません。');
  const todo = h('ul', { class: 'todo' },
    h('li', { class: s.tanaka.done ? 'ok' : '' }, `田中様のモニタリング（期限：2日目）${s.tanaka.done ? ' … 済' : ''}`),
    h('li', { class: s.sato.proposal ? 'ok' : '' }, s.sato.referred ? `佐藤様のアセスメント・提案${s.sato.proposal ? ' … 済' : ''}` : '新規依頼の獲得（居宅営業）'),
    h('li', { class: s.sato.monitored ? 'ok' : '' }, `佐藤様のモニタリング（3日目）${s.sato.monitored ? ' … 済' : ''}`),
    s.suzuki.referred ? h('li', { class: s.suzuki.done ? 'ok' : '' }, `鈴木様への訪問・納品${s.suzuki.done ? ' … 済' : ''}`) : null,
    h('li', { class: s.lunchTaken ? 'ok' : '' }, `昼休憩（60分）${s.lunchTaken ? ' … 済' : ''}`),
    h('li', { class: s.adminDone ? 'ok' : '' }, `事務処理（60分・店舗）${s.adminDone ? ' … 済' : ''}`),
  );
  const journal = h('ol', { class: 'journal' }, ...s.journal.slice(-12).map((j) => h('li', {}, `${j.day}日目 ${fmtTime(j.time)}　${j.text}`)));
  const soundBtn = h('button', {
    class: 'btn small',
    onclick: () => {
      audio.setEnabled(!audio.enabled);
      soundBtn.textContent = `音：${audio.enabled ? 'ON' : 'OFF'}`;
    },
  }, `音：${audio.enabled ? 'ON' : 'OFF'}`);
  const body = h('div', { class: 'menu-body' },
    h('h3', {}, '今日の予定'), planEl,
    h('h3', {}, 'やること'), todo,
    h('h3', {}, 'お店の状況'),
    h('p', {}, `所持金 ${fmtYen(s.money)}／レンタル中（担当分）${s.rentals.length}点／1日の見込み収入 ${fmtYen(app.game.dailyIncome())}`),
    h('h3', {}, '業務日誌'), s.journal.length ? journal : h('p', {}, 'まだ記録はありません。'),
    h('div', { class: 'menu-row' }, soundBtn, h('span', { class: 'note' }, '進行状況は自動でセーブされます。')),
  );
  void app.ui.modal('メニュー', body, [
    { label: 'タイトルへ戻る', onClick: () => app.backToTitle() },
    { label: 'ゲームに戻る', primary: true },
  ]);
}

/** 移動先の一覧 */
export function travelGroup(app: App, title = '移動する'): HTMLElement {
  const g = app.game;
  const list = g.destinations();
  return h('div', { class: 'group' },
    h('div', { class: 'group-title' }, title),
    h('div', { class: 'btn-grid' }, ...list.map((d) => {
      const L = LOCATIONS[d.id];
      const plan = g.todayPlan();
      const next = plan.list[plan.step] === d.id;
      const pending = next ? '次の予定' : d.id === 'tanakaHome' && !g.s.tanaka.done ? '要訪問' : d.id === 'satoHome' && g.s.day === 3 && !g.s.sato.monitored && g.s.sato.proposal ? 'モニタリング' : '';
      return actionBtn(app.ui, {
        label: L.short + (pending ? `【${pending}】` : ''),
        sub: `${AREAS[L.area]}・移動${d.minutes}分`,
        primary: next,
        disabled: d.blocked,
        onClick: async () => {
          audio.play('move');
          const r = g.moveTo(d.id);
          await afterAction(app, { lines: [...r.lines, ...arrivalLines(g)], toasts: r.toasts });
        },
      });
    })),
  );
}

export function header(title: string, sub?: string): HTMLElement {
  return h('div', { class: 'panel-head' }, h('h2', {}, title), sub ? h('p', { class: 'panel-sub' }, sub) : null);
}

/** 行動後の共通処理：会話→トースト→再描画 */
export async function afterAction(app: App, r: { lines: Line[]; toasts: Toast[] }): Promise<void> {
  app.render();
  await app.ui.say(r.lines);
  app.ui.toast(r.toasts);
  app.render();
}

/** 到着時の会話 */
export function arrivalLines(g: Game): Line[] {
  const s = g.s;
  switch (s.location) {
    case 'sakura':
    case 'aozora':
      return (s.visits[`${s.day}:${s.location}`] ?? 0) <= 1 ? GREET_LINES[s.location] : [];
    case 'suzukiHome':
      return s.suzuki.done
        ? [{ who: 'suzuki', text: 'あら、また来てくれたの。歩行車のおかげで、毎日が楽しいわ。', face: 'smile' }]
        : [
            { who: 'suzuki', text: 'まあ、わざわざありがとう。鈴木です。どうぞ上がって。', face: 'smile' },
            { who: 'player', text: '（外出が不安とのこと。まずは様子を確認しよう）' },
          ];
    case 'tanakaHome':
      return s.tanaka.done
        ? [{ who: 'tanaka', text: 'おう、また来てくれたのか。調子はいいよ。', face: 'smile' }]
        : [
            { who: 'tanaka', text: 'おお、ひだまりさんか。待ってたよ。', face: 'smile' },
            { who: 'player', text: '（歩行車の使い方に不安があるとのこと。まずは様子を確認しよう）' },
          ];
    case 'satoHome': {
      const mode = g.satoMode();
      if (mode === 'assess' && !s.sato.checks.length) {
        return [
          { who: 'daughter', text: 'ひだまり福祉用具さんですね。お待ちしていました。どうぞ、母の部屋へ。' },
          { who: 'sato', text: 'わざわざすみませんねえ。佐藤花子です。', face: 'smile' },
          { who: 'player', text: '（部屋の中の気になるところをタップして確認しよう。確認には時間がかかる）' },
        ];
      }
      if (mode === 'waiting') {
        return [{ who: 'daughter', text: 'あら、また来てくださったんですね。母は手すりを使ってみているところです。' }];
      }
      if (mode === 'monitor') {
        return [
          { who: 'daughter', text: 'お待ちしていました。この2日間、母が使ってみた様子をお伝えしますね。' },
        ];
      }
      return [];
    }
    default:
      return [];
  }
}
