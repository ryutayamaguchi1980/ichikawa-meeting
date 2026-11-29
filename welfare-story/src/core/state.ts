// ゲーム状態とセーブ/ロード（localStorage）

import { DAY_START } from './time';
import type { LocationId } from '../data/locations';
import type { CmId, SalesActionId } from '../data/offices';
import { CMS } from '../data/offices';
import type { SatoCheckId, TanakaCheckId, TanakaActionId, SuzukiCheckId, SuzukiOptionId } from '../data/clients';
import type { ProductId, OptionId } from '../data/products';
import type { UrgentId } from '../data/urgent';
import type { PositionId, AdjustId } from '../data/floorplan';
import type { ShopItemId } from '../data/shop';
import { START_MONEY } from '../data/shop';
import { STAFF, type StaffId } from '../data/staff';

export type ScreenId = 'title' | 'store' | 'office' | 'home' | 'placement' | 'result';

export interface Placement {
  product: ProductId;
  position: PositionId;
  /** ナイスポジションバーの付属手すり */
  option?: OptionId;
}

export interface Proposal {
  placements: Placement[];
  adjustments: AdjustId[];
  explainFamily: boolean;
  day: number;
}

export type Outcome = 'A' | 'B' | 'C';
export type ClientId = 'sato' | 'tanaka' | 'suzuki';

export interface Rental {
  client: ClientId;
  product: ProductId;
  option?: OptionId;
  label: string;
}

export interface SatoState {
  referred: boolean;
  referredBy: CmId | null;
  viaSenior: boolean;
  referredDay: number;
  checks: SatoCheckId[];
  firstAssessDay: number | null;
  proposal: Proposal | null;
  initialProposal: Proposal | null;
  /** 初回提案時点での確認項目 */
  initialChecks: SatoCheckId[];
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

export interface GameState {
  version: 4;
  /** 主人公の名前 */
  playerName: string;
  day: number;
  time: number;
  location: LocationId;
  screen: ScreenId;
  trust: Record<CmId, number>;
  /** `${day}:${cm}:${action}` → 回数 */
  salesLog: Record<string, number>;
  /** 報告済みの話題（`${cm}:${topic}`） */
  reported: string[];
  lunchTaken: boolean;
  adminDone: boolean;
  overtime: number;
  sato: SatoState;
  tanaka: TanakaState;
  suzuki: SuzukiState;
  money: number;
  rentals: Rental[];
  /** 日ごとのレンタル収入 */
  income: { day: number; amount: number }[];
  owned: ShopItemId[];
  /** 日ごとの予定（訪問先の順番） */
  plans: Record<number, LocationId[]>;
  /** 日ごとの予定の進み具合（何件目まで済んだか） */
  planStep: Record<number, number>;
  /** `${day}:${location}` → 訪問回数 */
  visits: Record<string, number>;
  /** 段取り評価（0〜100） */
  dandori: number;
  /** 店舗スタッフとの信頼度（社内） */
  staffTrust: Record<StaffId, number>;
  /** `${day}:${staff}:${action}` → 回数 */
  staffLog: Record<string, number>;
  /** 社内に報告済みの話題（`${staff}:${topic}`） */
  staffReported: string[];
  /** 事務処理を手伝ってもらった日 */
  helpedDays: number[];
  /** 利用者対応を優先して残業を選んだ日 */
  rushDays: number[];
  /** 日ごとの残業（分） */
  overtimeLog: { day: number; minutes: number }[];
  /** 突発の依頼への対応（すぐ対応／翌日／同僚に依頼） */
  urgents: Partial<Record<UrgentId, 'now' | 'later' | 'help'>>;
  /** 突発の対応を同僚に頼んだ記録 */
  urgentHelp: { day: number; staff: StaffId }[];
  /** 西野さんに同行してもらった日 */
  accompanyDays: number[];
  /** 引き上げで払った消毒・点検費の合計 */
  maintenancePaid: number;
  /** 部品代・同行費など、使ったお金の合計 */
  spent: number;
  /** その日の開始時点の数値（日報用） */
  dayStart: DaySnapshot;
  reports: DailyReport[];
  /** 業務日誌（表示用） */
  journal: { day: number; time: number; text: string }[];
  seenIntro: number[];
  finished: boolean;
}

export const SAVE_KEY = 'fukushi-yougu-monogatari.v04';

export function newGame(): GameState {
  const trust = {} as Record<CmId, number>;
  for (const cm of Object.values(CMS)) trust[cm.id] = cm.initialTrust;
  const staffTrust = {} as Record<StaffId, number>;
  for (const st of Object.values(STAFF)) staffTrust[st.id] = st.initialTrust;
  const s: GameState = {
    version: 4,
    playerName: '',
    day: 1,
    time: DAY_START,
    location: 'store',
    screen: 'store',
    trust,
    salesLog: {},
    reported: [],
    lunchTaken: false,
    adminDone: false,
    overtime: 0,
    sato: {
      referred: false,
      referredBy: null,
      viaSenior: false,
      referredDay: 0,
      checks: [],
      firstAssessDay: null,
      proposal: null,
      initialProposal: null,
      initialChecks: [],
      monitored: false,
      initialOutcome: null,
      reproposed: false,
    },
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
    finished: false,
  };
  s.dayStart = snapshot(s);
  return s;
}

const avg = (o: Record<string, number>) => {
  const v = Object.values(o);
  return Math.round(v.reduce((a, b) => a + b, 0) / v.length);
};

export function snapshot(s: GameState): DaySnapshot {
  return { cmTrust: avg(s.trust), staffTrust: avg(s.staffTrust), money: s.money, dandori: s.dandori };
}

export function avgTrust(o: Record<string, number>): number {
  return avg(o);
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
    if (s.version !== 4 || typeof s.day !== 'number') return null;
    // 将来の項目追加に備えて、新規データで欠けている項目を補う
    const base = newGame();
    return {
      ...base,
      ...s,
      trust: { ...base.trust, ...s.trust },
      staffTrust: { ...base.staffTrust, ...s.staffTrust },
      sato: { ...base.sato, ...s.sato },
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

export function salesKey(day: number, cm: CmId, action: SalesActionId): string {
  return `${day}:${cm}:${action}`;
}

export function fmtYen(n: number): string {
  return `${n.toLocaleString('ja-JP')}円`;
}
