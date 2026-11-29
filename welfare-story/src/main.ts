// エントリーポイント：画面の切り替えと、日の開始・終了の演出

import '@fontsource/dotgothic16/400.css';
import './style.css';
import { Game } from './systems/game';
import { UI } from './ui/ui';
import { loadGame, clearSave } from './core/state';
import { audio } from './core/audio';
import { MORNING } from './data/story';
import { h } from './ui/dom';
import { fmtYen, type DailyReport } from './core/state';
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
      renderResult(app, restart);
      break;
    default:
      renderStore(app, endDay, plan);
  }
  renderHud(app);
}

async function playDayIntro(): Promise<void> {
  const s = app.game.s;
  if (s.seenIntro.includes(s.day)) return;
  s.seenIntro.push(s.day);
  app.game.commit();
  const lines: Line[] = [{ who: 'narration', text: `── ${s.day}日目 ──` }, ...(MORNING[s.day] ?? [])];
  if (s.day === 3 && !s.sato.proposal) {
    lines.push({ who: 'senior', text: '佐藤様の提案がまだね……。今日中に設置して、その場で様子を確かめましょう。' });
  }
  await ui.say(lines);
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
  const begin = () => {
    app.game.reset();
    app.game.s.playerName = input.value.trim().slice(0, 8) || '新人';
    app.game.commit();
    onTitle = false;
    render();
    void playDayIntro();
  };
  void ui.modal('あなたの名前（名字）を教えてください', h('div', {},
    input,
    h('p', { class: 'note' }, '利用者さんは、3回目の訪問から名前で呼んでくれるようになります。空欄のときは「新人」になります。'),
  ), [{ label: 'はじめる', primary: true, onClick: begin }]);
  window.setTimeout(() => input.focus(), 50);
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
  const summary: Line[] = [{ who: 'narration', text: `${before}日目の業務が終わった。` }, ...r.lines];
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
  return ui.modal(`${r.day}日目の日報`, h('div', { class: 'report' },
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
