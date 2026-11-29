// 評価ルール（仮実装）
// ------------------------------------------------------------
// ここにある判定条件・配点はすべてゲーム用の【仮実装】です。
// 企画責任者のプレイテストの指摘（据置型手すりは枕元側が正解）を反映済み。
// 福祉用具専門相談員・理学療法士などの専門監修を受けたうえで、
// このファイルの数値・文言を差し替えてください。
// ------------------------------------------------------------

import type { ProductId } from './products';
import type { PositionId, AdjustId } from './floorplan';

export type FitLevel = 'good' | 'partial' | 'poor' | 'major';
/** 佐藤様の生活上の課題 */
export type NeedId = 'standup' | 'door' | 'toilet';

export interface FitRule {
  level: FitLevel;
  /** この設置で解決できる課題 */
  covers?: NeedId;
  reason: string;
  /** 条件付きで判定が変わる場合（例：敷物を片付けていない） */
  unless?: { adjustMissing: AdjustId; level: FitLevel; covers?: NeedId; reason: string };
}

const NOT_TOILET = 'トイレ用の手すりなので、ここでは使えない。';

export const FIT_TABLE: Record<ProductId, Record<PositionId, FitRule>> = {
  bar: {
    head: { level: 'good', covers: 'standup', reason: '梁のある枕元側。座った位置のすぐ横で握れ、引いて立ち上がれる。' },
    foot: { level: 'major', reason: '足元側の天井は石膏ボードのみ。突っ張りが効かず、外れて転倒する危険がある。' },
    door: { level: 'good', covers: 'door', reason: '扉を開け閉めするときに体を支えられる。' },
    hall: { level: 'partial', reason: '廊下は壁伝いに歩けるため、優先度は低い。' },
    toilet: { level: 'good', covers: 'toilet', reason: '便座からの立ち座りを縦の握りで支えられる。' },
  },
  tachi: {
    head: { level: 'good', covers: 'standup', reason: '枕元側の、座った位置のすぐ横。体を引き寄せて立ち上がれる。' },
    foot: {
      level: 'poor',
      reason: '足元側では、座った位置から手が届かず立ち上がりの支えにならない。据置型は枕元側に置く。',
      unless: { adjustMissing: 'removeRug', level: 'major', reason: '足元側の敷物の上に据置型手すりを置いている。ベースがずれて転倒する危険がある。' },
    },
    door: { level: 'poor', reason: '扉の前にベースを置くと、開け閉めの邪魔になり、つまずきの原因になる。' },
    hall: { level: 'poor', reason: '廊下にベースを置くと通路が狭くなり、夜間につまずく危険がある。' },
    toilet: { level: 'poor', reason: 'トイレが狭く、ベースを置くスペースがない。' },
  },
  walker: {
    head: { level: 'poor', reason: '歩行車は立ち上がりの支えにすると動いてしまう。狭い寝室では方向転換もしにくい。' },
    foot: { level: 'poor', reason: '歩行車は立ち上がりの支えにすると動いてしまう。狭い寝室では方向転換もしにくい。' },
    door: { level: 'poor', reason: '扉の前に歩行車を置くと通行の妨げになる。' },
    hall: { level: 'poor', reason: '屋内の短い距離では歩行車の出番が少なく、夜間の通行の妨げになる。' },
    toilet: { level: 'poor', reason: 'トイレに歩行車は入らない。' },
  },
  frame: {
    head: { level: 'poor', reason: NOT_TOILET },
    foot: { level: 'poor', reason: NOT_TOILET },
    door: { level: 'poor', reason: NOT_TOILET },
    hall: { level: 'poor', reason: NOT_TOILET },
    toilet: { level: 'good', covers: 'toilet', reason: '便器の両側を握れ、便座からの立ち座りが安定する。' },
  },
};

export const NO_PRODUCT_REASON = '環境調整だけでは、膝の痛みによる立ち上がりの困難は解消できない。';

/** 二次的な課題（主訴が解決していても残る問題） */
export const SECONDARY_ISSUES = {
  rug: { text: '足元の敷物に、夜中つまずきかけたそうです。', fix: '敷物を片付ける（ご家族と相談）' },
  clothesCase: { text: '夜、扉の手前の衣装ケースにぶつかりそうになったそうです。', fix: '衣装ケースを移動して通路を広げる' },
  familyChange: {
    text: '掃除のあと、娘さんが「寒そうだから」と敷物を元に戻してしまっていました。',
    fix: '娘さんにも使い方と注意点を説明する',
  },
  door: { text: '重い扉を開けるとき、体がふらついてしまうそうです。', fix: '扉の横に突っ張り型手すりを設置する' },
  toilet: { text: 'トイレで立ち上がるとき、便器のふたにつかまっていたそうです。', fix: 'トイレに手すりを設置する' },
  badPlacement: { text: '置いた手すりの一部が邪魔になり、つまずきそうになったそうです。', fix: '使えない場所の手すりを引き上げる' },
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
  product: { core: 10, door: 4, toilet: 4, option: 2 },
  safety: { corePosition: 9, noBadPlacement: 4, rugHandled: 4, caseHandled: 4, safetyChecks: 4 },
  follow: { family: 4, reportAfterInstall: 4, reportAfterMonitoring: 3, tanakaOnTime: 4 },
};

/** ナイスポジションバーの付属手すりの適合（仮） */
export const OPTION_FIT: Record<PositionId, Partial<Record<'wave' | 'd', { ok: boolean; reason: string }>>> = {
  head: {
    wave: { ok: true, reason: '波形の握りで、高さを変えながら段階的に立ち上がれる。' },
    d: { ok: false, reason: 'D型は横向きの支え。立ち上がりにはウェーブ型のほうが合う。' },
  },
  door: {
    d: { ok: true, reason: 'D型の横向きの握りで、扉を開け閉めするときに体を支えやすい。' },
    wave: { ok: false, reason: '扉の前では、横から体を支えるD型のほうが合う。' },
  },
  toilet: {
    wave: { ok: true, reason: '便座からの立ち上がりを段階的に支えられる。' },
    d: { ok: true, reason: '横向きの握りで、座るときの体の向きを支えやすい。' },
  },
  foot: {},
  hall: {},
};

/** 重大な安全上の問題があった場合、合計点の上限（他の得点で相殺しない） */
export const MAJOR_SAFETY_CAP = 30;

/** 再提案で回復できる割合（商品選定・設置の2項目） */
export const REPROPOSAL_RECOVERY = 0.6;
