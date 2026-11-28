// 2. 店舗・予定管理画面

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintStore } from '../gfx/scenes';
import { fmtTime, LAST_DAY, LUNCH_FROM, DAY_END } from '../core/time';
import { OFFICES } from '../data/offices';
import type { Line } from '../data/clients';
import { header, travelGroup, afterAction } from './common';
import type { App } from './app';

export function renderStore(app: App, onEndDay: () => void): void {
  const { ui, game } = app;
  const s = game.s;
  ui.paint((p) => paintStore(p, Math.floor(s.time / 60)));
  ui.clearOverlay();

  const schedule = (): Line[] => {
    const L = (text: string): Line => ({ who: 'senior', text });
    const lines: Line[] = [L(`今日は${s.day}日目。ホワイトボードの予定を確認しましょう。`)];
    lines.push(L(s.tanaka.done ? '田中様のモニタリングは対応済みね。' : `田中様のモニタリング：期限は2日目まで。${s.day >= 2 ? '今日中に必ず！' : ''}`));
    if (!s.sato.referred) lines.push(L('新規の依頼はまだないわ。居宅のケアマネさんに営業してみましょう。'));
    else if (!s.sato.proposal) lines.push(L(`佐藤様（${s.sato.referredBy ? OFFICES[s.sato.referredBy].name : ''}）：アセスメントと提案がまだよ。`));
    else if (!s.sato.monitored) lines.push(L(s.day >= LAST_DAY ? '佐藤様：今日はモニタリングの日よ。' : '佐藤様：3日目にモニタリングに伺う予定よ。'));
    else lines.push(L('佐藤様：モニタリング済み。結果をケアマネさんに報告できているかしら。'));
    lines.push(L(`お昼休憩は${fmtTime(LUNCH_FROM)}から取れるわ。事務処理は店舗でね。営業終了は${fmtTime(DAY_END)}。`));
    return lines;
  };

  const endLabel = s.day >= LAST_DAY ? '3日間の業務を終える' : '今日の業務を終える';

  ui.setPanel(
    header('ひだまり福祉用具 駅前店', '店舗・予定管理'),
    h('div', { class: 'btn-grid' },
      actionBtn(ui, { label: '予定を確認する', sub: '時間は進みません', onClick: () => void ui.say(schedule()) }),
      actionBtn(ui, { label: '先輩に相談する', sub: '時間は進みません', onClick: () => void ui.say(game.seniorHint()) }),
      actionBtn(ui, {
        label: '昼休憩',
        sub: s.lunchTaken ? '本日済' : '60分',
        done: s.lunchTaken,
        disabled: s.lunchTaken ? '今日の休憩はもう取りました。' : !game.canLunch() ? `休憩は${fmtTime(LUNCH_FROM)}から取れます。` : null,
        onClick: () => void afterAction(app, game.takeLunch()),
      }),
      actionBtn(ui, {
        label: '事務処理',
        sub: s.adminDone ? '本日済' : '60分',
        done: s.adminDone,
        disabled: s.adminDone ? '今日の事務処理は済んでいます。' : null,
        onClick: () => void afterAction(app, game.doAdmin()),
      }),
    ),
    travelGroup(app, '出かける'),
    h('div', { class: 'group' },
      actionBtn(ui, {
        label: endLabel,
        sub: s.adminDone ? '退勤' : '事務処理（60分）をしてから退勤',
        primary: s.day >= LAST_DAY && s.sato.monitored,
        onClick: () => {
          const warn: string[] = [];
          if (s.day >= LAST_DAY && s.sato.proposal && !s.sato.monitored) warn.push('佐藤様のモニタリングがまだです。');
          if (s.day <= 2 && !s.tanaka.done) warn.push(`田中様のモニタリングがまだです${s.day === 2 ? '（期限は今日）' : ''}。`);
          if (s.day === 1 && !s.sato.referred) warn.push('新規依頼をまだ獲得していません。');
          if (!warn.length) {
            onEndDay();
            return;
          }
          void ui.modal(`${endLabel}？`, h('div', {}, ...warn.map((w) => h('p', {}, w)), h('p', { class: 'note' }, 'このまま終えてもかまいません。')), [
            { label: 'やめる' },
            { label: '終える', primary: true, onClick: onEndDay },
          ]);
        },
      }),
    ),
  );
}
