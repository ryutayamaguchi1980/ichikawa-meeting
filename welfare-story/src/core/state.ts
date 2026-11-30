// ゲーム状態とセーブ/ロード（localStorage）

import { DAY_START } from './time';
import type { LocationId } from '../data/locations';
import type { CmId, SalesActionId } from '../data/offices';
import { CMS } from '../data/offices';
import type { TanakaCheckId, TanakaActionId, SuzukiCheckId, SuzukiOptionId } from '../data/clients';
import type { ProductId, OptionId } from '../data/products';
import type { CaseId } from '../data/cases';
import type { ShopItemId } from '../data/shop';
import { START_MONEY } from '../data/shop';
import { STAFF, type StaffId } from '../data/staff';

export type ScreenId = 'title' | 'store' | 'office' | 'home' | 'placement' | 'result';

export interface Placement {
  product: ProductId;
  spot: string;
  option?: OptionId;
}

export interface Proposal {
  placements: Placement[];
  adjustments: string[];
  explainFamily: boolean;
  day: number;
}

export type Outcome = 'A' | 'B' | 'C';

export interface Rental {
  client: string;
  product: ProductId;
  option?: OptionId;
  label: string;
}

export interface CaseState {
  referred: boolean;
  referredBy: CmId | null;
  viaSenior: boolean;
  referredDay: number;
  /** 間取りのバリエーション */
  layout: number | null;
  checks: string[];
  firstAssessDay: number | null;
  proposal: Proposal | null;
  initialProposal: Proposal | null;
  initialChecks: string[];
  monitored: boolean;
  initialOutcome: Outcome | null;
  reproposed: boolean;
}

export interface TanakaState {
  checks: TanakaCheckId[];
  done: boolean;
  doneDay: number | null;
  actions: TanakaActionId[];
  neglected: boolean;
}

export interface SuzukiState {
  referred: boolean;
  referredBy: CmId | null;
  referredDay: number;
  checks: SuzukiCheckId[];
  done: boolean;
  doneDay: number | null;
  product: ProductId | null;
  options: SuzukiOptionId[];
}

export interface DaySnapshot {
  cmTrust: number;
  staffTrust: number;
  money: number;
  dandori: number;
}

export interface DailyReport {
  day: number;
  visits: string[];
  cmDelta: number;
  staffDelta: number;
  overtime: number;
  income: number;
  dandoriDelta: number;
  notes: string[];
}

export interface WeekResult {
  week: number;
  total: number;
  satisfaction: number;
  cmTrust: number;
  staffTrust: number;
  dandori: number;
  overtime: number;
  income: number;
  hints: boolean;
}

export interface GameState {
  version: 5;
  playerName: string;
  /** ヒントあり／なし */
  hints: boolean;
  week: number;
  day: number;
  time: number;
  location: LocationId;
  screen: ScreenId;
  /** いま見ている（または設置中の）ケース */
  activeCase: CaseId | null;
  trust: Record<CmId, number>;
  /** ケアマネの顔なじみ度：営業した日の記録（`${week}-${day}`） */
  familiar: Record<CmId, string[]>;
  salesLog: Record<string, number>;
  reported: string[];
  lunchTaken: boolean;
  adminDone: boolean;
  overtime: number;
  cases: Partial<Record<CaseId, CaseState>>;
  tanaka: TanakaState;
  suzuki: SuzukiState;
  money: number;
  rentals: Rental[];
  income: { day: number; week: number; amount: number }[];
  owned: ShopItemId[];
  plans: Record<string, LocationId[]>;
  planStep: Record<string, number>;
  visits: Record<string, number>;
  dandori: number;
  staffTrust: Record<StaffId, number>;
  staffLog: Record<string, number>;
  staffReported: string[];
  helpedDays: string[];
  rushDays: string[];
  overtimeLog: { day: number; week: number; minutes: number }[];
  urgents: Partial<Record<string, 'now' | 'later' | 'help'>>;
  urgentHelp: { day: string; staff: StaffId }[];
  accompanyDays: string[];
  maintenancePaid: number;
  spent: number;
  dayStart: DaySnapshot;
  reports: DailyReport[];
  journal: { day: number; week: number; time: number; text: string }[];
  seenIntro: string[];
  /** 乱数の種（依頼の確率に使う。同じ種なら同じ結果） */
  seed: number;
  weekResults: WeekResult[];
  finished: boolean;
}

export const SAVE_KEY = 'fukushi-yougu-monogatari.v05';

const avg = (o: Record<string, number>) => {
  const v = Object.values(o);
  return Math.round(v.reduce((a, b) => a + b, 0) / v.length);
};

export function avgTrust(o: Record<string, number>): number {
  return avg(o);
}

export function newCaseState(layout: number | null): CaseState {
  return {
    referred: false, referredBy: null, viaSenior: false, referredDay: 0, layout,
    checks: [], firstAssessDay: null, proposal: null, initialProposal: null, initialChecks: [],
    monitored: false, initialOutcome: null, reproposed: false,
  };
}

export function newGame(seed = Date.now() % 100000): GameState {
  const trust = {} as Record<CmId, number>;
  const familiar = {} as Record<CmId, string[]>;
  for (const cm of Object.values(CMS)) {
    trust[cm.id] = cm.initialTrust;
    familiar[cm.id] = [];
  }
  const staffTrust = {} as Record<StaffId, number>;
  for (const st of Object.values(STAFF)) staffTrust[st.id] = st.initialTrust;
  const s: GameState = {
    version: 5,
    playerName: '',
    hints: true,
    week: 1,
    day: 1,
    time: DAY_START,
    location: 'store',
    screen: 'store',
    activeCase: null,
    trust,
    familiar,
    salesLog: {},
    reported: [],
    lunchTaken: false,
    adminDone: false,
    overtime: 0,
    cases: {},
    tanaka: { checks: [], done: false, doneDay: null, actions: [], neglected: false },
    suzuki: { referred: false, referredBy: null, referredDay: 0, checks: [], done: false, doneDay: null, product: null, options: [] },
    money: START_MONEY,
    rentals: [{ client: 'tanaka', product: 'walker', label: '田中様（スマイルウォーカー）' }],
    income: [],
    owned: [],
    plans: {},
    planStep: {},
    visits: {},
    dandori: 60,
    staffTrust,
    staffLog: {},
    staffReported: [],
    helpedDays: [],
    rushDays: [],
    overtimeLog: [],
    urgents: {},
    urgentHelp: [],
    accompanyDays: [],
    maintenancePaid: 0,
    spent: 0,
    dayStart: { cmTrust: 0, staffTrust: 0, money: 0, dandori: 0 },
    reports: [],
    journal: [],
    seenIntro: [],
    seed,
    weekResults: [],
    finished: false,
  };
  s.dayStart = snapshot(s);
  return s;
}

export function snapshot(s: GameState): DaySnapshot {
  return { cmTrust: avg(s.trust), staffTrust: avg(s.staffTrust), money: s.money, dandori: s.dandori };
}

/** 週と曜日を合わせたキー（予定・訪問回数などの記録に使う） */
export function dayKey(s: Pick<GameState, 'week' | 'day'>): string {
  return `${s.week}-${s.day}`;
}

export function saveGame(s: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // プライベートモード等で保存できない場合は黙って続行
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    if (s.version !== 5 || typeof s.day !== 'number') return null;
    const base = newGame(s.seed);
    return {
      ...base,
      ...s,
      trust: { ...base.trust, ...s.trust },
      familiar: { ...base.familiar, ...s.familiar },
      staffTrust: { ...base.staffTrust, ...s.staffTrust },
      tanaka: { ...base.tanaka, ...s.tanaka },
      suzuki: { ...base.suzuki, ...s.suzuki },
    };
  } catch {
    return null;
  }
}

export function hasSave(): boolean {
  const s = loadGame();
  return !!s && !s.finished;
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* noop */
  }
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function salesKey(s: Pick<GameState, 'week' | 'day'>, cm: CmId, action: SalesActionId): string {
  return `${s.week}-${s.day}:${cm}:${action}`;
}

export function fmtYen(n: number): string {
  return `${n.toLocaleString('ja-JP')}円`;
}

/** 種つき乱数（0〜1）。同じ状態からは同じ値が出る */
export function rand(s: GameState): number {
  s.seed = (s.seed * 1103515245 + 12345) % 2147483648;
  return s.seed / 2147483648;
}
