// ゲーム状態とセーブ/ロード（localStorage）

import { DAY_START } from './time';
import type { LocationId } from '../data/locations';
import type { OfficeId, SalesActionId } from '../data/offices';
import { OFFICES } from '../data/offices';
import type { SatoCheckId, TanakaCheckId, TanakaActionId } from '../data/clients';
import type { ProductId } from '../data/products';
import type { PositionId, AdjustId } from '../data/floorplan';

export type ScreenId = 'title' | 'store' | 'office' | 'home' | 'placement' | 'result';

export interface Proposal {
  product: ProductId | null;
  position: PositionId | null;
  adjustments: AdjustId[];
  explainFamily: boolean;
  day: number;
}

export type Outcome = 'A' | 'B' | 'C';

export interface SatoState {
  referred: boolean;
  referredBy: OfficeId | null;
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

export interface GameState {
  version: 1;
  day: number;
  time: number;
  location: LocationId;
  screen: ScreenId;
  trust: Record<OfficeId, number>;
  /** `${day}:${office}:${action}` → 回数 */
  salesLog: Record<string, number>;
  /** 報告済みの話題（`${office}:${topic}`） */
  reported: string[];
  lunchTaken: boolean;
  adminDone: boolean;
  overtime: number;
  sato: SatoState;
  tanaka: TanakaState;
  /** 業務日誌（表示用） */
  journal: { day: number; time: number; text: string }[];
  seenIntro: number[];
  finished: boolean;
}

export const SAVE_KEY = 'fukushi-yougu-monogatari.v01';

export function newGame(): GameState {
  return {
    version: 1,
    day: 1,
    time: DAY_START,
    location: 'store',
    screen: 'store',
    trust: { sakura: OFFICES.sakura.initialTrust, aozora: OFFICES.aozora.initialTrust },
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
    if (s.version !== 1 || typeof s.day !== 'number') return null;
    // 将来の項目追加に備えて、新規データで欠けている項目を補う
    const base = newGame();
    return { ...base, ...s, sato: { ...base.sato, ...s.sato }, tanaka: { ...base.tanaka, ...s.tanaka } };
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

export function salesKey(day: number, office: OfficeId, action: SalesActionId): string {
  return `${day}:${office}:${action}`;
}
