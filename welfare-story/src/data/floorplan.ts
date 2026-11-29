// 佐藤様宅の間取り図データ（320x180 の座標系）
// ※ 間取り・候補位置はゲーム用の仮設定です。

export type PositionId = 'head' | 'foot' | 'door' | 'hall' | 'toilet';
export type AdjustId = 'removeRug' | 'moveCase';

export interface PositionDef {
  id: PositionId;
  label: string;
  desc: string;
  x: number;
  y: number;
}

export const POSITIONS: Record<PositionId, PositionDef> = {
  head: { id: 'head', label: 'A ベッド横（枕元側）', desc: 'ベッドの端に座ったとき、すぐ横に手が届く', x: 92, y: 52 },
  foot: { id: 'foot', label: 'B ベッド横（足元側）', desc: '足元の敷物のそば。天井には照明がある', x: 92, y: 118 },
  door: { id: 'door', label: 'C 寝室の扉の横', desc: '扉を開け閉めするところ', x: 198, y: 104 },
  hall: { id: 'hall', label: 'D 廊下', desc: 'トイレへ向かう途中', x: 236, y: 132 },
  toilet: { id: 'toilet', label: 'E トイレ（便器の横）', desc: '便座からの立ち座り', x: 256, y: 78 },
};

export const POSITION_ORDER: PositionId[] = ['head', 'foot', 'door', 'hall', 'toilet'];

/** 1回の提案で設置できる最大数 */
export const MAX_PLACEMENTS = 3;

export interface AdjustDef {
  id: AdjustId;
  label: string;
  desc: string;
  /** この調整を選べるようになる確認項目 */
  unlockedBy: 'rug' | 'route';
}

export const ADJUSTMENTS: Record<AdjustId, AdjustDef> = {
  removeRug: { id: 'removeRug', label: '敷物を片付ける', desc: 'ご家族と相談し、足元の敷物を撤去する', unlockedBy: 'rug' },
  moveCase: { id: 'moveCase', label: '衣装ケースを移動する', desc: '扉の手前の通路を広げる', unlockedBy: 'route' },
};

/** 間取り図の部屋・家具の配置 */
export const PLAN = {
  bedroom: { x: 16, y: 16, w: 192, h: 148 },
  hall: { x: 208, y: 112, w: 96, h: 40 },
  toilet: { x: 240, y: 40, w: 64, h: 64 },
  bed: { x: 24, y: 28, w: 56, h: 104 },
  chest: { x: 140, y: 22, w: 40, h: 18 },
  rug: { x: 84, y: 98, w: 46, h: 40 },
  clothesCase: { x: 164, y: 100, w: 30, h: 22 },
  clothesCaseMoved: { x: 100, y: 144, w: 30, h: 16 },
  door: { x: 204, y: 116, w: 8, h: 30 },
  window: { x: 16, y: 60, w: 6, h: 40 },
  /** 梁（天井）は枕元側に通っている */
  beamY: 50,
};
