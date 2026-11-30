// 福祉用具データ
// ※ 商品名はすべて架空です（実在の商品名は使っていません）。
// ※ 実在メーカーのロゴ・画像は使用していません。イラストはプログラムで描画した独自ドット絵です。
// ※ 適合条件・注意点・金額は仮の設定です。専門監修のうえ差し替えてください。

/** 確認項目のタグ。商品ごとに、設置前に確認が必要なタグを決める */
export type CheckTag = 'body' | 'ceiling' | 'floor' | 'cover' | 'size' | 'route' | 'bed';

export type ProductId =
  | 'bar' | 'tachi' | 'frame' | 'kaijo' | 'smoothIn' | 'smoothOut' | 'agari'
  | 'walker' | 'iewalk' | 'stick'
  | 'chair' | 'mat' | 'step' | 'yokusou' | 'fumidai';

export type ProductGroup = 'rail' | 'walk' | 'bath' | 'other';

export const GROUP_LABEL: Record<ProductGroup, string> = {
  rail: '手すり',
  walk: '歩行の用具',
  bath: '入浴用品',
  other: 'その他',
};

export interface ProductDef {
  id: ProductId;
  name: string;
  kind: string;
  group: ProductGroup;
  tagline: string;
  features: string[];
  uses: string[];
  conditions: string[];
  cautions: string[];
  /** 設置前に必ず確認が必要なタグ（そのケースに該当する確認項目がある場合のみ） */
  requires: CheckTag[];
  /** レンタル（1日あたりの収入・仮）か、販売（1回の売上・仮）か */
  rentPerDay?: number;
  salePrice?: number;
  /** 付属手すりを付けられるか */
  hasOptions?: boolean;
}

export const PRODUCTS: Record<ProductId, ProductDef> = {
  bar: {
    id: 'bar', name: 'ナイスポジションバー', kind: '突っ張り型手すり', group: 'rail',
    tagline: '床と天井で固定する、工事いらずの縦手すり',
    features: ['工事不要で床と天井の間に突っ張って固定', '縦の握りで「引いて立つ」動作を支える', '付属手すり（ウェーブ型・D型・跳ね上げ式・連結バー）を付けられる'],
    uses: ['ベッドからの立ち上がり', '扉の開け閉めのときの支え', 'トイレでの立ち座り'],
    conditions: ['天井に十分な強度（梁など）がある', '床が平らで滑りにくい'],
    cautions: ['石膏ボードのみの天井・照明の近くには設置しない', '浴室など湿気の多い場所には向かない', '緩みが出ていないか定期的に点検する'],
    requires: ['body', 'ceiling'], rentPerDay: 300, hasOptions: true,
  },
  tachi: {
    id: 'tachi', name: 'たちあがるん', kind: '据置型手すり（ベッド横）', group: 'rail',
    tagline: '重いベースを床に置く、天井を使わない手すり',
    features: ['天井の状態に左右されない', 'ベースの上に足を乗せて安定させる', '左右どちらからも握れる'],
    uses: ['ベッドからの立ち上がり・着座'],
    conditions: ['平らで硬い床', 'ベッドの枕元側にベースを置くスペースがある'],
    cautions: ['ベッドの枕元側（座った位置のすぐ横）に置く。足元側では手が届かない', '敷物やマットの上に置かない', '通り道に置くとベースにつまずく'],
    requires: ['body', 'floor', 'cover'], rentPerDay: 400,
  },
  frame: {
    id: 'frame', name: 'すわっとフレーム', kind: '置き型トイレ手すり（便器を挟み込む）', group: 'rail',
    tagline: '便器を両側から挟み込んで置く、トイレ専用の手すり',
    features: ['工事不要で便器の両側に手すりができる', 'ひじ掛けのように、腕で押して立てる', '天井の状態に左右されない'],
    uses: ['トイレでの立ち座り'],
    conditions: ['洋式便器であること', '便器まわりの床が平ら'],
    cautions: ['トイレ以外の場所では使えない', '両側がふさがるので、横からの介助はしにくい'],
    requires: ['body'], rentPerDay: 250,
  },
  kaijo: {
    id: 'kaijo', name: 'ささえるバー', kind: 'ベッド用手すり（介助バー）', group: 'rail',
    tagline: '介護ベッドに差し込んで使う、起き上がり・立ち上がり用の手すり',
    features: ['ベッドに直接取り付けるので、床にベースがいらない', '起き上がるとき・端に座るとき・立つときに握れる', '開閉して乗り降りできる'],
    uses: ['ベッドからの起き上がり', 'ベッドの端に座る・立ち上がる'],
    conditions: ['対応する介護ベッドであること（家庭用ベッドには付けられない）'],
    cautions: ['ベッドとのすき間に体がはさまらないよう注意する', '家庭用ベッドには取り付けられない'],
    requires: ['body', 'bed'], rentPerDay: 280,
  },
  smoothIn: {
    id: 'smoothIn', name: 'すいすいレール 室内用', kind: '据置型の歩行手すり（廊下用）', group: 'rail',
    tagline: '工事なしで廊下に置ける、横に長い歩行用手すり',
    features: ['凹凸の少ない握りで、端から端まで伝い歩きできる', '高さを調整できる', '連結バーで長い廊下や角にもつなげられる'],
    uses: ['廊下の伝い歩き', 'ソファや椅子からの立ち上がり'],
    conditions: ['ベースを置く床が平ら', '廊下に十分な幅がある'],
    cautions: ['ベースの縁につまずかないよう、壁際に寄せる', '長い廊下は連結して途切れないようにする'],
    requires: ['body', 'route'], rentPerDay: 350, hasOptions: true,
  },
  smoothOut: {
    id: 'smoothOut', name: 'すいすいレール 屋外用', kind: '据置型の歩行手すり（玄関アプローチ・階段用）', group: 'rail',
    tagline: '玄関前の階段やアプローチに、工事なしで置ける手すり',
    features: ['階段の途中にも置けるステップタイプ', '片側・両側を選べる', '雨に強い屋外用'],
    uses: ['玄関前の階段の昇り降り', 'アプローチの歩行'],
    conditions: ['ベースを置ける平らな段がある', '雨水で滑りにくい場所'],
    cautions: ['階段の幅が狭くならないか確認する', '段の途中は専用のステップ用ベースを使う'],
    requires: ['body', 'floor'], rentPerDay: 450,
  },
  agari: {
    id: 'agari', name: 'あがりかまち手すり', kind: '据置型手すり（玄関・段差用）', group: 'rail',
    tagline: '玄関の上がりかまちや、ちょっとした段差の横に置く手すり',
    features: ['段差の上り下りで、縦と横の両方を握れる', 'ベースが小さく、狭い玄関にも置ける'],
    uses: ['玄関の上がりかまちの昇り降り', 'ベランダなどの段差'],
    conditions: ['ベースを置く平らな床がある'],
    cautions: ['ドアの開閉の邪魔にならない位置に置く'],
    requires: ['body', 'floor'], rentPerDay: 300,
  },
  walker: {
    id: 'walker', name: 'スマイルウォーカー', kind: '歩行車（四輪・屋外向け）', group: 'walk',
    tagline: '歩行を安定させる、四輪の歩行車',
    features: ['四輪で押して歩ける', '両手ブレーキと座面つき', '屋外の中距離移動に強い'],
    uses: ['買い物・通院などの外出'],
    conditions: ['十分な通路幅', 'ブレーキ操作ができる'],
    cautions: ['立ち上がりの支えに使うと動いてしまい危険', '階段・段差では使えない', '狭い室内では方向転換しにくい'],
    requires: ['body'], rentPerDay: 350,
  },
  iewalk: {
    id: 'iewalk', name: 'いえウォーク', kind: '室内用歩行器（固定型）', group: 'walk',
    tagline: '持ち上げながら進む、室内用の歩行器',
    features: ['車輪がないので勝手に動かない', '軽くて室内で小回りがきく'],
    uses: ['室内の短い距離の歩行（寝室からトイレなど）'],
    conditions: ['持ち上げる腕の力がある', '室内の床が平ら'],
    cautions: ['屋外や長い距離には向かない'],
    requires: ['body'], rentPerDay: 200,
  },
  stick: {
    id: 'stick', name: 'よつあしステッキ', kind: '多点杖', group: 'walk',
    tagline: '先が4本に分かれた、自立する杖',
    features: ['杖だけで立つので手を離せる', '1本杖より安定する'],
    uses: ['片手で支えながらの歩行'],
    conditions: ['片手で体重を支えられる'],
    cautions: ['ふらつきが大きい人には不十分なことがある', '4本の脚が床につかない段差では不安定'],
    requires: ['body'], rentPerDay: 120,
  },
  chair: {
    id: 'chair', name: 'らくらくシャワーチェア', kind: 'シャワーチェア（背もたれ・ひじ掛けつき）', group: 'bath',
    tagline: '洗い場で座って体を洗える、背もたれ・ひじ掛けつきの椅子',
    features: ['座面が高めで立ち座りが楽', 'ひじ掛けで体の傾きを支える', '背もたれでよりかかれる'],
    uses: ['洗い場で座って体を洗う'],
    conditions: ['洗い場に置くスペースがある'],
    cautions: ['脚のゴムがすり減っていないか点検する'],
    requires: ['body'], salePrice: 1800,
  },
  mat: {
    id: 'mat', name: 'すべらんマット', kind: '浴室用滑り止めマット', group: 'bath',
    tagline: '濡れた床でも滑りにくい、浴室用のマット',
    features: ['吸盤で床に固定できる', '洗い場・浴槽の中に敷ける'],
    uses: ['洗い場や浴槽の中での滑り止め'],
    conditions: ['平らな床に敷く'],
    cautions: ['端がめくれていないか確認する', '定期的に洗ってぬめりを取る'],
    requires: ['floor'], salePrice: 600,
  },
  step: {
    id: 'step', name: 'ゆぶねステップ', kind: '浴槽台', group: 'bath',
    tagline: '浴槽の中に置く、踏み台兼腰かけ',
    features: ['浴槽をまたぐ高さを低くできる', '浴槽の中で腰かけて立ち上がりやすくなる'],
    uses: ['深い浴槽の出入り', '浴槽の中での立ち座り'],
    conditions: ['浴槽の底が平ら'],
    cautions: ['お湯の量を調整し、肩までつかれるか確認する'],
    requires: ['size'], salePrice: 1500,
  },
  yokusou: {
    id: 'yokusou', name: 'ふちもちグリップ', kind: '浴槽手すり（浴槽のふちに挟み込む）', group: 'bath',
    tagline: '浴槽のふちに取り付ける、またぎ動作用の手すり',
    features: ['工事不要で浴槽のふちに固定', 'またぐときに握って体を支えられる'],
    uses: ['浴槽をまたぐ動作'],
    conditions: ['取り付けられる厚さの浴槽のふち'],
    cautions: ['使えるほうの手で握れる位置に付ける', '緩みがないか毎回確認する'],
    requires: ['body', 'size'], salePrice: 1600,
  },
  fumidai: {
    id: 'fumidai', name: 'でるステップ', kind: '段差用の踏み台', group: 'other',
    tagline: 'ベランダや玄関の大きな段差を、2段に分ける踏み台',
    features: ['大きな段差を小さく分けられる', '滑り止めつきの踏み面'],
    uses: ['ベランダ・勝手口・玄関の段差'],
    conditions: ['踏み台を置く平らな場所がある'],
    cautions: ['ぐらつかないか確認する', '手すりと組み合わせると安心'],
    requires: ['floor'], rentPerDay: 150,
  },
};

export const PRODUCT_ORDER: ProductId[] = ['bar', 'tachi', 'frame', 'kaijo', 'smoothIn', 'smoothOut', 'agari', 'walker', 'iewalk', 'stick', 'chair', 'mat', 'step', 'yokusou', 'fumidai'];

// ---------------- ナイスポジションバーの付属手すり（別売り） ----------------
// ※ 名称・価格・適合はゲーム用の仮設定です。

export type OptionId = 'wave' | 'd' | 'hane' | 'ren';

export interface OptionDef {
  id: OptionId;
  name: string;
  desc: string;
  price: number;
  rentPerDay: number;
}

export const OPTIONS: Record<OptionId, OptionDef> = {
  wave: { id: 'wave', name: 'ウェーブ型手すり', desc: '波形の握り。握る高さを変えながら段階的に立ち上がれる', price: 800, rentPerDay: 120 },
  d: { id: 'd', name: 'D型手すり', desc: 'D字形の横向きの握り。体を横から支えたり向きを変えたりしやすい', price: 600, rentPerDay: 100 },
  hane: { id: 'hane', name: '跳ね上げ式横手すり', desc: '使わないときは上に跳ね上げられる横手すり。介助のスペースを作れる', price: 1200, rentPerDay: 150 },
  ren: { id: 'ren', name: '連結バー', desc: '2本の支柱や手すりをつないで、途切れない長い手すりにする', price: 1000, rentPerDay: 150 },
};

export const OPTION_ORDER: OptionId[] = ['wave', 'd', 'hane', 'ren'];
