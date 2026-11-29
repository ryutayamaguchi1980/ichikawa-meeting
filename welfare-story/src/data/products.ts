// 福祉用具データ
// ※ 商品名はすべて仮名称です。公開前に商標・権利関係を確認してください。
// ※ 実在メーカーのロゴ・画像は使用していません。イラストはプログラムで描画した独自ドット絵です。
// ※ 適合条件・注意点・レンタル料は仮の設定です。専門監修のうえ差し替えてください。

import type { SatoCheckId } from './clients';

export type ProductId = 'bar' | 'tachi' | 'walker' | 'frame';

export interface ProductDef {
  id: ProductId;
  name: string;
  kind: string;
  tagline: string;
  features: string[];
  uses: string[];
  conditions: string[];
  cautions: string[];
  /** 設置前に必ず確認が必要な項目（未確認だと納品できない） */
  requiredChecks: SatoCheckId[];
  /** 1日あたりのレンタル収入（ゲーム内換算・仮） */
  rentPerDay: number;
  /** 店舗で購入（デモ機の導入）すると使えるようになる商品 */
  needsPurchase?: boolean;
}

export const PRODUCTS: Record<ProductId, ProductDef> = {
  bar: {
    id: 'bar',
    name: 'ナイスポジションバー',
    kind: '突っ張り型手すり',
    tagline: '床と天井で固定する、工事いらずの縦手すり',
    features: ['工事不要で床と天井の間に突っ張って固定', '縦の握りで「引いて立つ」動作を支える', 'ベッド横・扉の横・トイレなど設置場所の自由度が高い'],
    uses: ['ベッドからの立ち上がり', '扉の開け閉めのときの支え', 'トイレでの立ち座り'],
    conditions: ['天井に十分な強度（梁など）がある', '床が平らで滑りにくい'],
    cautions: ['石膏ボードのみの天井・照明の近くには設置しない', '緩みが出ていないか定期的に点検する'],
    requiredChecks: ['standup', 'floor'],
    rentPerDay: 300,
  },
  tachi: {
    id: 'tachi',
    name: 'たちあがるん',
    kind: '据置型手すり',
    tagline: '重いベースを床に置く、天井を使わない手すり',
    features: ['天井の状態に左右されない', 'ベースの上に足を乗せて安定させる', '左右どちらからも握れる'],
    uses: ['ベッドからの立ち上がり・着座'],
    conditions: ['平らで硬い床', 'ベッドの枕元側にベースを置くスペースがある'],
    cautions: ['ベッドの枕元側（座った位置のすぐ横）に置く。足元側では手が届かない', '敷物やマットの上に置かない（ずれ・転倒の危険）', '通り道に置くとベースにつまずく'],
    requiredChecks: ['standup', 'floor', 'rug'],
    rentPerDay: 400,
  },
  walker: {
    id: 'walker',
    name: 'スマイルウォーカー',
    kind: '歩行車（四輪・ブレーキ付き）',
    tagline: '歩行を安定させる、四輪の歩行車',
    features: ['四輪で押して歩ける', '両手ブレーキと座面つき', '屋外の中距離移動に強い'],
    uses: ['歩行の補助', '買い物・通院などの外出'],
    conditions: ['十分な通路幅', '方向転換できるスペース', 'ブレーキ操作ができる'],
    cautions: ['立ち上がりの支えに使うと動いてしまい危険', '狭い室内では方向転換しにくい'],
    requiredChecks: ['standup', 'route'],
    rentPerDay: 350,
  },
  frame: {
    id: 'frame',
    name: 'すわっとフレーム',
    kind: '置き型トイレ手すり（便器を挟み込む）',
    tagline: '便器を両側から挟み込んで置く、トイレ専用の手すり',
    features: ['工事不要で便器の両側に手すりができる', '天井の状態に左右されない', '両手で体を支えて立ち座りできる'],
    uses: ['トイレでの立ち座り'],
    conditions: ['洋式便器であること', '便器まわりの床が平ら'],
    cautions: ['トイレ以外の場所では使えない', '掃除のときにずらしたら、元の位置に戻す'],
    requiredChecks: ['route'],
    rentPerDay: 250,
  },
};

export const PRODUCT_ORDER: ProductId[] = ['bar', 'tachi', 'frame', 'walker'];

// ---------------- ナイスポジションバーのオプション（別売りの付属手すり） ----------------
// ※ 名称・価格・適合はゲーム用の仮設定です。専門監修のうえ差し替えてください。

export type OptionId = 'wave' | 'd';

export interface OptionDef {
  id: OptionId;
  name: string;
  desc: string;
  /** 取り付け時に店が負担する部品代（仮） */
  price: number;
  /** 1日あたりのレンタル収入の上乗せ（仮） */
  rentPerDay: number;
}

export const OPTIONS: Record<OptionId, OptionDef> = {
  wave: { id: 'wave', name: 'ウェーブ型手すり', desc: '波形の握り。握る高さを変えながら、段階的に立ち上がれる', price: 800, rentPerDay: 120 },
  d: { id: 'd', name: 'D型手すり', desc: 'D字形の横向きの握り。体を横から支えたり、向きを変えたりしやすい', price: 600, rentPerDay: 100 },
};

export const OPTION_ORDER: OptionId[] = ['wave', 'd'];
