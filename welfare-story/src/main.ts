// エントリーポイント：画面の切り替えと、日の開始・終了の演出

import '@fontsource/dotgothic16/400.css';
import './style.css';
import { Game } from './systems/game';
import { UI } from './ui/ui';
import { loadGame, clearSave } from './core/state';
import { audio } from './core/audio';
import { DAY_INTRO } from './data/story';
import { renderHud } from './screens/common';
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
  const lines: Line[] = [{ who: 'narration', text: `── ${s.day}日目 ──` }, ...(DAY_INTRO[s.day] ?? [])];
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
  app.game.reset();
  onTitle = false;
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
  const before = app.game.s.day;
  const r = app.game.endDay();
  const summary: Line[] = [{ who: 'narration', text: `${before}日目の業務が終わった。` }, ...r.lines];
  await ui.say(summary);
  ui.toast(r.toasts);
  render();
  if (!app.game.s.finished) await playDayIntro();
}

// 初回のタップで音声を有効化（自動再生制限への対応）
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

const saved = loadGame();
if (saved) app.game.s = saved;
render();
