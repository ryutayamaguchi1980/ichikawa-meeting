// 店舗で購入できるもの（レンタル収入の使い道）
// ※ 価格・効果はゲーム用の仮設定です。

export type ShopItemId = 'pamphlet' | 'textbook';

export interface ShopItemDef {
  id: ShopItemId;
  name: string;
  price: number;
  desc: string;
}

export const SHOP_ITEMS: ShopItemDef[] = [
  { id: 'pamphlet', name: '新しいパンフレット', price: 1500, desc: '商品案内で上がる信頼度が＋3' },
  { id: 'textbook', name: '研修テキスト「住環境チェックの基本」', price: 1200, desc: 'お宅での確認にかかる時間が5分短くなる' },
];

/** 店舗のほかの利用者さんからの1日あたりのレンタル収入（仮） */
export const BASE_DAILY_INCOME = 800;
/** ゲーム開始時の所持金（仮） */
export const START_MONEY = 1500;
/** 引き上げた福祉用具の消毒・点検費（1点あたり・仮） */
export const MAINTENANCE_FEE = 500;
/** 4日間の売上目標（部長が朝礼で発表・仮） */
export const SALES_TARGET = 9000;
