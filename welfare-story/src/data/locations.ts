// 場所・エリア・移動時間の定義
// ※ 移動時間はゲーム内の仮設定です。移動マップは実装せず、訪問先の選択で時間が変わります。

export type AreaId = 'ekimae' | 'kawazoi';
export type LocationId = 'store' | 'sakura' | 'aozora' | 'satoHome' | 'tanakaHome' | 'suzukiHome' | 'takagiHome' | 'matsuiHome' | 'okadaHome' | 'fujiiHome' | 'oonishiHome';
export type LocationKind = 'store' | 'office' | 'home';

export interface LocationDef {
  id: LocationId;
  name: string;
  short: string;
  area: AreaId;
  kind: LocationKind;
}

export const AREAS: Record<AreaId, string> = {
  ekimae: '駅前エリア',
  kawazoi: '川沿いエリア',
};

/** 隣接関係（今回は2エリアのみで互いに隣接） */
const ADJACENT: Record<AreaId, AreaId[]> = {
  ekimae: ['kawazoi'],
  kawazoi: ['ekimae'],
};

export const TRAVEL_MIN = {
  same: 5, // 同一エリア内
  adjacent: 20, // 隣接エリア
  far: 40, // 将来の拡張用（今回は未使用）
};

export const LOCATIONS: Record<LocationId, LocationDef> = {
  store: { id: 'store', name: 'パナ・ビー・エム', short: '店舗', area: 'ekimae', kind: 'store' },
  sakura: { id: 'sakura', name: 'さくら居宅介護支援事業所', short: 'さくら居宅', area: 'ekimae', kind: 'office' },
  tanakaHome: { id: 'tanakaHome', name: '田中正雄様のお宅', short: '田中様宅', area: 'ekimae', kind: 'home' },
  aozora: { id: 'aozora', name: '青空居宅介護支援事業所', short: '青空居宅', area: 'kawazoi', kind: 'office' },
  satoHome: { id: 'satoHome', name: '佐藤花子様のお宅', short: '佐藤様宅', area: 'kawazoi', kind: 'home' },
  suzukiHome: { id: 'suzukiHome', name: '鈴木和子様のお宅', short: '鈴木様宅', area: 'kawazoi', kind: 'home' },
  takagiHome: { id: 'takagiHome', name: '高木勇様のお宅', short: '高木様宅', area: 'ekimae', kind: 'home' },
  matsuiHome: { id: 'matsuiHome', name: '松井久子様のお宅', short: '松井様宅', area: 'ekimae', kind: 'home' },
  okadaHome: { id: 'okadaHome', name: '岡田茂様のお宅', short: '岡田様宅', area: 'kawazoi', kind: 'home' },
  fujiiHome: { id: 'fujiiHome', name: '藤井文子様のお宅', short: '藤井様宅', area: 'ekimae', kind: 'home' },
  oonishiHome: { id: 'oonishiHome', name: '大西誠様のお宅', short: '大西様宅', area: 'kawazoi', kind: 'home' },
};

export function travelTime(from: LocationId, to: LocationId): number {
  if (from === to) return 0;
  const a = LOCATIONS[from].area;
  const b = LOCATIONS[to].area;
  if (a === b) return TRAVEL_MIN.same;
  if (ADJACENT[a].includes(b)) return TRAVEL_MIN.adjacent;
  return TRAVEL_MIN.far;
}
