// 提案の適合判定と採点（すべてのケースで共通）
// 判定条件はケースごとのデータ（data/cases.ts）にあり、ゲーム用の仮実装です。

import type { GameState, Outcome, Placement, Proposal, CaseState } from '../core/state';
import { PRODUCTS, OPTIONS } from '../data/products';
import { resolveCase, casesOfWeek, NOT_FIT_REASON, type CaseId, type ResolvedCase, type FitLevel, type Need } from '../data/cases';

export interface PlacementFit {
  placement: Placement;
  level: FitLevel;
  covers?: string;
  reason: string;
}

export interface Issue {
  key: string;
  text: string;
  fix: string;
}

export interface FitResult {
  items: PlacementFit[];
  covered: string[];
  solvesCore: boolean;
  major: boolean;
  reason: string;
  issues: Issue[];
  outcome: Outcome;
}

export function caseOf(s: GameState, id: CaseId): ResolvedCase {
  return resolveCase(id, s.cases[id]?.layout ?? null);
}

export function spotLabel(c: ResolvedCase, spot: string): string {
  return c.spots.find((x) => x.id === spot)?.label ?? spot;
}

export function placementLabel(c: ResolvedCase, pl: Placement): string {
  return `${PRODUCTS[pl.product].name}${pl.option ? `＋${OPTIONS[pl.option].name}` : ''}（${spotLabel(c, pl.spot)}）`;
}

export function judgePlacement(c: ResolvedCase, pl: Placement, adjustments: string[]): PlacementFit {
  const rule = c.fit[pl.spot]?.[pl.product];
  if (!rule) return { placement: pl, level: 'poor', reason: NOT_FIT_REASON };
  if (rule.unless && !adjustments.includes(rule.unless.adjust)) {
    return { placement: pl, level: rule.unless.level, covers: rule.unless.covers, reason: rule.unless.reason };
  }
  if (rule.needOption && pl.option !== rule.needOption) {
    return { placement: pl, level: 'partial', reason: `${rule.reason.replace(/。$/, '')}……ただし、${OPTIONS[rule.needOption].name}を付けないと十分ではない。` };
  }
  return { placement: pl, level: rule.level, covers: rule.covers, reason: rule.reason };
}

export function judgeFit(c: ResolvedCase, p: Proposal): FitResult {
  const items = p.placements.map((pl) => judgePlacement(c, pl, p.adjustments));
  const major = items.some((i) => i.level === 'major');
  const covered = new Set<string>(items.filter((i) => i.level === 'good' && i.covers).map((i) => i.covers!));
  for (const a of c.adjustments) if (p.adjustments.includes(a.id)) covered.add(a.covers);
  const core = c.needs.find((n) => n.core)!;
  const solves = covered.has(core.id);
  const issues: Issue[] = [];
  if (solves && !major) {
    for (const n of c.needs) if (!n.core && !covered.has(n.id)) issues.push({ key: n.id, text: n.issue, fix: n.fix });
    // 環境の変化：家族に説明していないと、環境を元に戻されてしまう
    const risky = c.adjustments.filter((a) => a.familyRisk && p.adjustments.includes(a.id));
    if (risky.length && !p.explainFamily) {
      issues.push({ key: 'family', text: `ご家族が「${risky[0].label}」の理由を知らず、元に戻してしまっていました。`, fix: 'ご家族にも使い方と注意点を説明する' });
    }
    if (items.some((i) => i.level === 'poor')) issues.push({ key: 'bad', text: '置いた用具の一部が使われず、邪魔になっていたそうです。', fix: '使えない場所の用具を引き上げる' });
  }
  let reason = '';
  if (major) reason = items.filter((i) => i.level === 'major').map((i) => i.reason).join(' ');
  else if (!solves) {
    const tried = items.find((i) => i.covers === undefined && i.level !== 'good');
    reason = `${core.issue}${tried ? `（${tried.reason}）` : `「${core.label}」への対策が提案に入っていない。`}`;
  }
  const outcome: Outcome = major || !solves ? 'C' : issues.length ? 'B' : 'A';
  return { items, covered: [...covered], solvesCore: solves, major, reason, issues, outcome };
}

/** 必要な安全確認の不足（そのケースに該当する確認項目がある場合のみ） */
export function missingChecks(c: ResolvedCase, p: Proposal, checks: string[]): string[] {
  const missing = new Set<string>();
  const bodyCheck = c.checks.find((x) => x.kind === 'body');
  if (bodyCheck && !checks.includes(bodyCheck.id)) missing.add(bodyCheck.id);
  for (const pl of p.placements) {
    for (const tag of PRODUCTS[pl.product].requires) {
      const cands = c.checks.filter((x) => x.tags.includes(tag));
      if (cands.length && !cands.some((x) => checks.includes(x.id))) missing.add(cands[0].id);
    }
  }
  return [...missing];
}

export function removableItems(fit: FitResult): PlacementFit[] {
  return fit.items.filter((i) => i.level === 'major' || i.level === 'poor');
}

export function optionFit(c: ResolvedCase, pl: Placement): { ok: boolean; reason: string } | null {
  if (!pl.option) return null;
  return c.optionFit?.[pl.spot]?.[pl.option] ?? { ok: false, reason: `この場所では${OPTIONS[pl.option].name}は役に立たない。` };
}

// ------------------------------------------------------------ 採点

export interface ScoreItem { label: string; got: number; max: number; note: string }
export interface ScoreCategory { key: string; label: string; got: number; max: number; items: ScoreItem[] }
export interface Evaluation { caseId: CaseId; categories: ScoreCategory[]; total: number; capped: boolean; fit: FitResult; notes: string[] }

export const MAJOR_SAFETY_CAP = 30;
const REPROPOSAL_RECOVERY = 0.6;

const sum = (items: ScoreItem[]) => items.reduce((a, b) => a + b.got, 0);
const split = (total: number, n: number, i: number) => (n ? Math.floor(total / n) + (i < total % n ? 1 : 0) : 0);

function checkItems(c: ResolvedCase, kinds: string[], total: number, checks: string[], label: (x: string) => string): ScoreItem[] {
  const list = c.checks.filter((x) => kinds.includes(x.kind));
  return list.map((x, i) => {
    const pts = split(total, list.length, i);
    const ok = checks.includes(x.id);
    return { label: label(x.label), got: ok ? pts : 0, max: pts, note: ok ? x.memo : `「${x.label}」を確認していない。` };
  });
}

function proposalCategories(c: ResolvedCase, p: Proposal, checks: string[], fit: FitResult): ScoreCategory[] {
  const core = c.needs.find((n) => n.core)!;
  const adjustNeeds = new Set(c.adjustments.map((a) => a.covers));
  const productNeeds = c.needs.filter((n) => !n.core && !adjustNeeds.has(n.id));
  const hasOption = !!c.optionFit;
  const otherTotal = hasOption ? 8 : 10;
  const coreItem = fit.items.find((i) => i.covers === core.id && i.level === 'good');
  const prod: ScoreItem[] = [
    coreItem
      ? { label: `${core.label}への用具`, got: 10, max: 10, note: `${PRODUCTS[coreItem.placement.product].name}：${coreItem.reason}` }
      : { label: `${core.label}への用具`, got: 0, max: 10, note: fit.reason || `「${core.label}」に合う用具が提案に入っていない。` },
    ...productNeeds.map((n, i): ScoreItem => {
      const pts = split(otherTotal, productNeeds.length, i);
      const ok = fit.covered.includes(n.id);
      return { label: `${n.label}への対策`, got: ok ? pts : 0, max: pts, note: ok ? '対策できている。' : `${n.issue}（→ ${n.fix}）` };
    }),
  ];
  if (!productNeeds.length) prod[0] = { ...prod[0], got: prod[0].got ? 10 + otherTotal : 0, max: 10 + otherTotal };
  if (hasOption) {
    const fits = p.placements.map((pl) => optionFit(c, pl)).filter((x): x is { ok: boolean; reason: string } => !!x);
    const needed = fit.items.filter((i) => c.fit[i.placement.spot]?.[i.placement.product]?.needOption);
    const bad = fits.filter((f) => !f.ok);
    const ok = (fits.length > 0 || needed.length > 0) && bad.length === 0 && needed.every((i) => i.level === 'good');
    prod.push({ label: '付属手すりの選択', got: ok ? 2 : 0, max: 2, note: ok ? (fits.map((f) => f.reason).join(' ') || '付属手すりを正しく選べた。') : bad.length ? bad.map((b) => b.reason).join(' ') : '場所に合った付属手すりを付けると、より使いやすくなる。' });
  }

  const safety: ScoreItem[] = [];
  if (fit.major) {
    safety.push({ label: '重大な安全上の問題', got: 0, max: 25, note: `【重大】${fit.reason} この項目は0点となり、合計点にも上限がかかります。` });
  } else {
    const envAdj = c.adjustments;
    const noPoorPts = envAdj.length ? 4 : 12;
    safety.push({ label: `${core.label}の用具の置き場所`, got: coreItem ? 9 : 0, max: 9, note: coreItem ? coreItem.reason : fit.reason || '主な課題に合う場所に置けていない。' });
    const bad = fit.items.filter((i) => i.level === 'poor');
    safety.push({ label: '合わない場所への設置がない', got: bad.length ? 0 : noPoorPts, max: noPoorPts, note: bad.length ? bad.map((b) => `${placementLabel(c, b.placement)}：${b.reason}`).join(' ') : 'すべての用具が、使える場所に置かれている。' });
    envAdj.forEach((a, i) => {
      const pts = split(8, envAdj.length, i);
      const ok = p.adjustments.includes(a.id);
      safety.push({ label: a.label, got: ok ? pts : 0, max: pts, note: ok ? a.desc : checks.includes(a.unlockedBy) ? '確認はしたが、対応していない。' : '確認していないため、気づけなかった。' });
    });
    const env = c.checks.filter((x) => x.kind === 'env');
    const envOk = env.every((x) => checks.includes(x.id));
    safety.push({ label: '住環境の安全確認', got: envOk ? 4 : 0, max: 4, note: envOk ? '設置前に、住環境の安全を確認した。' : `${env.filter((x) => !checks.includes(x.id)).map((x) => x.label).join('・')}の確認が不足していた。` });
  }
  return [
    { key: 'product', label: '商品選定', got: sum(prod), max: 20, items: prod },
    { key: 'safety', label: '設置場所・安全確認', got: sum(safety), max: 25, items: safety },
  ];
}

export function evaluateCase(s: GameState, id: CaseId): Evaluation | null {
  const st = s.cases[id];
  if (!st?.proposal) return null;
  const c = caseOf(s, id);
  const final = st.proposal;
  const initial = st.initialProposal ?? final;
  const checks = st.checks;
  const initChecks = st.initialChecks.length ? st.initialChecks : checks;
  const fitFinal = judgeFit(c, final);
  const fitInit = judgeFit(c, initial);
  const notes: string[] = [];

  const hope = [
    ...checkItems(c, ['hope'], 12, initChecks, (l) => `${l}を聞いた`),
    ...checkItems(c, ['route'], 4, initChecks, (l) => `${l}を確認`),
    { label: '希望に沿った解決', got: fitFinal.solvesCore ? 4 : 0, max: 4, note: fitFinal.solvesCore ? `「${c.goal}」に近づいた。` : 'いちばんの課題が残り、希望はまだ叶っていない。' },
  ];
  if (!c.checks.some((x) => x.kind === 'route')) hope[0] = { ...hope[0], max: hope[0].max + 4, got: hope[0].got ? hope[0].got + 4 : 0 };
  const body = checkItems(c, ['body'], 20, initChecks, (l) => `${l}の確認`);

  const initCats = proposalCategories(c, initial, initChecks, fitInit);
  let propCats = initCats;
  if (st.reproposed) {
    const finCats = proposalCategories(c, final, checks, fitFinal);
    propCats = initCats.map((ic, i) => {
      const recovered = Math.round(ic.got + Math.max(0, finCats[i].got - ic.got) * REPROPOSAL_RECOVERY);
      return recovered > ic.got ? { ...ic, got: recovered, items: [...ic.items, { label: '再提案による改善', got: recovered - ic.got, max: 0, note: 'モニタリングの結果を受けて、提案を見直した。' }] } : ic;
    });
    notes.push(propCats.some((cat, i) => cat.got > initCats[i].got) ? '再提案により、一部の評価が回復しました（初回の判断も評価に残ります）。' : '再提案を行いましたが、商品選定・設置の評価は変わりませんでした。');
  }

  const cm = st.referredBy;
  const hasRisk = c.adjustments.some((a) => a.familyRisk);
  const follow: ScoreItem[] = [
    { label: 'ご家族への説明', got: final.explainFamily || !hasRisk ? 4 : 0, max: 4, note: final.explainFamily ? 'ご家族にも使い方と注意点を伝えた。' : hasRisk ? 'ご家族への説明が不足していた。' : '説明が必要な環境調整はなかった。' },
    { label: '設置後のケアマネ報告', got: cm && s.reported.includes(`${cm}:${id}-install`) ? 4 : 0, max: 4, note: cm && s.reported.includes(`${cm}:${id}-install`) ? '設置内容を担当ケアマネに報告した。' : '設置後、担当ケアマネに報告していない。' },
    { label: 'モニタリング後の報告', got: cm && s.reported.includes(`${cm}:${id}-monitor`) ? 3 : 0, max: 3, note: cm && s.reported.includes(`${cm}:${id}-monitor`) ? 'モニタリング結果を伝えた。' : 'モニタリング結果を報告していない。' },
    existingClientItem(s),
  ];

  const categories: ScoreCategory[] = [
    { key: 'hope', label: '本人の希望の理解', got: sum(hope), max: 20, items: hope },
    { key: 'body', label: '身体状況の確認', got: sum(body), max: 20, items: body },
    ...propCats,
    { key: 'follow', label: '報告・フォロー', got: sum(follow), max: 15, items: follow },
  ];
  let total = categories.reduce((a, x) => a + x.got, 0);
  let capped = false;
  if (fitFinal.major) {
    if (total > MAJOR_SAFETY_CAP) { total = MAJOR_SAFETY_CAP; capped = true; }
    notes.push(`重大な安全上の問題が残っているため、合計点は${MAJOR_SAFETY_CAP}点までとなります。`);
  } else if (fitInit.major) {
    notes.push('初回提案に重大な安全上の問題がありました。再提案で解消しましたが、設置・安全の評価には反映されています。');
  }
  if (initial.day >= 5) notes.push('設置が最終日になり、生活の変化を見届ける時間が短くなりました。');
  return { caseId: id, categories, total, capped, fit: fitFinal, notes };
}

function existingClientItem(s: GameState): ScoreItem {
  if (s.week === 1) {
    const ok = s.tanaka.done && (s.tanaka.doneDay ?? 99) <= 3;
    return { label: '田中様への期日内対応', got: ok ? 4 : 0, max: 4, note: ok ? '既存利用者の田中様にも期日内に対応した。' : '田中様のモニタリングが期日（水曜）に間に合わなかった。' };
  }
  const ids = Object.entries(s.urgents).filter(([k]) => k.startsWith('w2:'));
  const later = ids.filter(([, v]) => v === 'later').length;
  return { label: '急ぎの依頼への対応', got: later ? 0 : 4, max: 4, note: later ? '急ぎの依頼を翌日に回したものがあった。' : '急ぎの依頼に、その日のうちに対応できた。' };
}

/** その週の提案評価（担当したケースの平均。依頼を受けたのに提案しなかったケースは0点） */
export function weekEvaluation(s: GameState): { evals: Evaluation[]; missing: CaseId[]; total: number } {
  const ids = casesOfWeek(s.week).filter((id) => s.cases[id]?.referred);
  const evals = ids.map((id) => evaluateCase(s, id)).filter((e): e is Evaluation => !!e);
  const missing = ids.filter((id) => !s.cases[id]?.proposal);
  const n = Math.max(1, ids.length);
  const total = Math.round(evals.reduce((a, e) => a + e.total, 0) / n);
  return { evals, missing, total };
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

function caseSatisfaction(s: GameState, id: CaseId): number {
  const st = s.cases[id] as CaseState | undefined;
  if (!st?.proposal) return 25;
  const fit = judgeFit(caseOf(s, id), st.proposal);
  const base = fit.outcome === 'A' ? 95 : fit.outcome === 'B' ? 72 : 40;
  return base - (st.reproposed ? 5 : 0) - ((st.initialProposal?.day ?? 0) >= 5 ? 10 : 0);
}

/** 利用者満足度（その週に担当した利用者さんの平均） */
export function satisfaction(s: GameState): number {
  const vals: number[] = casesOfWeek(s.week).filter((id) => s.cases[id]?.referred).map((id) => caseSatisfaction(s, id));
  if (s.week === 1) {
    let tanaka = 20;
    if (s.tanaka.done) {
      const tq = s.tanaka.actions;
      tanaka = tanakaGood(s) ? 92 : tq.includes('height') || tq.includes('brake') ? 70 : 50;
      if ((s.tanaka.doneDay ?? 9) > 3) tanaka -= 20;
    }
    vals.push(tanaka);
    if (s.suzuki.referred) vals.push(!s.suzuki.done ? 30 : suzukiGood(s) ? 94 : s.suzuki.product === 'walker' ? 72 : 40);
  }
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
}

export type { Need };
