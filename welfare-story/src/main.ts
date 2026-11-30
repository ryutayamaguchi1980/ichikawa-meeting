// エントリーポイント：画面の切り替えと、日の開始・終了の演出

import '@fontsource/dotgothic16/400.css';
import './style.css';
import { Game } from './systems/game';
import { UI } from './ui/ui';
import { loadGame, clearSave } from './core/state';
import { audio } from './core/audio';
import { morningLines } from './data/story';
import { h } from './ui/dom';
import { fmtYen, dayKey, type DailyReport } from './core/state';
import { dayLabel } from './core/time';
import { resetPlacementDraft } from './screens/placement';
import { renderHud, handleUrgent } from './screens/common';
import { renderTitle } from './screens/title';
import { renderStore, openPlanner } from './screens/store';
import { renderOffice } from './screens/office';
import { renderHome } from './screens/home';
import { renderPlacement } from './screens/placement';
import { renderResult } from './screens/result';
import type { App } from './screens/app';
import type { Line } from './data/clients';

const mount = document.getElementById('app')!;
const ui = new UI(mount);
let onTitle = true;

const app: App = {
  game: new Game(),
  ui,
  render,
  backToTitle() {
    onTitle = true;
    render();
  },
};

function render(): void {
  const s = app.game.s;
  ui.root.classList.toggle('is-title', onTitle);
  if (onTitle) {
    ui.hud.replaceChildren();
    renderTitle(app, startNew, continueGame);
    return;
  }
  ui.root.dataset.screen = s.screen;
  switch (s.screen) {
    case 'store':
      renderStore(app, endDay, plan);
      break;
    case 'office':
      renderOffice(app);
      break;
    case 'home':
      renderHome(app);
      break;
    case 'placement':
      renderPlacement(app);
      break;
    case 'result':
      renderResult(app, restart, continueWeek);
      break;
    default:
      renderStore(app, endDay, plan);
  }
  renderHud(app);
}

async function playDayIntro(): Promise<void> {
  const s = app.game.s;
  const key = dayKey(s);
  if (s.seenIntro.includes(key)) return;
  s.seenIntro.push(key);
  app.game.commit();
  await ui.say([{ who: 'narration', text: `── ${dayLabel(s.week, s.day)} ──` }, ...morningLines(s.week, s.day)]);
  const ev = app.game.morningEvents();
  if (ev.lines.length) {
    render();
    await ui.say(ev.lines);
    ui.toast(ev.toasts);
  }
  await plan();
}

async function plan(): Promise<void> {
  await openPlanner(app);
  render();
}

function startNew(): void {
  audio.unlock();
  audio.startBgm();
  const input = h('input', { id: 'player-name', class: 'name-input', type: 'text', maxlength: '8', placeholder: '例：山田', autocomplete: 'off' }) as HTMLInputElement;
  let hints = true;
  const hintBtns = h('div', { class: 'who-tabs' });
  const drawHint = () => {
    hintBtns.replaceChildren(
      h('button', { class: `who-tab ${hints ? 'on' : ''}`, onclick: () => { hints = true; drawHint(); } }, 'ヒントあり（はじめての方）'),
      h('button', { class: `who-tab ${!hints ? 'on' : ''}`, onclick: () => { hints = false; drawHint(); } }, 'ヒントなし（腕だめし）'),
    );
  };
  drawHint();
  const begin = () => {
    app.game.reset();
    app.game.s.playerName = input.value.trim().slice(0, 8) || '新人';
    app.game.s.hints = hints;
    app.game.commit();
    resetPlacementDraft();
    onTitle = false;
    render();
    void playDayIntro();
  };
  void ui.modal('研修をはじめる', h('div', { class: 'start-form' },
    h('label', { for: 'player-name' }, 'あなたの名前（名字）'),
    input,
    h('p', { class: 'note' }, '利用者さんは3回目の訪問から、ケアマネさんは何日か通うと、名前で呼んでくれるようになります。空欄のときは「新人」になります。'),
    h('div', { class: 'group-title' }, 'ヒント'),
    hintBtns,
    h('p', { class: 'note' }, 'ヒントなしでは、確認したときの考え（独り言）や先輩の具体的な助言、「動きを確かめる」の！マークなどが出ません。'),
  ), [{ label: 'はじめる', primary: true, onClick: begin }]);
  window.setTimeout(() => input.focus(), 50);
}

function continueWeek(): void {
  app.game.continueNextWeek();
  resetPlacementDraft();
  render();
  void playDayIntro();
}

function continueGame(): void {
  audio.unlock();
  audio.startBgm();
  const s = loadGame();
  if (s) app.game.s = s;
  onTitle = false;
  render();
  void playDayIntro();
}

function restart(): void {
  clearSave();
  startNew();
}

async function endDay(): Promise<void> {
  // 突発の依頼は、退勤前にかかってくることもある
  if (app.game.nextUrgent(true)) {
    await handleUrgent(app, true);
    if (app.game.s.location !== 'store' || app.game.s.screen !== 'store') return;
  }
  const before = app.game.s.day;
  const r = app.game.endDay();
  const summary: Line[] = [{ who: 'narration', text: `${dayLabel(app.game.s.week, before)}の業務が終わった。` }, ...r.lines];
  await ui.say(summary);
  ui.toast(r.toasts);
  if (r.report) await showReport(r.report);
  render();
  if (!app.game.s.finished) await playDayIntro();
}

// 初回のタップで音声を有効化（自動再生制限への対応）
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

const saved = loadGame();
if (saved) app.game.s = saved;
render();

/** 1日の終わりの日報 */
function showReport(r: DailyReport): Promise<void> {
  const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
  const row = (label: string, value: string, tone = '') => h('div', { class: 'report-row' }, h('span', {}, label), h('span', { class: `v ${tone}` }, value));
  const tone = (n: number) => (n > 0 ? 'up' : n < 0 ? 'down' : '');
  return ui.modal(`${dayLabel(app.game.s.finished ? app.game.s.week : app.game.s.week, r.day)}の日報`, h('div', { class: 'report' },
    row('訪問先', r.visits.length ? r.visits.join('・') : 'なし'),
    row('ケアマネの信頼度（平均）', sign(r.cmDelta), tone(r.cmDelta)),
    row('社内の信頼度（平均）', sign(r.staffDelta), tone(r.staffDelta)),
    row('段取り評価', sign(r.dandoriDelta), tone(r.dandoriDelta)),
    row('残業', r.overtime ? `${r.overtime}分` : 'なし', r.overtime ? 'down' : 'up'),
    row('レンタル収入', fmtYen(r.income), 'up'),
    r.notes.length ? h('div', {}, h('h3', {}, '今日のできごと'), h('ul', {}, ...r.notes.map((n) => h('li', {}, n)))) : null,
    h('p', { class: 'note' }, '日報で一日を振り返り、明日の予定に生かしましょう。'),
  ), [{ label: '次へ', primary: true }]);
}
