// 評価ルール（仮実装）
// ------------------------------------------------------------
// ここにある判定条件・配点はすべてゲーム用の【仮実装】です。
// 福祉用具専門相談員・理学療法士などの専門監修を受けたうえで、
// このファイルの数値・文言を差し替えてください。ロジック側(systems/evaluation.ts)は
// できるだけこの表を参照するようにしています。
// ------------------------------------------------------------

import type { ProductId } from './products';
import type { PositionId, AdjustId } from './floorplan';

export type FitLevel = 'good' | 'partial' | 'poor' | 'major';

export interface FitRule {
  level: FitLevel;
  /** 主訴（ベッドからの立ち上がり）を解決できるか */
  solvesStandup: boolean;
  reason: string;
  /** 条件付きで判定が変わる場合 */
  unless?: { adjustMissing: AdjustId; level: FitLevel; solvesStandup: boolean; reason: string };
}

export const FIT_TABLE: Record<ProductId, Record<PositionId, FitRule>> = {
  bar: {
    foot: { level: 'good', solvesStandup: true, reason: '梁のある足元側。立ち上がる向きと手すりの位置が合っている。' },
    head: { level: 'major', solvesStandup: false, reason: '枕側の天井は石膏ボードのみ。突っ張りが効かず、外れて転倒する危険がある。' },
    door: { level: 'partial', solvesStandup: false, reason: '出入口の通過は楽になるが、ベッドからの立ち上がりは解決しない。' },
    hall: { level: 'partial', solvesStandup: false, reason: 'トイレ前の支えにはなるが、ベッドからの立ち上がりは解決しない。' },
  },
  tachi: {
    foot: {
      level: 'good',
      solvesStandup: true,
      reason: '平らな床で、立ち上がる向きと手すりの位置が合っている。',
      unless: { adjustMissing: 'removeRug', level: 'major', solvesStandup: false, reason: '敷物の上に据置型手すりを置いている。ベースがずれて転倒する危険がある。' },
    },
    head: { level: 'poor', solvesStandup: false, reason: 'タンスがありベースを置くスペースが足りない。立つ向きとも逆で使いにくい。' },
    door: { level: 'partial', solvesStandup: false, reason: '出入口の通過は楽になるが、ベッドからの立ち上がりは解決しない。' },
    hall: { level: 'partial', solvesStandup: false, reason: 'トイレ前の支えにはなるが、ベッドからの立ち上がりは解決しない。' },
  },
  walker: {
    foot: { level: 'poor', solvesStandup: false, reason: '歩行車は立ち上がりの支えにすると動いてしまう。狭い寝室では方向転換もしにくい。' },
    head: { level: 'poor', solvesStandup: false, reason: '歩行車は立ち上がりの支えにすると動いてしまう。タンス横は特に狭い。' },
    door: { level: 'poor', solvesStandup: false, reason: '室内の短い距離では歩行車の出番が少なく、立ち上がりも解決しない。' },
    hall: { level: 'poor', solvesStandup: false, reason: '廊下に置くと夜間の通行の妨げになり、立ち上がりも解決しない。' },
  },
};

export const NO_PRODUCT_REASON = '環境調整だけでは、膝の痛みによる立ち上がりの困難は解消できない。';

/** 二次的な課題（主訴が解決していても残る問題） */
export const SECONDARY_ISSUES = {
  rug: { text: '足元の敷物に、夜中つまずきかけたそうです。', fix: '敷物を片付ける（ご家族と相談）' },
  clothesCase: { text: '夜、出入口手前の衣装ケースにぶつかりそうになったそうです。', fix: '衣装ケースを移動して通路を広げる' },
  familyChange: {
    text: '掃除のあと、娘さんが「寒そうだから」と敷物を元に戻してしまっていました。',
    fix: '娘さんにも使い方と注意点を説明する',
  },
} as const;

/** 配点（合計100） */
export const SCORE_MAX = {
  hope: 20,
  body: 20,
  product: 20,
  safety: 25,
  follow: 15,
};

export const SCORE_ITEMS = {
  hope: { checkedHope: 12, checkedRoute: 4, solvesGoal: 4 },
  body: { checkedStandup: 12, checkedBed: 8 },
  product: { suitable: 20, walker: 4, none: 2 },
  safety: { positionGood: 13, positionPartial: 6, positionPoor: 2, rugHandled: 4, caseHandled: 4, safetyChecks: 4 },
  follow: { family: 4, reportAfterInstall: 4, reportAfterMonitoring: 3, tanakaOnTime: 4 },
};

/** 重大な安全上の問題があった場合、合計点の上限（他の得点で相殺しない） */
export const MAJOR_SAFETY_CAP = 30;

/** 再提案で回復できる割合（商品選定・設置の2項目） */
export const REPROPOSAL_RECOVERY = 0.6;

export const SUITABLE_PRODUCTS: ProductId[] = ['bar', 'tachi'];
