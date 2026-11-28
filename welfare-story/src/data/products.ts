// 福祉用具データ
// ※ 商品名はすべて仮名称です。公開前に商標・権利関係を確認してください。
// ※ 実在メーカーのロゴ・画像は使用していません。イラストはプログラムで描画した独自ドット絵です。
// ※ 適合条件・注意点は仮の記述です。専門監修のうえ差し替えてください。

import type { SatoCheckId } from './clients';

export type ProductId = 'bar' | 'tachi' | 'walker';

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
}

export const PRODUCTS: Record<ProductId, ProductDef> = {
  bar: {
    id: 'bar',
    name: 'ナイスポジションバー',
    kind: '突っ張り型手すり',
    tagline: '床と天井で固定する、工事いらずの縦手すり',
    features: ['工事不要で床と天井の間に突っ張って固定', '縦の握りで「引いて立つ」動作を支える', '設置場所の自由度が高い'],
    uses: ['ベッドからの立ち上がり', '立ったあとの方向転換'],
    conditions: ['天井に十分な強度（梁など）がある', '床が平らで滑りにくい'],
    cautions: ['石膏ボードのみの天井・照明の近くには設置しない', '緩みが出ていないか定期的に点検する'],
    requiredChecks: ['standup', 'floor'],
  },
  tachi: {
    id: 'tachi',
    name: 'たちあがるん',
    kind: '据置型手すり',
    tagline: '重いベースを床に置く、天井を使わない手すり',
    features: ['天井の状態に左右されない', 'ベースの上に足を乗せて安定させる', '左右どちらからも握れる'],
    uses: ['ベッドからの立ち上がり・着座'],
    conditions: ['平らで硬い床', 'ベースを置くだけのスペースがある'],
    cautions: ['敷物やマットの上に置かない（ずれ・転倒の危険）', 'ベースの縁につまずかない配置にする'],
    requiredChecks: ['standup', 'floor', 'rug'],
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
  },
};

export const PRODUCT_ORDER: ProductId[] = ['bar', 'tachi', 'walker'];
