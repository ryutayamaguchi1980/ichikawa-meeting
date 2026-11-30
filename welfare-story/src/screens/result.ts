// 6. 生活改善・評価画面（モニタリング結果／1週間の振り返り）

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintTitle, drawFigureScaled } from '../gfx/scenes';
import { paintCaseScene } from '../gfx/rooms';
import { caseOf, judgeFit, evaluateCase, weekEvaluation, rankOf, satisfaction, placementLabel, suzukiGood, removableItems, type Evaluation } from '../systems/evaluation';
import { CMS } from '../data/offices';
import { CASES, casesOfWeek, type CaseId } from '../data/cases';
import { disease } from '../data/diseases';
import type { Line } from '../data/clients';
import { fmtYen, avgTrust } from '../core/state';
import { SALES_TARGET } from '../data/shop';
import { audio } from '../core/audio';
import { header, afterAction } from './common';
import type { App } from './app';

const OUTCOME_TITLE = {
  A: '生活が改善し、喜んでいる',
  B: '一部改善したが、新しい課題が残っている',
  C: '適合しなかった。再評価・変更が必要',
} as const;

let shownFor = '';

export function renderResult(app: App, onRestart: () => void, onContinue: () => void): void {
  if (app.game.s.finished) renderEnding(app, onRestart, onContinue);
  else renderMonitor(app);
}

function scoreTable(ev: Evaluation): HTMLElement {
  return h('div', { class: 'score-table' }, ...ev.categories.map((cat) =>
    h('details', { class: 'score-cat' },
      h('summary', {}, h('span', { class: 'sc-label' }, cat.label), h('span', { class: 'sc-bar' }, h('span', { class: 'sc-fill', style: `width:${(cat.got / cat.max) * 100}%` })), h('span', { class: 'sc-num' }, `${cat.got}/${cat.max}`)),
      h('ul', {}, ...cat.items.map((i) => h('li', { class: i.got >= i.max && i.max > 0 ? 'ok' : i.got > 0 ? 'mid' : 'ng' },
        h('span', { class: 'si-pt' }, i.max ? `${i.got}/${i.max}` : `+${i.got}`), h('span', { class: 'si-label' }, i.label), h('span', { class: 'si-note' }, i.note)))),
    ),
  ));
}

function renderMonitor(app: App): void {
  const { ui, game } = app;
  const s = game.s;
  const id = (s.activeCase ?? game.caseAt()) as CaseId;
  const st = s.cases[id]!;
  const c = caseOf(s, id);
  const p = st.proposal!;
  const fit = judgeFit(c, p);
  const outcome = fit.outcome;
  const removed = removableItems(fit).map((r) => r.placement);
  ui.paint((px) => paintCaseScene(px, {
    scene: c.scenes[0], c,
    placements: p.placements,
    adjustments: fit.issues.some((i) => i.key === 'family') ? [] : p.adjustments,
    person: { pose: outcome === 'C' ? (c.scenes[0] === 'bedroom' ? 'sit' : 'stand') : 'stand', smile: outcome === 'A' },
    family: true,
    danger: fit.items.filter((i) => i.level === 'major').map((i) => i.placement.spot),
  }));
  ui.clearOverlay();
  ui.overlay.append(h('div', { class: `outcome-badge rank-${outcome}` }, h('span', { class: 'ob-letter' }, outcome), h('span', { class: 'ob-text' }, OUTCOME_TITLE[outcome])));

  const ev = evaluateCase(s, id)!;
  const key = `${id}:${s.day}:${JSON.stringify(p)}:${st.reproposed}`;
  const play = shownFor !== key;
  shownFor = key;
  const canRe = !st.reproposed && outcome !== 'A';
  const levelMark = { good: '◎', partial: '△', poor: '×', major: '危険' } as const;
  const prop = h('div', { class: 'proposal-summary window inset' },
    p.placements.length ? h('ul', { class: 'fit-list' }, ...fit.items.map((i) => h('li', { class: `fit-${i.level}` }, h('b', {}, `${levelMark[i.level]} `), placementLabel(c, i.placement), removed.includes(i.placement) ? '（引き上げ）' : '', h('span', { class: 'fit-reason' }, i.reason)))) : h('div', {}, '用具：なし（環境の調整のみ）'),
    h('div', {}, `環境の調整：${p.adjustments.length ? p.adjustments.map((a) => c.adjustments.find((x) => x.id === a)?.label).join('、') : 'なし'}／説明：${p.explainFamily ? '本人・ご家族' : '本人のみ'}`),
  );
  const issues = fit.issues.length || outcome === 'C'
    ? h('div', { class: 'issues' }, h('div', { class: 'group-title' }, outcome === 'C' ? '適合しなかった理由' : '残った課題と対策'),
        outcome === 'C' ? h('p', { class: 'issue major' }, fit.reason) : h('ul', {}, ...fit.issues.map((i) => h('li', {}, i.text, h('span', { class: 'fix' }, `→ 対策：${i.fix}`)))))
    : h('p', { class: 'good-news' }, `「${c.goal}」がかなった。`);

  ui.setPanel(
    header(st.reproposed ? `${c.name}様：再提案後の生活` : `${c.name}様：モニタリング結果`, `結果 ${outcome}：${OUTCOME_TITLE[outcome]}`),
    prop, issues,
    h('div', { class: 'group-title' }, `提案評価（暫定）　${ev.total}点`),
    scoreTable(ev),
    ...ev.notes.map((n) => h('p', { class: 'note' }, n)),
    h('p', { class: 'note' }, '※ 評価の判定条件は仮実装です（専門監修後に変更予定）。報告・フォローは週の終わりまで加点されます。'),
    h('div', { class: 'bar-actions' },
      canRe ? actionBtn(ui, { label: '再提案する', sub: '設置へ', primary: true, onClick: () => { game.goto('placement'); app.render(); } }) : null,
      actionBtn(ui, { label: 'お宅に戻る', sub: 'ケアマネへの報告も忘れずに', primary: !canRe, onClick: () => { game.goto('home'); app.render(); } }),
    ),
  );
  ui.liftActions();

  if (play) {
    audio.play(outcome === 'A' ? 'fanfare' : outcome === 'B' ? 'success' : 'warn');
    const lines: Line[] = outcome === 'A'
      ? c.thanks
      : outcome === 'B'
        ? [{ who: c.speaker, text: 'だいぶ楽になったよ。でもね……。' }, ...fit.issues.map((i): Line => ({ who: c.familySpeaker, text: i.text, face: 'worry' }))]
        : [{ who: c.speaker, text: fit.major ? '使おうとしたら、ぐらっとしてね……。怖くて使うのをやめてしまったよ。' : '正直、あまり変わらなかったねえ……。', face: 'worry' }, ...game.hint([{ who: 'player', text: `（${fit.reason}）` }])];
    if (st.reproposed && outcome !== 'C') lines.unshift({ who: 'narration', text: '見直した内容で、もう一度動作を確かめてもらった。' });
    void afterAction(app, { lines, toasts: [] });
  }
}

function renderEnding(app: App, onRestart: () => void, onContinue: () => void): void {
  const { ui, game } = app;
  const s = game.s;
  const wk = weekEvaluation(s);
  const total = wk.total;
  const rank = rankOf(total);
  const sat = satisfaction(s);
  const trust = avgTrust(s.trust);
  const income = s.income.filter((i) => i.week === s.week).reduce((a, b) => a + b.amount, 0);
  const overtime = s.overtimeLog.filter((o) => o.week === s.week).reduce((a, b) => a + b.minutes, 0);
  const ids = casesOfWeek(s.week).filter((id) => s.cases[id]?.referred);

  ui.paint((p) => {
    paintTitle(p, 'day');
    let x = 196;
    for (const id of ids) {
      const st = s.cases[id];
      if (st?.proposal && judgeFit(caseOf(s, id), st.proposal).outcome !== 'C') {
        drawFigureScaled(p, CASES[id].speaker as never, x, 168, 1, 'stand', true);
        x += 18;
      }
    }
    drawFigureScaled(p, 'senior', 140, 168, 1, 'stand', true);
  });
  ui.clearOverlay();
  ui.overlay.append(h('div', { class: 'sign-text', style: 'left:36%;top:34.5%' }, 'パナ・ビー・エム'));
  ui.overlay.append(h('div', { class: 'ending-title' }, h('div', { class: 'title-sub' }, `${s.week}週目の研修、おつかれさまでした`), h('div', { class: 'title-main small' }, s.hints ? 'はじめての「ありがとう」' : 'ヒントなしで修了！')));

  const meter = (label: string, v: number, cls: string) =>
    h('div', { class: 'meter' }, h('div', { class: 'meter-label' }, label), h('div', { class: 'meter-bar' }, h('span', { class: `meter-fill ${cls}`, style: `width:${Math.max(0, Math.min(100, v))}%` })), h('div', { class: 'meter-num' }, `${v}`));

  const caseRows = h('div', { class: 'case-results' }, ...ids.map((id) => {
    const ev = wk.evals.find((e) => e.caseId === id);
    const c = caseOf(s, id);
    const st = s.cases[id]!;
    const outcome = st.proposal ? judgeFit(c, st.proposal).outcome : '-';
    return h('details', { class: 'case-row' },
      h('summary', {}, h('span', { class: `cr-badge rank-${outcome}` }, outcome), h('span', { class: 'cr-name' }, `${c.name}様`), h('span', { class: 'cr-dz' }, disease(c.disease).name), h('span', { class: 'cr-pt' }, ev ? `${ev.total}点` : '未提案')),
      c.layout ? h('p', { class: 'note' }, `間取り：${c.layout.name}（${c.layout.desc}）`) : null,
      ev ? scoreTable(ev) : h('p', { class: 'issue major' }, '依頼を受けましたが、提案・設置まで進めませんでした。'),
      ...(ev?.notes ?? []).map((n) => h('p', { class: 'note' }, n)),
    );
  }));

  const history = s.weekResults.length > 1
    ? h('div', { class: 'window inset' }, ...s.weekResults.map((r) => h('div', {}, `${r.week}週目：提案評価${r.total}点・満足度${r.satisfaction}・残業${r.overtime}分${r.hints ? '' : '（ヒントなし）'}`)))
    : null;

  ui.setPanel(
    header(`${s.week}週目の振り返り`, `総合ランク ${rank}${s.hints ? '' : '　｜　ヒントなしで修了'}`),
    h('div', { class: 'meters' },
      meter('利用者満足度', sat, 'm-sat'),
      meter('ケアマネジャー信頼度', trust, 'm-trust'),
      meter('提案評価', total, 'm-prop'),
      meter('段取り', s.dandori, 'm-dan'),
      meter('社内の信頼', avgTrust(s.staffTrust), 'm-staff'),
    ),
    h('div', { class: 'window inset' },
      h('div', {}, `今週のレンタル収入・販売：${fmtYen(income)}（売上目標 ${fmtYen(SALES_TARGET)}：${income >= SALES_TARGET ? '達成！' : '未達'}）`),
      h('div', {}, `使ったお金：${fmtYen(s.spent)}／所持金 ${fmtYen(s.money)}`),
      h('div', {}, `残業：${overtime}分`),
    ),
    h('div', { class: 'group-title' }, `利用者さんごとの提案評価（平均 ${total}点）`),
    caseRows,
    history,
    h('p', { class: 'note' }, '※ 売上ではなく、利用者さんの生活がどれだけ良くなったかで評価しています。判定条件は仮実装です。'),
    h('div', { class: 'bar-actions' },
      s.week === 1 ? actionBtn(ui, { label: '来週も続ける', sub: '2週目へ（信頼度・お金は引き継ぎ）', primary: true, onClick: onContinue }) : null,
      actionBtn(ui, { label: 'もう一度プレイ', sub: '1週目から', primary: s.week !== 1, onClick: onRestart }),
      actionBtn(ui, { label: 'タイトルへ', onClick: () => app.backToTitle() }),
    ),
  );
  ui.liftActions();

  const key = `ending:${s.week}:${total}:${sat}`;
  if (shownFor === key) return;
  shownFor = key;
  audio.play(rank === 'S' || rank === 'A' ? 'fanfare' : 'success');
  void afterAction(app, { lines: endingLines(app, ids, rank, total, income, overtime), toasts: [] });
}

function endingLines(app: App, ids: CaseId[], rank: string, total: number, income: number, overtime: number): Line[] {
  const s = app.game.s;
  const lines: Line[] = [];
  for (const id of ids) {
    const st = s.cases[id];
    if (!st?.proposal) continue;
    const c = caseOf(s, id);
    if (judgeFit(c, st.proposal).outcome === 'A') lines.push(c.thanks[0]);
  }
  if (s.week === 1 && s.suzuki.done && suzukiGood(s)) lines.push({ who: 'suzuki', text: 'あなたのおかげで、また自分で買い物に行けるようになったわ。', face: 'smile' });
  const best = (Object.keys(s.trust) as (keyof typeof s.trust)[]).sort((a, b) => s.trust[b] - s.trust[a])[0];
  lines.push({ who: CMS[best].speaker, text: s.trust[best] >= 45 ? `${app.game.cmCalls(best)}、また何かあったら、真っ先にあなたに相談するわね。` : '次も期待していますよ。', face: s.trust[best] >= 45 ? 'smile' : 'normal' });
  const K = (text: string, face: Line['face'] = 'normal'): Line => ({ who: 'kikuchi', text, face });
  const S = (text: string, face: Line['face'] = 'normal'): Line => ({ who: 'senior', text, face });
  lines.push(income >= SALES_TARGET ? K(`売上目標の${fmtYen(SALES_TARGET)}も達成したな。利用者さんに合う道具を選んだ結果だ。`, 'smile') : K(`売上は${fmtYen(income)}。数字は、合う提案を続ければ後からついてくる。`));
  lines.push(overtime === 0 ? K('今週は残業なしか。段取りがいい証拠だ。', 'smile') : K(`残業は${overtime}分。利用者さんを優先した結果なら大事な判断だが、段取りで減らしていけ。`));
  lines.push(avgTrust(s.staffTrust) >= 45
    ? { who: 'yamaguchi', text: 'こまめに報告してくれたから、店のみんなも安心してフォローできたよ。', face: 'smile' }
    : { who: 'yamaguchi', text: '店のみんなにも、どんどん報告・相談してね。チームで動くと、もっと楽になるよ。' });
  if (rank === 'S') lines.push(S(`${total}点！ 病気の特徴まで見て提案できていたわ。もう立派な相談員ね。`, 'smile'));
  else if (rank === 'A') lines.push(S(`${total}点。よく頑張ったわね。細かいところを詰めれば、もっと良くなるわ。`, 'smile'));
  else if (rank === 'B') lines.push(S(`${total}点。いい経験になったわね。評価の内訳を見返してみて。`));
  else lines.push(S(`${total}点。悔しいわね。でも、失敗から学べるのがこの仕事のいいところよ。`, 'worry'));
  if (!s.hints) lines.push(S('しかもヒントなしで。自分の目で見て判断できた証拠よ。', 'smile'));
  lines.push(s.week === 1
    ? S('来週は、また別の利用者さんを担当してもらうわ。続けるなら、次は浴室やベランダの提案もあるわよ。', 'smile')
    : S('2週間の研修、おつかれさま。福祉用具は、その人の「できる」を増やす道具よ。これからもよろしくね。', 'smile'));
  return lines;
}
