// 利用者データ（すべて架空の人物・情報です）
// ※ 身体状況・住環境の記述はゲーム用の仮設定です。専門監修のうえ差し替えてください。

export type Speaker = 'player' | 'senior' | 'kikuchi' | 'yamaguchi' | 'nishino' | 'takahashi' | 'sasaki' | 'ito' | 'yamamoto' | 'kobayashi' | 'sato' | 'daughter' | 'tanaka' | 'suzuki' | 'takagi' | 'matsui' | 'okada' | 'fujii' | 'oonishi' | 'kazoku' | 'narration';

export interface Line {
  who: Speaker;
  text: string;
  face?: 'normal' | 'smile' | 'worry';
}

export type SatoCheckId = 'hope' | 'standup' | 'bed' | 'floor' | 'rug' | 'route';

export interface CheckDef<T extends string> {
  id: T;
  label: string;
  /** 消費時間（分） */
  minutes: number;
  /** シーン上のタップ位置（320x180 の座標系、矩形） */
  hotspot: { x: number; y: number; w: number; h: number };
  lines: Line[];
  /** 記録メモ（間取り図や選定画面で表示） */
  memo: string;
}

export const SATO_PROFILE = {
  name: '佐藤 花子',
  kana: 'さとう はなこ',
  age: 82,
  care: '要介護2',
  family: '娘さんと同居',
  summary: '膝に痛みがあり、ベッドからの立ち上がりに困っている。',
};

export const SATO_CHECKS: CheckDef<SatoCheckId>[] = [
  {
    id: 'hope',
    label: '本人の希望',
    minutes: 10,
    hotspot: { x: 88, y: 70, w: 34, h: 28 },
    lines: [
      { who: 'sato', text: '夜中にトイレへ行くたびに、娘を起こすのが申し訳なくてねえ……。', face: 'worry' },
      { who: 'sato', text: 'できることなら、自分の足でトイレまで行けるようになりたいの。', face: 'smile' },
      { who: 'player', text: '（本人の希望は「夜も自分でトイレに行くこと」。ここを目標にしよう）' },
    ],
    memo: '希望：夜間も自分の足でトイレに行きたい',
  },
  {
    id: 'standup',
    label: '立ち上がり動作',
    minutes: 10,
    hotspot: { x: 84, y: 102, w: 44, h: 30 },
    lines: [
      { who: 'player', text: '立ち上がるところを、一度見せていただけますか？' },
      { who: 'narration', text: '花子さんはベッドの枕寄りに腰かけ、両手で縁を押し、何度か反動をつけて、やっと立ち上がった。' },
      { who: 'sato', text: '膝が痛くて、前かがみになれないのよ。すぐ横に何かつかまる所があれば楽なんだけど……。', face: 'worry' },
      { who: 'player', text: '（座る位置のすぐ横、つまり枕元側に握る所があれば立てそうだ。立ってしまえば伝い歩きはできる）' },
    ],
    memo: '動作：膝痛で前かがみ困難。枕寄りに座り、すぐ横につかまる所があれば立てる',
  },
  {
    id: 'bed',
    label: 'ベッドの高さ',
    minutes: 10,
    hotspot: { x: 134, y: 112, w: 60, h: 22 },
    lines: [
      { who: 'player', text: 'ベッドの高さを測らせてください。……床から座面まで約38cm。' },
      { who: 'player', text: '（低めなので膝が深く曲がる。家庭用ベッドで高さ調整はできないようだ）' },
    ],
    memo: 'ベッド：高さ約38cmと低め。高さ調整不可の家庭用',
  },
  {
    id: 'floor',
    label: '床・天井の状態',
    minutes: 10,
    hotspot: { x: 36, y: 4, w: 96, h: 24 },
    lines: [
      { who: 'player', text: '床はフローリングで平ら。たわみもない。' },
      { who: 'player', text: '天井は……ベッドの枕元側の上に梁が通っている。ここなら突っ張りが効きそうだ。' },
      { who: 'player', text: '（足元側の天井は石膏ボードだけで照明もある。突っ張り式には向かない。扉の前とトイレの天井は下地があり大丈夫そうだ）' },
    ],
    memo: '床：平らなフローリング／天井：枕元側に梁あり。足元側は石膏ボードのみ（突っ張り不可）。扉前・トイレは可',
  },
  {
    id: 'rug',
    label: '敷物',
    minutes: 10,
    hotspot: { x: 150, y: 140, w: 70, h: 26 },
    lines: [
      { who: 'player', text: 'ベッドの足元側に、毛足の長い敷物が敷いてある。端がめくれていて滑りやすい。' },
      { who: 'daughter', text: '母が足元が寒くないようにって、敷いているんです。' },
      { who: 'player', text: '（つまずきの原因になりそうだ。ご家族と相談が必要だな）' },
    ],
    memo: '敷物：足元側に毛足の長い敷物。端がめくれて滑りやすい',
  },
  {
    id: 'route',
    label: 'トイレまでの動線',
    minutes: 10,
    hotspot: { x: 252, y: 40, w: 50, h: 100 },
    lines: [
      { who: 'player', text: '寝室からトイレまで約5m。廊下は壁伝いに歩けそうだ。' },
      { who: 'player', text: '扉の手前に衣装ケースがあり、通路が狭い。重い開き戸で、開けるときに体がふらついている。' },
      { who: 'player', text: 'トイレには手すりがない。便器のふたにつかまって立ち上がっているようだ。' },
      { who: 'daughter', text: '夜は廊下が暗くて……母が家具にぶつからないか心配なんです。', face: 'worry' },
    ],
    memo: '動線：トイレまで約5m。扉前の衣装ケースで通路が狭い。扉の開閉でふらつく。トイレに手すりなし',
  },
];

// ---------------- 既存利用者：田中正雄 ----------------

export type TanakaCheckId = 'talk' | 'walker' | 'gait';

export const TANAKA_PROFILE = {
  name: '田中 正雄',
  kana: 'たなか まさお',
  age: 78,
  care: '要介護1',
  family: '奥様と二人暮らし',
  summary: '歩行車「スマイルウォーカー」をレンタル中。最近、使い方に不安を感じている。',
};

export const TANAKA_CHECKS: CheckDef<TanakaCheckId>[] = [
  {
    id: 'talk',
    label: 'お話を伺う',
    minutes: 10,
    hotspot: { x: 168, y: 58, w: 36, h: 40 },
    lines: [
      { who: 'tanaka', text: 'いやあ、来てくれて助かったよ。最近こいつが勝手に前へ行く気がしてな……。', face: 'worry' },
      { who: 'tanaka', text: '散歩の下り坂で、ヒヤッとしたことがあるんだ。', face: 'worry' },
    ],
    memo: '本人：歩行車が先に進む感じがして怖い。下り坂でヒヤリ',
  },
  {
    id: 'walker',
    label: '歩行車の状態',
    minutes: 10,
    hotspot: { x: 96, y: 92, w: 60, h: 60 },
    lines: [
      { who: 'player', text: 'ブレーキの効きは正常。タイヤやフレームにも傷みはない。' },
      { who: 'player', text: 'ハンドルの高さは、前回の調整から変わっていない。' },
    ],
    memo: '歩行車：故障なし。ハンドル高さは前回のまま',
  },
  {
    id: 'gait',
    label: '歩き方を見る',
    minutes: 10,
    hotspot: { x: 200, y: 100, w: 70, h: 60 },
    lines: [
      { who: 'player', text: '少し歩いていただけますか？' },
      { who: 'narration', text: '正雄さんの背中は以前より丸くなり、腕が伸びきって歩行車が体から離れていく。' },
      { who: 'player', text: '（身体の変化でハンドルが高すぎるんだ。ブレーキも握りにくそうだ）' },
    ],
    memo: '歩き方：背中が丸くなりハンドルが高すぎる。ブレーキが握りにくい',
  },
];

export type TanakaActionId = 'height' | 'brake' | 'swap' | 'wait';

export const TANAKA_ACTIONS: { id: TanakaActionId; label: string; desc: string }[] = [
  { id: 'height', label: 'ハンドルの高さを調整する', desc: '既存環境の調整：今の身体に合う高さへ' },
  { id: 'brake', label: 'ブレーキの使い方を一緒に練習する', desc: '下り坂でのブレーキ操作を確認' },
  { id: 'swap', label: '別の歩行車への交換を提案する', desc: '商品の変更' },
  { id: 'wait', label: '今回は様子を見る', desc: '次回まで経過観察' },
];

// ---------------- 紹介で出会う利用者：鈴木和子 ----------------

export type SuzukiCheckId = 'talk' | 'gait' | 'entrance';

export const SUZUKI_PROFILE = {
  name: '鈴木 和子',
  kana: 'すずき かずこ',
  age: 79,
  care: '要介護1',
  family: 'ひとり暮らし',
  summary: '先月退院したばかり。外出が不安で、家にこもりがちになっている。',
};

export const SUZUKI_CHECKS: CheckDef<SuzukiCheckId>[] = [
  {
    id: 'talk',
    label: 'お話を伺う',
    minutes: 10,
    hotspot: { x: 168, y: 58, w: 36, h: 40 },
    lines: [
      { who: 'suzuki', text: '退院してから、すっかり足が弱ってしまってねえ。', face: 'worry' },
      { who: 'suzuki', text: '近所のスーパーくらい、また自分で歩いて行きたいのよ。', face: 'smile' },
    ],
    memo: '希望：近所のスーパーまで歩いて買い物に行きたい',
  },
  {
    id: 'gait',
    label: '歩き方を見る',
    minutes: 10,
    hotspot: { x: 200, y: 100, w: 70, h: 60 },
    lines: [
      { who: 'narration', text: '和子さんは杖をついて歩くが、数歩ごとに体が左右に揺れる。' },
      { who: 'player', text: '（両手で支えられる道具のほうが安定しそうだ。休める座面があると外出しやすい）' },
    ],
    memo: '歩き方：杖ではふらつく。両手で支え、途中で休めるとよい',
  },
  {
    id: 'entrance',
    label: '玄関・屋外',
    minutes: 10,
    hotspot: { x: 226, y: 30, w: 76, h: 50 },
    lines: [
      { who: 'player', text: '玄関から道路まで段差は一段だけ。スーパーまでの道は平らで、ゆるい下り坂がある。' },
      { who: 'player', text: '（下り坂ではブレーキの使い方が大事になりそうだ）' },
    ],
    memo: '屋外：段差は一段。道は平ら、ゆるい下り坂あり',
  },
];

export type SuzukiOptionId = 'height' | 'brake';

export const SUZUKI_OPTIONS: { id: SuzukiOptionId; label: string; desc: string }[] = [
  { id: 'height', label: 'ハンドルの高さを体に合わせる', desc: '肘が軽く曲がる高さに' },
  { id: 'brake', label: 'ブレーキと段差の練習をする', desc: '下り坂と玄関の段差を想定' },
];
