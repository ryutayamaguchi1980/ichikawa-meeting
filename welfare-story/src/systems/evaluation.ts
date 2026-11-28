// 提案の適合判定と採点
// 判定の数値・文言は data/rules.ts（仮実装）を参照する。

import type { GameState, Outcome, Proposal } from '../core/state';
import type { SatoCheckId } from '../data/clients';
import { PRODUCTS } from '../data/products';
import {
  FIT_TABLE,
  NO_PRODUCT_REASON,
  SECONDARY_ISSUES,
  SCORE_ITEMS,
  SCORE_MAX,
  MAJOR_SAFETY_CAP,
  REPROPOSAL_RECOVERY,
  SUITABLE_PRODUCTS,
  type FitLevel,
} from '../data/rules';

export interface Issue {
  key: keyof typeof SECONDARY_ISSUES;
  text: string;
  fix: string;
}

export interface FitResult {
  level: FitLevel;
  solvesStandup: boolean;
  reason: string;
  major: boolean;
  issues: Issue[];
  outcome: Outcome;
}

export function judgeFit(p: Proposal): FitResult {
  let level: FitLevel = 'poor';
  let solves = false;
  let reason = NO_PRODUCT_REASON;
  if (p.product && p.position) {
    const rule = FIT_TABLE[p.product][p.position];
    level = rule.level;
    solves = rule.solvesStandup;
    reason = rule.reason;
    if (rule.unless && !p.adjustments.includes(rule.unless.adjustMissing)) {
      level = rule.unless.level;
      solves = rule.unless.solvesStandup;
      reason = rule.unless.reason;
    }
  }
  const major = level === 'major';
  const issues: Issue[] = [];
  if (solves && !major) {
    const rugRemoved = p.adjustments.includes('removeRug');
    if (!rugRemoved) issues.push({ key: 'rug', ...SECONDARY_ISSUES.rug });
    if (!p.adjustments.includes('moveCase')) issues.push({ key: 'clothesCase', ...SECONDARY_ISSUES.clothesCase });
    // 環境の変化：適切に設置しても、家族が環境を戻してしまうケース
    if (rugRemoved && !p.explainFamily) issues.push({ key: 'familyChange', ...SECONDARY_ISSUES.familyChange });
  }
  const outcome: Outcome = major || !solves ? 'C' : issues.length ? 'B' : 'A';
  return { level, solvesStandup: solves, reason, major, issues, outcome };
}

/** 納品前の安全確認チェック。不足していれば理由を返す */
export function missingSafetyChecks(p: Proposal, checks: SatoCheckId[]): SatoCheckId[] {
  const req: SatoCheckId[] = p.product ? PRODUCTS[p.product].requiredChecks : ['standup'];
  return req.filter((c) => !checks.includes(c));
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

/** 提案そのもの（商品選定・設置）の2カテゴリを計算 */
function proposalCategories(p: Proposal, checks: SatoCheckId[], fit: FitResult): ScoreCategory[] {
  const S = SCORE_ITEMS;
  const prodItems: ScoreItem[] = [];
  if (p.product && SUITABLE_PRODUCTS.includes(p.product)) {
    prodItems.push({ label: '商品の適合', got: S.product.suitable, max: SCORE_MAX.product, note: `${PRODUCTS[p.product].name}：立ち上がりの支えとして適した手すり。` });
  } else if (p.product === 'walker') {
    prodItems.push({ label: '商品の適合', got: S.product.walker, max: SCORE_MAX.product, note: '歩行車は歩行の補助用。今回の主訴（立ち上がり）には合っていない。' });
  } else {
    prodItems.push({ label: '商品の適合', got: S.product.none, max: SCORE_MAX.product, note: '商品を使わず環境調整のみ。主訴への対策が不足。' });
  }

  const safety: ScoreItem[] = [];
  if (fit.major) {
    safety.push({ label: '重大な安全上の問題', got: 0, max: SCORE_MAX.safety, note: `【重大】${fit.reason} この項目は0点となり、合計点にも上限がかかります。` });
  } else {
    const posPts = fit.level === 'good' ? S.safety.positionGood : fit.level === 'partial' ? S.safety.positionPartial : S.safety.positionPoor;
    safety.push({ label: '設置場所', got: posPts, max: S.safety.positionGood, note: fit.reason });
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
    item('立ち上がり動作の確認', initChecks.includes('standup'), S.body.checkedStandup, '実際の動作を見て、膝の痛みと立つ向きを把握した。', '動作を見ていない。'),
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
    item('設置後のケアマネ報告', f.reportAfterInstall, S.follow.reportAfterInstall, '設置内容をケアマネに報告した。', '設置後、ケアマネに報告していない。'),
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

/** 利用者満足度（佐藤様の生活改善を中心に、田中様の対応も加味） */
export function satisfaction(s: GameState): number {
  const fit = s.sato.proposal ? judgeFit(s.sato.proposal) : null;
  const satoBase = !fit ? 20 : fit.outcome === 'A' ? 95 : fit.outcome === 'B' ? 72 : 40;
  const satoPenalty = (s.sato.reproposed ? 5 : 0) + ((s.sato.initialProposal?.day ?? 0) >= 3 ? 10 : 0);
  const tq = s.tanaka.actions;
  const good = tq.includes('height') && tq.includes('brake') && !tq.includes('swap');
  let tanaka = 20;
  if (s.tanaka.done) {
    tanaka = good ? 92 : tq.includes('height') || tq.includes('brake') ? 70 : 50;
    if ((s.tanaka.doneDay ?? 9) > 2) tanaka -= 20;
  }
  return Math.round((satoBase - satoPenalty) * 0.75 + tanaka * 0.25);
}
