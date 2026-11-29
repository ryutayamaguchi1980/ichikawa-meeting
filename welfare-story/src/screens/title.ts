// 1. タイトル画面

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintTitle, paintPetals } from '../gfx/scenes';
import { hasSave } from '../core/state';
import { audio } from '../core/audio';
import type { App } from './app';

export function renderTitle(app: App, onNew: () => void, onContinue: () => void): void {
  const ui = app.ui;
  ui.root.classList.add('is-title');
  ui.paint((p) => paintTitle(p, 'dusk'), (p, t) => paintPetals(p, t));
  ui.clearOverlay();
  ui.overlay.append(
    h('div', { class: 'title-logo' },
      h('div', { class: 'title-main' }, '福祉用具物語'),
      h('div', { class: 'title-sub' }, 'はじめての「ありがとう」'),
      h('div', { class: 'title-ver' }, 'Ver.0.4'),
    ),
    h('div', { class: 'sign-text', style: 'left:36%;top:34.5%' }, 'パナ・ビー・エム'),
  );
  const canContinue = hasSave();
  const sound = h('button', {
    class: 'btn small',
    onclick: () => {
      audio.unlock();
      audio.setEnabled(!audio.enabled);
      sound.textContent = `音：${audio.enabled ? 'ON' : 'OFF'}`;
    },
  }, `音：${audio.enabled ? 'ON' : 'OFF'}`);
  ui.setBar();
  ui.setPanel(
    h('div', { class: 'title-menu' },
      actionBtn(ui, {
        label: 'はじめから',
        primary: true,
        onClick: () => {
          if (canContinue) {
            void ui.modal('はじめから遊びますか？', h('p', {}, '現在のセーブデータは上書きされます。'), [
              { label: 'やめる' },
              { label: 'はじめから', primary: true, onClick: onNew },
            ]);
          } else onNew();
        },
      }),
      actionBtn(ui, { label: 'つづきから', disabled: canContinue ? null : 'セーブデータがありません。「はじめから」で遊んでください。', onClick: onContinue }),
      actionBtn(ui, { label: 'あそびかた', onClick: () => showHowTo(app) }),
      h('div', { class: 'title-foot' }, sound, h('span', { class: 'note' }, '※ 画像・音はすべてプログラムで生成した仮素材です。登場する人物・商品名はすべて架空です。')),
    ),
  );
}

export function showHowTo(app: App): void {
  void app.ui.modal('あそびかた', h('div', { class: 'howto' },
    h('p', {}, 'あなたは福祉用具専門相談員の新人。4日間で、ケアマネジャーへの営業と、利用者さんの生活を良くする提案に挑戦します。'),
    h('ul', {},
      h('li', {}, '行動を決めた時だけ時間が進みます。考えている間は止まっています。'),
      h('li', {}, '営業時間は9:00〜18:00。昼休憩（60分）と事務処理（60分）の時間を確保しましょう。'),
      h('li', {}, '移動：同じエリア内5分、隣のエリア20分（仮設定）。'),
      h('li', {}, '利用者さんのお宅では、気になるところをタップして確認します。'),
      h('li', {}, '安全に関わる確認が足りないと、商品は設置できません。'),
      h('li', {}, '設置の2日後にモニタリングを行い、生活がどう変わったかを確かめます。'),
    ),
    h('p', { class: 'note' }, '画面下の文章ウィンドウはタップ（またはEnter）で読み進めます。'),
  ));
}
