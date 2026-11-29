// 提案の適合判定と採点
// 判定の数値・文言は data/rules.ts（仮実装）を参照する。

import type { GameState, Outcome, Placement, Proposal } from '../core/state';
import type { SatoCheckId } from '../data/clients';
import { PRODUCTS } from '../data/products';
import { POSITIONS } from '../data/floorplan';
import {
  FIT_TABLE,
  NO_PRODUCT_REASON,
  SECONDARY_ISSUES,
  SCORE_ITEMS,
  SCORE_MAX,
  MAJOR_SAFETY_CAP,
  REPROPOSAL_RECOVERY,
  OPTION_FIT,
  type FitLevel,
  type NeedId,
} from '../data/rules';
import { OPTIONS } from '../data/products';

export interface Issue {
  key: keyof typeof SECONDARY_ISSUES;
  text: string;
  fix: string;
}

export interface PlacementFit {
  placement: Placement;
  level: FitLevel;
  covers?: NeedId;
  reason: string;
}

export interface FitResult {
  items: PlacementFit[];
  covered: NeedId[];
  solvesStandup: boolean;
  major: boolean;
  majorReasons: string[];
  /** C判定の理由（主訴が解決しない、重大な問題など） */
  reason: string;
  issues: Issue[];
  outcome: Outcome;
}

export function judgePlacement(pl: Placement, p: Pick<Proposal, 'adjustments'>): PlacementFit {
  const rule = FIT_TABLE[pl.product][pl.position];
  if (rule.unless && !p.adjustments.includes(rule.unless.adjustMissing)) {
    return { placement: pl, level: rule.unless.level, covers: rule.unless.covers, reason: rule.unless.reason };
  }
  return { placement: pl, level: rule.level, covers: rule.covers, reason: rule.reason };
}

export function placementLabel(pl: Placement): string {
  return `${PRODUCTS[pl.product].name}（${POSITIONS[pl.position].label}）`;
}

export function judgeFit(p: Proposal): FitResult {
  const items = p.placements.map((pl) => judgePlacement(pl, p));
  const major = items.some((i) => i.level === 'major');
  const majorReasons = items.filter((i) => i.level === 'major').map((i) => i.reason);
  const covered = [...new Set(items.filter((i) => i.level === 'good' && i.covers).map((i) => i.covers!))];
  const solves = covered.includes('standup');
  const issues: Issue[] = [];
  if (solves && !major) {
    const rugRemoved = p.adjustments.includes('removeRug');
    if (!rugRemoved) issues.push({ key: 'rug', ...SECONDARY_ISSUES.rug });
    if (!p.adjustments.includes('moveCase')) issues.push({ key: 'clothesCase', ...SECONDARY_ISSUES.clothesCase });
    // 環境の変化：適切に設置しても、家族が環境を戻してしまうケース
    if (rugRemoved && !p.explainFamily) issues.push({ key: 'familyChange', ...SECONDARY_ISSUES.familyChange });
    if (!covered.includes('door')) issues.push({ key: 'door', ...SECONDARY_ISSUES.door });
    if (!covered.includes('toilet')) issues.push({ key: 'toilet', ...SECONDARY_ISSUES.toilet });
    if (items.some((i) => i.level === 'poor')) issues.push({ key: 'badPlacement', ...SECONDARY_ISSUES.badPlacement });
  }
  let reason = '';
  if (major) reason = majorReasons.join(' ');
  else if (!solves) {
    const bedTry = items.find((i) => i.placement.position === 'head' || i.placement.position === 'foot');
    reason = bedTry ? bedTry.reason : p.placements.length ? 'ベッドからの立ち上がりを支える手すりが提案に含まれていない。' : NO_PRODUCT_REASON;
  }
  const outcome: Outcome = major || !solves ? 'C' : issues.length ? 'B' : 'A';
  return { items, covered, solvesStandup: solves, major, majorReasons, reason, issues, outcome };
}

/** 納品前の安全確認チェック。不足していれば項目を返す */
export function missingSafetyChecks(p: Proposal, checks: SatoCheckId[]): SatoCheckId[] {
  const req = new Set<SatoCheckId>(['standup']);
  for (const pl of p.placements) for (const c of PRODUCTS[pl.product].requiredChecks) req.add(c);
  return [...req].filter((c) => !checks.includes(c));
}

/** 引き上げが必要な設置（重大な問題・使えない場所） */
export function removableItems(fit: FitResult): PlacementFit[] {
  return fit.items.filter((i) => i.level === 'major' || i.level === 'poor');
}

export interface ScoreItem {
  label: string;
  got: number;
  max: number;
  note: string;
}

export interface ScoreCategory {
  key: keyof typeof SCORE_MAX;
  label: string;
  got: number;
  max: number;
  items: ScoreItem[];
}

export interface Evaluation {
  categories: ScoreCategory[];
  total: number;
  capped: boolean;
  fit: FitResult;
  notes: string[];
}

function item(label: string, ok: boolean, pts: number, okNote: string, ngNote: string): ScoreItem {
  return { label, got: ok ? pts : 0, max: pts, note: ok ? okNote : ngNote };
}

function sum(items: ScoreItem[]): number {
  return items.reduce((a, b) => a + b.got, 0);
}

/** 付属手すり（ウェーブ型・D型）の判定 */
export function optionFit(pl: Placement): { ok: boolean; reason: string } | null {
  if (!pl.option) return null;
  const f = OPTION_FIT[pl.position][pl.option];
  return f ?? { ok: false, reason: `この場所では${OPTIONS[pl.option].name}は役に立たない。` };
}

function optionItem(p: Proposal): ScoreItem {
  const fits = p.placements.map(optionFit).filter((x): x is { ok: boolean; reason: string } => !!x);
  const max = SCORE_ITEMS.product.option;
  if (!fits.length) return { label: '付属手すりの選択', got: 0, max, note: 'ナイスポジションバーに合った付属手すり（ウェーブ型・D型）を付けると、より使いやすくなる。' };
  const bad = fits.filter((f) => !f.ok);
  if (bad.length) return { label: '付属手すりの選択', got: 0, max, note: bad.map((b) => b.reason).join(' ') };
  return { label: '付属手すりの選択', got: max, max, note: fits.map((f) => f.reason).join(' ') };
}

/** 提案そのもの（商品選定・設置）の2カテゴリを計算 */
function proposalCategories(p: Proposal, checks: SatoCheckId[], fit: FitResult): ScoreCategory[] {
  const S = SCORE_ITEMS;
  const core = fit.items.find((i) => i.covers === 'standup' && i.level === 'good');
  const prodItems: ScoreItem[] = [
    core
      ? { label: '立ち上がりの手すり', got: S.product.core, max: S.product.core, note: `${PRODUCTS[core.placement.product].name}：ベッドからの立ち上がりを支えられる。` }
      : { label: '立ち上がりの手すり', got: 0, max: S.product.core, note: fit.reason || '主訴（ベッドからの立ち上がり）に合う提案になっていない。' },
    item('扉の開け閉めへの対策', fit.covered.includes('door'), S.product.door, '扉の横に支えを用意した。', checks.includes('route') ? '扉を開けるときのふらつきが残っている。' : '動線を確認していないため、扉の課題に気づけなかった。'),
    optionItem(p),
    item('トイレの立ち座りへの対策', fit.covered.includes('toilet'), S.product.toilet, 'トイレでの立ち座りにも手すりを用意した。', checks.includes('route') ? 'トイレの立ち座りの課題が残っている。' : '動線を確認していないため、トイレの課題に気づけなかった。'),
  ];

  const safety: ScoreItem[] = [];
  if (fit.major) {
    safety.push({ label: '重大な安全上の問題', got: 0, max: SCORE_MAX.safety, note: `【重大】${fit.majorReasons.join(' ')} この項目は0点となり、合計点にも上限がかかります。` });
  } else {
    const bed = fit.items.find((i) => i.placement.position === 'head' || i.placement.position === 'foot');
    safety.push(item('立ち上がりの手すりの位置', !!core, S.safety.corePosition, core ? core.reason : '', bed ? bed.reason : 'ベッドのそばに手すりがない。'));
    const bad = fit.items.filter((i) => i.level === 'poor');
    safety.push(item('使えない場所への設置がない', bad.length === 0, S.safety.noBadPlacement, 'すべての手すりが、使える場所に設置されている。', bad.map((b) => `${placementLabel(b.placement)}：${b.reason}`).join(' ')));
    safety.push(item('敷物への対応', p.adjustments.includes('removeRug'), S.safety.rugHandled, '足元の敷物を片付けた。', checks.includes('rug') ? '敷物がつまずきの原因になったまま。' : '敷物を確認していないため対応できなかった。'));
    safety.push(item('通路の確保', p.adjustments.includes('moveCase'), S.safety.caseHandled, '衣装ケースを移動し、トイレまでの通路を広げた。', checks.includes('route') ? '通路の狭さが残っている。' : '動線を確認していないため、通路の問題に気づけなかった。'));
    safety.push(item('安全確認（床・天井・敷物）', checks.includes('floor') && checks.includes('rug'), S.safety.safetyChecks, '設置前に床・天井と敷物を確認した。', '床・天井または敷物の確認が不足していた。'));
  }
  return [
    { key: 'product', label: '商品選定', got: sum(prodItems), max: SCORE_MAX.product, items: prodItems },
    { key: 'safety', label: '設置場所・安全確認', got: sum(safety), max: SCORE_MAX.safety, items: safety },
  ];
}

export interface FinalFlags {
  reportAfterInstall: boolean;
  reportAfterMonitoring: boolean;
  tanakaOnTime: boolean;
}

export function getFlags(s: GameState): FinalFlags {
  const cm = s.sato.referredBy;
  return {
    reportAfterInstall: !!cm && s.reported.includes(`${cm}:sato-install`),
    reportAfterMonitoring: !!cm && s.reported.includes(`${cm}:sato-monitor`),
    tanakaOnTime: s.tanaka.done && (s.tanaka.doneDay ?? 99) <= 2,
  };
}

/**
 * 総合評価。再提案があった場合は、初回提案の評価をベースに
 * 「商品選定」「設置場所・安全確認」を一部回復させる。
 */
export function evaluate(s: GameState): Evaluation | null {
  const final = s.sato.proposal;
  const initial = s.sato.initialProposal ?? final;
  if (!final || !initial) return null;
  const S = SCORE_ITEMS;
  const checks = s.sato.checks;
  const initChecks = s.sato.initialChecks.length ? s.sato.initialChecks : checks;
  const fitFinal = judgeFit(final);
  const fitInit = judgeFit(initial);
  const notes: string[] = [];

  const hope: ScoreItem[] = [
    item('本人の希望を聞いた', initChecks.includes('hope'), S.hope.checkedHope, '「夜も自分でトイレに行きたい」という希望をつかんだ。', '本人の希望を聞かずに提案した。'),
    item('トイレまでの動線を確認', initChecks.includes('route'), S.hope.checkedRoute, '希望につながるトイレまでの動線を確認した。', '希望の「トイレ」までの道のりを確認していない。'),
    item('希望に沿った解決', fitFinal.solvesStandup, S.hope.solvesGoal, '立ち上がりが楽になり、トイレへ向かえるようになった。', '立ち上がりの困難が残り、希望はまだ叶っていない。'),
  ];
  const body: ScoreItem[] = [
    item('立ち上がり動作の確認', initChecks.includes('standup'), S.body.checkedStandup, '実際の動作を見て、膝の痛みと座る位置を把握した。', '動作を見ていない。'),
    item('ベッドの高さの確認', initChecks.includes('bed'), S.body.checkedBed, 'ベッドが低く、膝への負担が大きいことを把握した。', 'ベッドの高さを確認していない。'),
  ];

  const initCats = proposalCategories(initial, initChecks, fitInit);
  let propCats = initCats;
  if (s.sato.reproposed) {
    const finCats = proposalCategories(final, checks, fitFinal);
    propCats = initCats.map((ic, i) => {
      const fc = finCats[i];
      const recovered = Math.round(ic.got + Math.max(0, fc.got - ic.got) * REPROPOSAL_RECOVERY);
      const items = recovered > ic.got
        ? [...ic.items, { label: '再提案による改善', got: recovered - ic.got, max: 0, note: 'モニタリングの結果を受けて、提案を見直した。' }]
        : ic.items;
      return { ...ic, got: recovered, items };
    });
    if (propCats.some((c, i) => c.got > initCats[i].got)) notes.push('再提案により、一部の評価が回復しました（初回の判断も評価に残ります）。');
    else notes.push('再提案を行いましたが、商品選定・設置の評価は変わりませんでした。');
  }

  const f = getFlags(s);
  const follow: ScoreItem[] = [
    item('娘さんへの説明', final.explainFamily, S.follow.family, '娘さんにも使い方と注意点を伝えた。', 'ご家族への説明が不足していた。'),
    item('設置後のケアマネ報告', f.reportAfterInstall, S.follow.reportAfterInstall, '設置内容をケアマネに報告した。', '設置後、担当ケアマネに報告していない。'),
    item('モニタリング後の報告', f.reportAfterMonitoring, S.follow.reportAfterMonitoring, 'モニタリング結果をケアマネに伝えた。', 'モニタリング結果を報告していない。'),
    item('田中様への期日内対応', f.tanakaOnTime, S.follow.tanakaOnTime, '既存利用者の田中様にも期日内に対応した。', '田中様のモニタリングが期日に間に合わなかった。'),
  ];

  const categories: ScoreCategory[] = [
    { key: 'hope', label: '本人の希望の理解', got: sum(hope), max: SCORE_MAX.hope, items: hope },
    { key: 'body', label: '身体状況の確認', got: sum(body), max: SCORE_MAX.body, items: body },
    ...propCats,
    { key: 'follow', label: '報告・フォロー', got: sum(follow), max: SCORE_MAX.follow, items: follow },
  ];
  let total = categories.reduce((a, c) => a + c.got, 0);
  let capped = false;
  if (fitFinal.major) {
    // 重大な安全上の問題が残っている場合は、他の得点で相殺しない
    if (total > MAJOR_SAFETY_CAP) {
      total = MAJOR_SAFETY_CAP;
      capped = true;
    }
    notes.push(`重大な安全上の問題が残っているため、合計点は${MAJOR_SAFETY_CAP}点までとなります。`);
  } else if (fitInit.major) {
    notes.push('初回提案に重大な安全上の問題がありました。再提案で解消しましたが、設置・安全の評価には反映されています。');
  }
  if (initial.day >= 3) notes.push('設置が最終日になり、生活の変化を見届ける時間が短くなりました。');
  return { categories, total, capped, fit: fitFinal, notes };
}

export function rankOf(total: number): string {
  if (total >= 90) return 'S';
  if (total >= 75) return 'A';
  if (total >= 55) return 'B';
  return 'C';
}

export function tanakaGood(s: GameState): boolean {
  const a = s.tanaka.actions;
  return a.includes('height') && a.includes('brake') && !a.includes('swap');
}

export function suzukiGood(s: GameState): boolean {
  return s.suzuki.product === 'walker' && s.suzuki.options.includes('height') && s.suzuki.options.includes('brake');
}

/** 利用者満足度（佐藤様の生活改善を中心に、田中様・鈴木様の対応も加味） */
export function satisfaction(s: GameState): number {
  const fit = s.sato.proposal ? judgeFit(s.sato.proposal) : null;
  const satoBase = !fit ? 20 : fit.outcome === 'A' ? 95 : fit.outcome === 'B' ? 72 : 40;
  const satoPenalty = (s.sato.reproposed ? 5 : 0) + ((s.sato.initialProposal?.day ?? 0) >= 3 ? 10 : 0);
  const sato = satoBase - satoPenalty;
  let tanaka = 20;
  if (s.tanaka.done) {
    const tq = s.tanaka.actions;
    tanaka = tanakaGood(s) ? 92 : tq.includes('height') || tq.includes('brake') ? 70 : 50;
    if ((s.tanaka.doneDay ?? 9) > 2) tanaka -= 20;
  }
  if (!s.suzuki.referred) return Math.round(sato * 0.75 + tanaka * 0.25);
  let suzuki = 30;
  if (s.suzuki.done) suzuki = suzukiGood(s) ? 94 : s.suzuki.product === 'walker' ? 72 : 40;
  return Math.round(sato * 0.6 + tanaka * 0.2 + suzuki * 0.2);
}
