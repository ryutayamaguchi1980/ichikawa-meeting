// ゲーム状態とセーブ/ロード（localStorage）

import { DAY_START } from './time';
import type { LocationId } from '../data/locations';
import type { CmId, SalesActionId } from '../data/offices';
import { CMS } from '../data/offices';
import type { SatoCheckId, TanakaCheckId, TanakaActionId, SuzukiCheckId, SuzukiOptionId } from '../data/clients';
import type { ProductId } from '../data/products';
import type { PositionId, AdjustId } from '../data/floorplan';
import type { ShopItemId } from '../data/shop';
import { START_MONEY } from '../data/shop';

export type ScreenId = 'title' | 'store' | 'office' | 'home' | 'placement' | 'result';

export interface Placement {
  product: ProductId;
  position: PositionId;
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

export interface GameState {
  version: 2;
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
  /** 業務日誌（表示用） */
  journal: { day: number; time: number; text: string }[];
  seenIntro: number[];
  finished: boolean;
}

export const SAVE_KEY = 'fukushi-yougu-monogatari.v02';

export function newGame(): GameState {
  const trust = {} as Record<CmId, number>;
  for (const cm of Object.values(CMS)) trust[cm.id] = cm.initialTrust;
  return {
    version: 2,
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
    journal: [],
    seenIntro: [],
    finished: false,
  };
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
    if (s.version !== 2 || typeof s.day !== 'number') return null;
    // 将来の項目追加に備えて、新規データで欠けている項目を補う
    const base = newGame();
    return {
      ...base,
      ...s,
      trust: { ...base.trust, ...s.trust },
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
