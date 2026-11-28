// 佐藤様宅の間取り図データ（320x180 の座標系）
// ※ 間取り・候補位置はゲーム用の仮設定です。

export type PositionId = 'head' | 'foot' | 'door' | 'hall';
export type AdjustId = 'removeRug' | 'moveCase';

export interface PositionDef {
  id: PositionId;
  label: string;
  desc: string;
  x: number;
  y: number;
}

export const POSITIONS: Record<PositionId, PositionDef> = {
  head: { id: 'head', label: 'A ベッド横（枕側）', desc: 'タンスのすぐ横。天井には照明がある', x: 92, y: 50 },
  foot: { id: 'foot', label: 'B ベッド横（足元側）', desc: '花子さんが立ち上がる向き', x: 92, y: 116 },
  door: { id: 'door', label: 'C 出入口の横', desc: '寝室から廊下へ出るところ', x: 196, y: 128 },
  hall: { id: 'hall', label: 'D 廊下（トイレ前）', desc: 'トイレのドアの手前', x: 270, y: 112 },
};

export const POSITION_ORDER: PositionId[] = ['head', 'foot', 'door', 'hall'];

export interface AdjustDef {
  id: AdjustId;
  label: string;
  desc: string;
  /** この調整を選べるようになる確認項目 */
  unlockedBy: 'rug' | 'route';
}

export const ADJUSTMENTS: Record<AdjustId, AdjustDef> = {
  removeRug: { id: 'removeRug', label: '敷物を片付ける', desc: 'ご家族と相談し、足元の敷物を撤去する', unlockedBy: 'rug' },
  moveCase: { id: 'moveCase', label: '衣装ケースを移動する', desc: '出入口手前の通路を広げる', unlockedBy: 'route' },
};

/** 間取り図の部屋・家具の配置 */
export const PLAN = {
  bedroom: { x: 16, y: 16, w: 192, h: 148 },
  hall: { x: 208, y: 96, w: 96, h: 44 },
  toilet: { x: 248, y: 40, w: 56, h: 56 },
  bed: { x: 24, y: 28, w: 56, h: 104 },
  chest: { x: 84, y: 22, w: 40, h: 18 },
  rug: { x: 84, y: 96, w: 48, h: 40 },
  clothesCase: { x: 172, y: 108, w: 30, h: 22 },
  clothesCaseMoved: { x: 150, y: 22, w: 30, h: 18 },
  door: { x: 204, y: 104, w: 8, h: 28 },
  window: { x: 16, y: 60, w: 6, h: 40 },
  beamY: 116,
};
