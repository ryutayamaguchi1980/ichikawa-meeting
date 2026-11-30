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
      h('div', { class: 'title-ver' }, 'Ver.0.5'),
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
    h('p', {}, 'あなたは福祉用具専門相談員の新人。月曜から金曜までの1週間の研修で、ケアマネジャーへの営業と、利用者さんの生活を良くする提案に挑戦します。金曜の最後に「来週も続ける」を選ぶと、2週目に進めます。'),
    h('ul', {},
      h('li', {}, '行動を決めた時だけ時間が進みます。営業時間は9:00〜18:00。昼休憩と事務処理の時間を確保しましょう。'),
      h('li', {}, '依頼は、ケアマネさんのところに何日か通って顔を覚えてもらうと出やすくなります。先輩から回してもらえることもあります。'),
      h('li', {}, '利用者さんのお宅では、絵の中の気になる所をタップして確認します。寝室・廊下・トイレなどは、絵の左上で切り替えます。'),
      h('li', {}, '設置は、用具を選んで絵の中の丸い印をタップ。「動きを確かめる」で、利用者さんが実際に動いてみせます。'),
      h('li', {}, '安全に関わる確認が足りないと、用具は設置できません。設置の2日後にモニタリングをします。'),
      h('li', {}, '利用者さんの病気（介護保険の特定疾病）によって、動作の特徴や合う用具が変わります。'),
    ),
    h('p', { class: 'note' }, '画面下の文章はタップ（またはEnter）で読み進めます。'),
  ));
}
