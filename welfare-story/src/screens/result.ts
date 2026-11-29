// 6. 生活改善・評価画面（モニタリング結果／エンディング）

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintSatoRoom, paintTitle, drawFigureScaled } from '../gfx/scenes';
import { judgeFit, evaluate, rankOf, satisfaction, placementLabel, suzukiGood, type Evaluation, type FitResult } from '../systems/evaluation';
import { ADJUSTMENTS } from '../data/floorplan';
import { CMS } from '../data/offices';
import { fmtYen, avgTrust } from '../core/state';
import { SALES_TARGET } from '../data/shop';
import type { Line } from '../data/clients';
import { audio } from '../core/audio';
import { header, afterAction } from './common';
import type { App } from './app';

const OUTCOME_TITLE = {
  A: '生活が改善し、花子さんが喜んでいる',
  B: '一部改善したが、新しい課題が残っている',
  C: '適合しなかった。再評価・変更が必要',
} as const;

let shownFor = '';

export function renderResult(app: App, onRestart: () => void): void {
  if (app.game.s.finished) renderEnding(app, onRestart);
  else renderMonitor(app);
}

function monitorLines(fit: FitResult): Line[] {
  if (fit.outcome === 'A') {
    return [
      { who: 'daughter', text: '聞いてください！ 昨日の夜、母がひとりでトイレに行けたんです。', face: 'smile' },
      { who: 'sato', text: '手すりにつかまると、すっと立てるのよ。夜中に娘を起こさなくて済んだわ。', face: 'smile' },
      { who: 'sato', text: '本当にありがとう。あなたに来てもらってよかった。', face: 'smile' },
    ];
  }
  if (fit.outcome === 'B') {
    return [
      { who: 'sato', text: '立ち上がるのは、ずいぶん楽になったのよ。でもね……。', face: 'normal' },
      ...fit.issues.map((i): Line => ({ who: 'daughter', text: i.text, face: 'worry' })),
      { who: 'player', text: '（立ち上がりは改善した。残った課題に、追加の対策が必要だ）' },
    ];
  }
  if (fit.major) {
    return [
      { who: 'sato', text: '使おうとしたら、ぐらっとしてね……。怖くて、使うのをやめてしまったの。', face: 'worry' },
      { who: 'daughter', text: '幸い転ばずに済みましたが……ひやっとしました。', face: 'worry' },
      { who: 'player', text: `（${fit.reason}）` },
    ];
  }
  if (fit.items.some((i) => i.placement.product === 'walker' && (i.placement.position === 'head' || i.placement.position === 'foot'))) {
    return [
      { who: 'sato', text: '歩行車につかまって立とうとしたら、すうっと動いてしまって……。', face: 'worry' },
      { who: 'daughter', text: '部屋が狭くて、向きを変えるのも大変そうでした。', face: 'worry' },
    ];
  }
  return [
    { who: 'sato', text: 'ベッドから立つのは、相変わらず大変ねえ……。', face: 'worry' },
    { who: 'daughter', text: '結局、夜中は私が手を貸しています。', face: 'worry' },
    { who: 'player', text: `（${fit.reason}）` },
  ];
}

function scoreTable(ev: Evaluation): HTMLElement {
  return h('div', { class: 'score-table' }, ...ev.categories.map((c) =>
    h('details', { class: 'score-cat' },
      h('summary', {},
        h('span', { class: 'sc-label' }, c.label),
        h('span', { class: 'sc-bar' }, h('span', { class: 'sc-fill', style: `width:${(c.got / c.max) * 100}%` })),
        h('span', { class: 'sc-num' }, `${c.got}/${c.max}`),
      ),
      h('ul', {}, ...c.items.map((i) => h('li', { class: i.got >= i.max && i.max > 0 ? 'ok' : i.got > 0 ? 'mid' : 'ng' },
        h('span', { class: 'si-pt' }, i.max ? `${i.got}/${i.max}` : `+${i.got}`), h('span', { class: 'si-label' }, i.label), h('span', { class: 'si-note' }, i.note)))),
    ),
  ));
}

function renderMonitor(app: App): void {
  const { ui, game } = app;
  const s = game.s;
  const st = s.sato;
  const p = st.proposal!;
  const fit = judgeFit(p);
  const outcome = fit.outcome;
  ui.paint((px) =>
    paintSatoRoom(px, {
      rug: !p.adjustments.includes('removeRug') || fit.issues.some((i) => i.key === 'familyChange'),
      clothesCase: !p.adjustments.includes('moveCase'),
      placements: p.placements,
      sato: outcome === 'C' ? 'sit' : 'stand',
      smile: outcome === 'A',
      daughter: true,
      evening: outcome === 'A',
      unstable: fit.major,
    }),
  );
  ui.clearOverlay();
  ui.overlay.append(h('div', { class: `outcome-badge rank-${outcome}` }, h('span', { class: 'ob-letter' }, outcome), h('span', { class: 'ob-text' }, OUTCOME_TITLE[outcome])));

  const ev = evaluate(s)!;
  const key = `${s.day}:${JSON.stringify(p.placements)}:${p.adjustments.join(',')}:${p.explainFamily}:${st.reproposed}`;
  const play = shownFor !== key;
  shownFor = key;

  const canRe = !st.reproposed && outcome !== 'A';
  const levelMark = { good: '◎', partial: '△', poor: '×', major: '危険' } as const;
  const prop = h('div', { class: 'proposal-summary window inset' },
    p.placements.length
      ? h('ul', { class: 'fit-list' }, ...fit.items.map((i) => h('li', { class: `fit-${i.level}` }, h('b', {}, `${levelMark[i.level]} `), placementLabel(i.placement), h('span', { class: 'fit-reason' }, i.reason))))
      : h('div', {}, '福祉用具：なし（環境の調整のみ）'),
    h('div', {}, `環境の調整：${p.adjustments.length ? p.adjustments.map((a) => ADJUSTMENTS[a].label).join('、') : 'なし'}／説明：${p.explainFamily ? '本人・娘さん' : '本人のみ'}`),
  );
  const issues = fit.issues.length || outcome === 'C'
    ? h('div', { class: 'issues' },
        h('div', { class: 'group-title' }, outcome === 'C' ? '適合しなかった理由' : '残った課題と対策'),
        outcome === 'C'
          ? h('p', { class: 'issue major' }, fit.reason)
          : h('ul', {}, ...fit.issues.map((i) => h('li', {}, i.text, h('span', { class: 'fix' }, `→ 対策：${i.fix}`)))),
      )
    : h('p', { class: 'good-news' }, '主訴の立ち上がりも、トイレまでの安全も確保できた。');

  ui.setPanel(
    header(st.reproposed ? '再提案後の生活' : 'モニタリング結果', `結果 ${outcome}：${OUTCOME_TITLE[outcome]}`),
    prop,
    issues,
    h('div', { class: 'group-title' }, `提案評価（暫定）　${ev.total}点`),
    scoreTable(ev),
    ...ev.notes.map((n) => h('p', { class: 'note' }, n)),
    h('p', { class: 'note' }, '※ 評価の判定条件は仮実装です（専門監修後に変更予定）。報告・フォローは最終日まで加点されます。'),
    h('div', { class: 'bar-actions' },
      canRe ? actionBtn(ui, { label: '再提案する', sub: '商品選定・設置へ（30分〜）', primary: true, onClick: () => { game.goto('placement'); app.render(); } }) : null,
      actionBtn(ui, { label: 'お宅に戻る', sub: 'ケアマネへの報告も忘れずに', primary: !canRe, onClick: () => { game.goto('home'); app.render(); } }),
    ),
  );
  ui.liftActions();

  if (play) {
    audio.play(outcome === 'A' ? 'fanfare' : outcome === 'B' ? 'success' : 'warn');
    const lines = monitorLines(fit);
    if (st.reproposed && outcome !== 'C') lines.unshift({ who: 'narration', text: '見直した内容で、もう一度動作を確かめてもらった。' });
    void afterAction(app, { lines, toasts: [] }).then(() => undefined);
  }
}

function renderEnding(app: App, onRestart: () => void): void {
  const { ui, game } = app;
  const s = game.s;
  const ev = evaluate(s);
  const fit = s.sato.proposal ? judgeFit(s.sato.proposal) : null;
  const outcome = fit?.outcome ?? 'C';
  const total = ev?.total ?? 0;
  const rank = rankOf(total);
  const sat = satisfaction(s);
  const tv = Object.values(s.trust);
  const trust = Math.round(tv.reduce((a, b) => a + b, 0) / tv.length);
  const totalIncome = s.income.reduce((a, b) => a + b.amount, 0);

  ui.paint((p) => {
    paintTitle(p, 'day');
    if (outcome !== 'C') drawFigureScaled(p, 'sato', 196, 168, 1, 'stand', true);
    if (outcome !== 'C') drawFigureScaled(p, 'daughter', 212, 168, 1, 'stand', true);
    drawFigureScaled(p, 'senior', 140, 168, 1, 'stand', true);
  });
  ui.clearOverlay();
  ui.overlay.append(h('div', { class: 'sign-text', style: 'left:36%;top:34.5%' }, 'パナ・ビー・エム'));
  ui.overlay.append(h('div', { class: 'ending-title' }, h('div', { class: 'title-sub' }, '4日間の業務、おつかれさまでした'), h('div', { class: 'title-main small' }, 'はじめての「ありがとう」')));

  const meter = (label: string, v: number, cls: string) =>
    h('div', { class: 'meter' }, h('div', { class: 'meter-label' }, label), h('div', { class: 'meter-bar' }, h('span', { class: `meter-fill ${cls}`, style: `width:${v}%` })), h('div', { class: 'meter-num' }, `${v}`));

  ui.setPanel(
    header('生活改善・評価', `総合ランク ${rank}`),
    h('div', { class: 'meters' },
      meter('利用者満足度', sat, 'm-sat'),
      meter('ケアマネジャー信頼度', trust, 'm-trust'),
      meter('提案評価', total, 'm-prop'),
      meter('段取り', s.dandori, 'm-dan'),
      meter('社内の信頼', avgTrust(s.staffTrust), 'm-staff'),
    ),
    h('div', { class: 'trust-detail note' }, Object.values(CMS).map((c) => `${c.name.replace('ケアマネ', '')} ${s.trust[c.id]}`).join('　／　')),
    h('div', { class: 'window inset' },
      h('div', {}, `4日間のレンタル収入：${fmtYen(totalIncome)}（売上目標 ${fmtYen(SALES_TARGET)}：${totalIncome >= SALES_TARGET ? '達成！' : '未達'}）`),
      h('div', {}, `使ったお金：${fmtYen(s.spent)}（部品代・同行費・消毒点検費など）／所持金 ${fmtYen(s.money)}`),
      h('div', {}, `あなたの担当でレンタル中：${s.rentals.length}点`),
      h('div', {}, `残業：合計${s.overtime}分${s.overtimeLog.length ? `（${s.overtimeLog.map((o) => `${o.day}日目 ${o.minutes}分`).join('、')}）` : ''}`),
      h('div', { class: 'note' }, '収入は、生活に合った道具が使い続けられた結果です。評価の中心は生活改善です。'),
    ),
    h('div', { class: 'group-title' }, `提案評価の内訳（${total}/100点）`),
    ev ? scoreTable(ev) : h('p', { class: 'issue major' }, '佐藤様への提案・設置まで進めませんでした。'),
    ...(ev?.notes ?? []).map((n) => h('p', { class: 'note' }, n)),
    h('p', { class: 'note' }, '※ 売上ではなく、利用者さんの生活がどれだけ良くなったかで評価しています。判定条件は仮実装です。'),
    h('div', { class: 'bar-actions' },
      actionBtn(ui, { label: 'もう一度プレイする', primary: true, onClick: onRestart }),
      actionBtn(ui, { label: 'タイトルへ', onClick: () => app.backToTitle() }),
    ),
  );
  ui.liftActions();

  const key = `ending:${total}:${sat}`;
  if (shownFor === key) return;
  shownFor = key;
  audio.play(rank === 'S' || rank === 'A' ? 'fanfare' : 'success');
  void afterAction(app, { lines: endingLines(app, outcome, rank, total), toasts: [] });
}

function endingLines(app: App, outcome: 'A' | 'B' | 'C', rank: string, total: number): Line[] {
  const s = app.game.s;
  const lines: Line[] = [];
  if (!s.sato.proposal) {
    lines.push({ who: 'senior', text: '佐藤様への提案まで、たどり着けなかったわね。次は時間の使い方を工夫してみましょう。' });
  } else if (outcome === 'A') {
    lines.push(
      { who: 'sato', text: '夜中にね、自分の足でトイレまで行けたの。それがこんなにうれしいなんて。', face: 'smile' },
      { who: 'daughter', text: '母の笑顔、久しぶりに見ました。本当にありがとうございました。', face: 'smile' },
    );
  } else if (outcome === 'B') {
    lines.push(
      { who: 'sato', text: 'ずいぶん楽になったわ。まだ気になるところもあるけれど……また相談させてね。', face: 'smile' },
      { who: 'daughter', text: '親身になってくださって、ありがとうございました。' },
    );
  } else {
    lines.push(
      { who: 'sato', text: '来てくれてありがとうね。また、いろいろ教えてちょうだい。', face: 'normal' },
      { who: 'daughter', text: 'もう一度、一緒に考えていただけると助かります。', face: 'worry' },
    );
  }
  if (s.suzuki.done) lines.push({ who: 'suzuki', text: suzukiGood(s) ? 'あなたのおかげで、また自分で買い物に行けるようになったわ。' : '歩行車、もう少し練習してみるわね。', face: suzukiGood(s) ? 'smile' : 'normal' });
  if (s.tanaka.done) lines.push({ who: 'tanaka', text: s.tanaka.neglected ? '待たされたが、まあ来てくれてよかったよ。' : 'あんたのおかげで、毎朝の散歩が楽しみだよ。', face: s.tanaka.neglected ? 'normal' : 'smile' });
  const cm = s.sato.referredBy;
  if (cm) lines.push({ who: CMS[cm].speaker, text: s.trust[cm] >= 45 ? 'また何かあったら、真っ先にあなたに相談するわね。' : '次も期待していますよ。', face: s.trust[cm] >= 45 ? 'smile' : 'normal' });
  const S = (text: string, face: 'smile' | 'normal' | 'worry' = 'normal'): Line => ({ who: 'senior', text, face });
  if (rank === 'S') lines.push(S(`${total}点！ 本人の希望から安全確認、報告まで、文句なしよ。もう立派な相談員ね。`, 'smile'));
  else if (rank === 'A') lines.push(S(`${total}点。よく頑張ったわね。細かいところを詰めれば、もっと良くなるわ。`, 'smile'));
  else if (rank === 'B') lines.push(S(`${total}点。いい経験になったわね。何が足りなかったか、評価の内訳を見返してみて。`));
  else lines.push(S(`${total}点。悔しいわね。でも、失敗から学べるのがこの仕事のいいところよ。`, 'worry'));
  if (s.tanaka.neglected) lines.push(S('新規の依頼も大事。でも、今まで使ってくださっている方を忘れちゃだめよ。'));
  if (s.sato.reproposed) lines.push(S('モニタリングで課題を見つけて、すぐ再提案できたのは立派だったわ。'));
  if (s.dandori >= 75) lines.push(S('毎日の予定の立て方も上手だったわ。段取りは信頼につながるのよ。', 'smile'));
  else if (s.dandori < 50) lines.push(S('一日の段取りはまだまだね。朝のうちに、どこを回るか決めておくといいわ。'));
  const K = (text: string, face: 'smile' | 'normal' | 'worry' = 'normal'): Line => ({ who: 'kikuchi', text, face });
  const totalIncome = s.income.reduce((a, b) => a + b.amount, 0);
  if (totalIncome >= SALES_TARGET) lines.push(K(`売上目標の${fmtYen(SALES_TARGET)}も達成したな。利用者さんに合う道具を選んだ結果だ。よくやった。`, 'smile'));
  else lines.push(K(`売上は${fmtYen(totalIncome)}。目標には届かなかったが、数字は合う提案を続ければ後からついてくる。`));
  if (s.overtime === 0) lines.push(K('4日間、残業なしか。段取りがいい証拠だ。', 'smile'));
  else if (s.rushDays.length) lines.push(K(`残業は合計${s.overtime}分。利用者さんを優先した結果なら、それも大事な判断だ。次は段取りで減らしていけ。`));
  else lines.push(K(`残業が合計${s.overtime}分あったな。時間の使い方は、明日からの課題だ。`, 'worry'));
  if (avgTrust(s.staffTrust) >= 45) lines.push({ who: 'yamaguchi', text: 'こまめに報告してくれたから、店のみんなも安心してフォローできたよ。社内の連携も立派な仕事だね。', face: 'smile' });
  else lines.push({ who: 'yamaguchi', text: '外での仕事も大事だけど、店のみんなにもどんどん報告・相談してね。チームで動くと、もっと楽になるよ。' });
  lines.push(S('福祉用具は、置いて終わりじゃない。その人の「できる」を増やす道具よ。これからもよろしくね。', 'smile'));
  return lines;
}
