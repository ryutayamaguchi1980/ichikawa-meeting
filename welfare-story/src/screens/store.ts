// 2. 店舗・予定管理画面（予定・店舗の状況・購入）

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintStore } from '../gfx/scenes';
import { fmtTime, LAST_DAY, LUNCH_FROM, DAY_END } from '../core/time';
import { fmtYen } from '../core/state';
import { CMS } from '../data/offices';
import { LOCATIONS } from '../data/locations';
import { PRODUCTS } from '../data/products';
import { SHOP_ITEMS, BASE_DAILY_INCOME } from '../data/shop';
import { STAFF, STAFF_ORDER, STAFF_ACTIONS, ACCOMPANY_FEE, type StaffId } from '../data/staff';
import { SALES_TARGET } from '../data/shop';
import type { Line } from '../data/clients';
import { audio } from '../core/audio';
import { header, travelGroup, afterAction, guide } from './common';
import type { App } from './app';

let selectedStaff: StaffId = 'nakamura';

export function renderStore(app: App, onEndDay: () => void, onPlan: () => void): void {
  const { ui, game } = app;
  const s = game.s;
  ui.paint((p) => paintStore(p, Math.floor(s.time / 60), selectedStaff));
  ui.clearOverlay();
  for (const id of STAFF_ORDER) {
    const x = STAFF[id].x;
    ui.hotspot({ x: x - 22, y: 40, w: 44, h: 80 }, STAFF[id].name, id === selectedStaff, () => {
      selectedStaff = id;
      renderStore(app, onEndDay, onPlan);
    }, 'person');
  }

  const schedule = (): Line[] => {
    const L = (text: string): Line => ({ who: 'senior', text });
    const lines: Line[] = [L(`今日は${s.day}日目。ホワイトボードの予定を確認しましょう。`)];
    lines.push(L(s.tanaka.done ? '田中様のモニタリングは対応済みね。' : `田中様のモニタリング：期限は2日目まで。${s.day >= 2 ? '今日中に必ず！' : ''}`));
    if (!s.sato.referred) lines.push(L('新規の依頼はまだないわ。居宅のケアマネさんに営業してみましょう。'));
    else if (!s.sato.proposal) lines.push(L(`佐藤様（${s.sato.referredBy ? CMS[s.sato.referredBy].name : ''}の担当）：アセスメントと提案がまだよ。`));
    else if (!s.sato.monitored) lines.push(L(s.day >= LAST_DAY ? '佐藤様：今日はモニタリングの日よ。' : '佐藤様：設置の2日後（遅くとも最終日）にモニタリングに伺う予定よ。'));
    else lines.push(L('佐藤様：モニタリング済み。結果をケアマネさんに報告できているかしら。'));
    if (s.suzuki.referred && !s.suzuki.done) lines.push(L(`鈴木様（${CMS[s.suzuki.referredBy!].name}の紹介）：訪問がまだよ。`));
    lines.push(L(`お昼休憩は${fmtTime(LUNCH_FROM)}から取れるわ。事務処理は店舗でね。営業終了は${fmtTime(DAY_END)}。`));
    return lines;
  };

  const status = () => {
    const rentRows = s.rentals.map((r) => h('li', {}, `${r.label}：${fmtYen(PRODUCTS[r.product].rentPerDay)}／日`));
    const hist = s.income.map((i) => h('li', {}, `${i.day}日目：${fmtYen(i.amount)}`));
    void ui.modal('お店の状況', h('div', {},
      h('p', {}, `所持金：${fmtYen(s.money)}`),
      h('h3', {}, 'あなたの担当でレンタル中の福祉用具'),
      rentRows.length ? h('ul', {}, ...rentRows) : h('p', { class: 'note' }, 'まだありません。'),
      h('p', {}, `お店のほかの利用者さんの分：${fmtYen(BASE_DAILY_INCOME)}／日`),
      h('p', {}, `1日の見込み収入：${fmtYen(game.dailyIncome())}（毎日の業務終了時に入ります）`),
      hist.length ? h('div', {}, h('h3', {}, 'これまでの収入'), h('ul', {}, ...hist)) : null,
      h('p', { class: 'note' }, '利用者さんの生活に合った福祉用具ほど、長く使ってもらえます。合わない道具は引き上げになり、収入もなくなります。金額はゲーム内の仮設定です。'),
    ));
  };

  const shop = () => {
    const list = h('div', { class: 'choice-list' }, ...SHOP_ITEMS.map((it) => {
      const owned = s.owned.includes(it.id);
      const short = s.money < it.price;
      return h('button', {
        class: `choice shop-item ${owned ? 'on' : ''}`,
        onclick: () => {
          if (owned) return;
          if (short) {
            audio.play('warn');
            list.querySelector('.shop-msg')!.textContent = `所持金が足りません（あと${fmtYen(it.price - s.money)}）。`;
            return;
          }
          (document.querySelector('.modal-wrap') as HTMLElement | null)?.remove();
          void afterAction(app, game.buy(it.id));
        },
      },
        h('span', { class: 'choice-box' }),
        h('span', { class: 'choice-label' }, `${it.name}　${owned ? '購入済み' : fmtYen(it.price)}`),
        h('span', { class: 'choice-desc' }, it.desc),
      );
    }), h('p', { class: 'shop-msg note' }, `所持金：${fmtYen(s.money)}　（購入しても時間は進みません）`));
    void ui.modal('備品・デモ機を購入する', list, [{ label: '閉じる' }]);
  };

  const plan = game.todayPlan();
  const planBox = h('div', { class: 'plan-box' },
    h('span', { class: 'plan-title' }, '今日の予定'),
    plan.list.length
      ? h('ol', { class: 'plan-list' }, ...plan.list.map((l, i) => h('li', { class: i < plan.step ? 'ok' : i === plan.step ? 'next' : '' }, LOCATIONS[l].short)))
      : h('span', { class: 'note' }, 'まだ立てていません'),
  );

  const endLabel = s.day >= LAST_DAY ? '4日間の業務を終える' : '今日の業務を終える';

  // 絵の下の行動バー：選んだスタッフとだけ話す
  const sel = STAFF[selectedStaff];
  const tabs = h('div', { class: 'who-tabs' }, ...STAFF_ORDER.map((id) => h('button', {
    class: `who-tab ${id === selectedStaff ? 'on' : ''}`,
    onclick: () => {
      if (ui.busy) return;
      audio.play('click');
      selectedStaff = id;
      renderStore(app, onEndDay, onPlan);
    },
  }, STAFF[id].name, id === 'nakamura' && game.staffTopics('nakamura').length ? h('span', { class: 'dot' }, '●') : null)));
  const acts = STAFF_ACTIONS.filter((a) => (a.id !== 'help' || sel.special === 'admin') && (a.id !== 'accompany' || sel.special === 'accompany')).map((a) => {
    const used = (s.staffLog[`${s.day}:${selectedStaff}:${a.id}`] ?? 0) > 0;
    const dot = a.id === 'report' && selectedStaff === 'nakamura' && game.staffTopics('nakamura').length ? '●' : '';
    return actionBtn(ui, {
      label: a.label + dot,
      sub: a.id === 'accompany' ? `同行費${fmtYen(ACCOMPANY_FEE)}` : a.id === 'help' ? '事務処理30分に' : `${a.minutes}分${used && a.id !== 'report' ? '・済' : ''}`,
      done: (used && a.id !== 'report') || (a.id === 'help' && s.helpedDays.includes(s.day)) || (a.id === 'accompany' && s.accompanyDays.includes(s.day)),
      disabled: a.id === 'help' ? game.canStaffHelp(selectedStaff) : a.id === 'accompany' ? game.canAccompany() : null,
      onClick: () => void afterAction(app, game.doStaff(selectedStaff, a.id)),
    });
  });
  ui.setBar(
    tabs,
    h('div', { class: 'who-card' },
      h('span', { class: 'who-name' }, `${sel.name}（${sel.role}）`),
      h('span', { class: 'gauge-bar' }, h('span', { class: 'gauge-fill staff', style: `width:${s.staffTrust[selectedStaff]}%` })),
      h('span', {}, `信頼度 ${s.staffTrust[selectedStaff]}`),
      h('span', { class: 'who-style' }, sel.style),
    ),
    h('div', { class: 'bar-actions' }, ...acts),
  );

  const income = s.income.reduce((a, b) => a + b.amount, 0);
  ui.setPanel(
    guide(app),
    header('パナ・ビー・エム', `所持金 ${fmtYen(s.money)}　｜　売上目標 ${fmtYen(income)} / ${fmtYen(SALES_TARGET)}`),
    planBox,
    travelGroup(app, '出かける'),
    h('div', { class: 'btn-grid' },
      actionBtn(ui, { label: '予定を立てる', sub: plan.list.length ? '立て直す（時間は進みません）' : '時間は進みません', primary: !plan.list.length, onClick: onPlan }),
      actionBtn(ui, { label: '予定を確認する', sub: '先輩と確認', onClick: () => void ui.say(schedule()) }),
      actionBtn(ui, { label: 'お店の状況', sub: `レンタル${s.rentals.length}点・収入`, onClick: status }),
      actionBtn(ui, { label: '備品・デモ機の購入', sub: 'レンタル収入を使う', onClick: shop }),
      actionBtn(ui, {
        label: '昼休憩',
        sub: s.lunchTaken ? '本日済' : '60分',
        done: s.lunchTaken,
        disabled: s.lunchTaken ? '今日の休憩はもう取りました。' : !game.canLunch() ? `休憩は${fmtTime(LUNCH_FROM)}から取れます。` : null,
        onClick: () => void afterAction(app, game.takeLunch()),
      }),
      actionBtn(ui, {
        label: '事務処理',
        sub: s.adminDone ? '本日済' : `${game.adminMinutes()}分${s.helpedDays.includes(s.day) ? '（手伝いあり）' : ''}`,
        done: s.adminDone,
        disabled: s.adminDone ? '今日の事務処理は済んでいます。' : null,
        onClick: () => void afterAction(app, game.doAdmin()),
      }),
    ),
    h('div', { class: 'group' },
      actionBtn(ui, {
        label: endLabel,
        sub: s.adminDone ? '退勤' : `事務処理（${game.adminMinutes()}分）をしてから退勤`,
        primary: s.day >= LAST_DAY && s.sato.monitored,
        onClick: () => {
          const warn: string[] = [];
          if (s.day >= LAST_DAY && s.sato.proposal && !s.sato.monitored) warn.push('佐藤様のモニタリングがまだです。');
          if (s.day <= 2 && !s.tanaka.done) warn.push(`田中様のモニタリングがまだです${s.day === 2 ? '（期限は今日。解約されてしまうかもしれません）' : ''}。`);
          if (s.day === 1 && !s.sato.referred) warn.push('新規依頼をまだ獲得していません。');
          if (plan.list.length && plan.step < plan.list.length) warn.push('今日の予定をまだ回りきっていません。');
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

/** 1日のはじめに予定（訪問先の順番）を立てる */
export function openPlanner(app: App): Promise<void> {
  const { ui, game } = app;
  return new Promise((resolve) => {
    const chosen: string[] = [...game.todayPlan().list];
    const places = game.availablePlaces();
    const order = h('ol', { class: 'plan-list big' });
    const btns = h('div', { class: 'btn-grid compact' });
    const refresh = () => {
      order.replaceChildren(...(chosen.length ? chosen.map((c) => h('li', {}, LOCATIONS[c as keyof typeof LOCATIONS].short)) : [h('li', { class: 'empty' }, '行き先を順番にタップしてください')]));
      btns.replaceChildren(...places.map((id) => {
        const n = chosen.filter((c) => c === id).length;
        return h('button', {
          class: `btn choice-btn ${n ? 'on' : ''}`,
          onclick: () => {
            if (chosen.length >= 5) return;
            audio.play('click');
            chosen.push(id);
            refresh();
          },
        }, h('span', { class: 'btn-label' }, LOCATIONS[id].short + (n ? `（${n}）` : '')), h('span', { class: 'btn-sub' }, hintFor(id)));
      }));
    };
    const hintFor = (id: string): string => {
      const s = game.s;
      if (id === 'tanakaHome') return s.tanaka.done ? '対応済み' : 'モニタリング（期限2日目）';
      if (id === 'satoHome') return !s.sato.proposal ? 'アセスメント・提案' : s.day >= 3 && !s.sato.monitored ? 'モニタリング' : '設置済み';
      if (id === 'suzukiHome') return s.suzuki.done ? '納品済み' : '訪問・納品';
      return '営業・報告';
    };
    refresh();
    const body = h('div', { class: 'planner' },
      h('p', {}, '今日まわる順番を決めましょう（最大5件）。予定どおりに回れると「段取り」の評価が上がります。同じ居宅に何度も行くのは逆効果です。'),
      order,
      h('button', { class: 'btn small', onclick: () => { chosen.pop(); refresh(); } }, 'ひとつ戻す'),
      h('div', { class: 'group-title' }, '行き先'),
      btns,
    );
    void ui.modal(`${game.s.day}日目の予定を立てる`, body, [
      { label: '予定を立てずに始める', onClick: () => { game.setPlan([]); resolve(); } },
      { label: 'この予定で始める', primary: true, onClick: () => { game.setPlan(chosen as never); resolve(); } },
    ]).then(() => resolve());
  });
}
