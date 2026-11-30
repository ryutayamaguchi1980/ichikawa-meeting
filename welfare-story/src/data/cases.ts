// 利用者さんのケース（アセスメント〜設置〜モニタリング）
// すべて架空の人物・住宅です。判定条件はゲーム用の【仮実装】で、専門監修のうえ差し替えてください。
//
// ・checks   … お宅で確認できる項目。lines は「事実」、hint は主人公の独り言（ヒントありの時だけ表示）
// ・spots    … 福祉用具を置ける場所（場面ごと）
// ・needs    … 生活上の課題。core の課題が解決しないとC判定
// ・fit      … 場所×用具の適合。書いていない組み合わせは「この場所では役に立たない」
// ・layouts  … 間取りのバリエーション（ケースごとに最大5つ）

import type { Line, Speaker } from './clients';
import type { ProductId, OptionId, CheckTag } from './products';
import type { CmId } from './offices';
import type { LocationId } from './locations';

export type CaseId = 'sato' | 'takagi' | 'matsui' | 'okada' | 'fujii' | 'oonishi';
export type SceneId = 'bedroom' | 'hall' | 'toilet' | 'entrance' | 'genkan' | 'bath' | 'veranda';
export type FitLevel = 'good' | 'partial' | 'poor' | 'major';

export const SCENE_LABEL: Record<SceneId, string> = {
  bedroom: '寝室', hall: '廊下', toilet: 'トイレ', entrance: '玄関の外', genkan: '玄関の中', bath: '浴室', veranda: 'ベランダ',
};

export interface Rect { x: number; y: number; w: number; h: number }

export interface CaseCheck {
  id: string;
  label: string;
  minutes: number;
  scene: SceneId;
  hotspot: Rect;
  /** 採点上の分類：hope=本人の希望 / body=身体状況 / env=住環境の安全 / route=生活の動線 */
  kind: 'hope' | 'body' | 'env' | 'route';
  tags: CheckTag[];
  lines: Line[];
  /** ヒントありの時だけ表示する、主人公の考察 */
  hint: Line[];
  memo: string;
}

export interface Spot {
  id: string;
  scene: SceneId;
  label: string;
  desc: string;
  x: number;
  /** 床の高さ（絵の中のy座標） */
  floor: number;
  scale?: number;
}

export interface Need {
  id: string;
  label: string;
  core?: boolean;
  /** 解決しなかったときにモニタリングで起きること */
  issue: string;
  fix: string;
}

export interface FitRule {
  level: FitLevel;
  covers?: string;
  reason: string;
  /** この付属手すりが付いていないと、partial に下がる */
  needOption?: OptionId;
  /** この環境調整をしていないと判定が変わる */
  unless?: { adjust: string; level: FitLevel; covers?: string; reason: string };
}

export interface AdjustDef {
  id: string;
  label: string;
  desc: string;
  unlockedBy: string;
  covers: string;
  /** 家族に説明しないと元に戻されてしまうおそれがある */
  familyRisk?: boolean;
}

export interface WalkPoint { scene: SceneId; x: number; need?: string }

export interface CaseLayout {
  id: number;
  name: string;
  desc: string;
  flip?: boolean;
  beamFoot?: boolean;
  longHall?: boolean;
  slidingDoor?: boolean;
  /** 追加・削除する課題 */
  addNeeds?: Need[];
  removeNeeds?: string[];
  fit?: Record<string, Partial<Record<ProductId, FitRule>>>;
  checks?: Record<string, Partial<Pick<CaseCheck, 'lines' | 'hint' | 'memo' | 'hotspot'>>>;
}

export interface CaseDef {
  id: CaseId;
  week: 1 | 2;
  name: string;
  age: number;
  care: string;
  family: string;
  disease: number;
  summary: string;
  goal: string;
  speaker: Speaker;
  familySpeaker: Speaker;
  home: LocationId;
  scenes: SceneId[];
  maxPlacements: number;
  checks: CaseCheck[];
  spots: Spot[];
  needs: Need[];
  adjustments: AdjustDef[];
  fit: Record<string, Partial<Record<ProductId, FitRule>>>;
  optionFit?: Record<string, Partial<Record<OptionId, { ok: boolean; reason: string }>>>;
  walk: WalkPoint[];
  layouts?: CaseLayout[];
  /** 依頼のされ方：sales=営業でもらう（佐藤様）／call=その日の朝にケアマネから電話 */
  referral: { type: 'sales' } | { type: 'call'; day: number; cm: CmId };
  greet: Line[];
  thanks: Line[];
}

const P = (who: Speaker, text: string, face?: Line['face']): Line => ({ who, text, face });
const ME = (text: string): Line => ({ who: 'player', text });
const NA = (text: string): Line => ({ who: 'narration', text });
const NOT_HERE = 'この場所では役に立たない。';

// ============================================================ 佐藤花子様（1週目・メイン）

const SATO: CaseDef = {
  id: 'sato', week: 1, name: '佐藤 花子', age: 82, care: '要介護2', family: '娘さんと同居', disease: 16,
  summary: '両膝の変形性関節症で、ベッドからの立ち上がりに困っている。',
  goal: '夜も自分の足でトイレに行きたい',
  speaker: 'sato', familySpeaker: 'daughter', home: 'satoHome', scenes: ['bedroom', 'hall', 'toilet'], maxPlacements: 4,
  checks: [
    { id: 'hope', label: '本人の希望', minutes: 10, scene: 'bedroom', hotspot: { x: 88, y: 70, w: 34, h: 28 }, kind: 'hope', tags: [],
      lines: [P('sato', '夜中にトイレへ行くたびに、娘を起こすのが申し訳なくてねえ……。', 'worry'), P('sato', 'できることなら、自分の足でトイレまで行けるようになりたいの。', 'smile')],
      hint: [ME('（本人の希望は「夜も自分でトイレに行くこと」。ベッドからトイレまでの道のり全体を見よう）')],
      memo: '希望：夜間も自分の足でトイレに行きたい' },
    { id: 'standup', label: '立ち上がり動作', minutes: 10, scene: 'bedroom', hotspot: { x: 84, y: 102, w: 44, h: 30 }, kind: 'body', tags: ['body'],
      lines: [ME('立ち上がるところを、一度見せていただけますか？'), NA('花子さんはベッドの枕寄りに腰かけ、両手で縁を押し、何度か反動をつけて、やっと立ち上がった。'), P('sato', '膝が痛くて、前かがみになれないのよ。', 'worry')],
      hint: [ME('（座った位置のすぐ横＝枕元側に握る所があれば立てそうだ。変形性膝関節症で、膝を深く曲げるのがつらいんだ）')],
      memo: '動作：膝痛で前かがみ困難。枕寄りに座り、両手で縁を押して立つ' },
    { id: 'bed', label: 'ベッドの高さ', minutes: 10, scene: 'bedroom', hotspot: { x: 134, y: 112, w: 60, h: 22 }, kind: 'body', tags: ['bed'],
      lines: [ME('ベッドの高さを測らせてください。……床から座面まで約38cm。家庭用のベッドで、高さは変えられない。')],
      hint: [ME('（低めなので膝への負担が大きい。家庭用ベッドだから、ベッドに付けるタイプの手すりは使えないな）')],
      memo: 'ベッド：高さ約38cmの家庭用（高さ調整不可・ベッド用手すりは付けられない）' },
    { id: 'floor', label: '床・天井の状態', minutes: 10, scene: 'bedroom', hotspot: { x: 36, y: 4, w: 96, h: 24 }, kind: 'env', tags: ['ceiling', 'floor'],
      lines: [ME('床は平らなフローリング。天井は、枕元側の上に梁が通っている。足元側の天井は石膏ボードで、照明がある。扉の前とトイレの天井には下地がある。')],
      hint: [ME('（突っ張り型なら枕元側・扉の前・トイレは大丈夫。足元側は無理だ）')],
      memo: '床：平ら／天井：枕元側に梁、足元側は石膏ボード、扉前・トイレは下地あり' },
    { id: 'rug', label: '敷物', minutes: 10, scene: 'bedroom', hotspot: { x: 150, y: 140, w: 70, h: 26 }, kind: 'env', tags: ['cover'],
      lines: [ME('ベッドの足元側に、毛足の長い敷物。端がめくれていて滑りやすい。'), P('daughter', '母が足元が寒くないようにって、敷いているんです。')],
      hint: [ME('（つまずきの原因だ。ご家族と相談して片付けたい。片付けるなら、娘さんにも理由を説明しないと）')],
      memo: '敷物：足元側に毛足の長い敷物。端がめくれて滑りやすい' },
    { id: 'route', label: 'トイレまでの動線', minutes: 10, scene: 'hall', hotspot: { x: 60, y: 40, w: 200, h: 100 }, kind: 'route', tags: ['route'],
      lines: [ME('寝室の扉は重い開き戸。開けるとき、花子さんの体がふらついた。扉の手前には衣装ケースがあり、通路が狭い。廊下は約5mで、壁伝いに歩ける。'), P('daughter', '夜は廊下が暗くて……母が家具にぶつからないか心配なんです。', 'worry')],
      hint: [ME('（扉の横に支えが必要だ。衣装ケースは動かしたい）')],
      memo: '動線：重い開き戸でふらつく。扉手前に衣装ケース。廊下約5m' },
    { id: 'toiletChk', label: 'トイレ', minutes: 10, scene: 'toilet', hotspot: { x: 120, y: 70, w: 80, h: 80 }, kind: 'route', tags: [],
      lines: [ME('トイレには手すりがない。立ち上がるとき、便器のふたにつかまっている。')],
      hint: [ME('（トイレにも手すりがいる。突っ張り型か、便器を挟む置き型の手すりだな）')],
      memo: 'トイレ：手すりなし。便器のふたにつかまって立つ' },
  ],
  spots: [
    { id: 'head', scene: 'bedroom', label: 'A ベッド横（枕元側）', desc: '座った位置のすぐ横', x: 70, floor: 158 },
    { id: 'foot', scene: 'bedroom', label: 'B ベッド横（足元側）', desc: '敷物のそば', x: 190, floor: 158 },
    { id: 'door', scene: 'bedroom', label: 'C 寝室の扉の横', desc: '扉を開け閉めするところ', x: 242, floor: 150 },
    { id: 'hall', scene: 'hall', label: 'D 廊下', desc: 'トイレへ向かう途中', x: 160, floor: 152 },
    { id: 'toilet', scene: 'toilet', label: 'E トイレ（便器の横）', desc: '便座からの立ち座り', x: 206, floor: 152 },
  ],
  needs: [
    { id: 'standup', label: 'ベッドからの立ち上がり', core: true, issue: 'ベッドから立ち上がるのが、相変わらず大変です。', fix: '枕元側に手すりを置く' },
    { id: 'door', label: '扉の開け閉め', issue: '重い扉を開けるとき、体がふらついてしまうそうです。', fix: '扉の横に突っ張り型手すりを置く' },
    { id: 'toilet', label: 'トイレの立ち座り', issue: 'トイレで立ち上がるとき、便器のふたにつかまっていたそうです。', fix: 'トイレに手すりを置く' },
    { id: 'rug', label: '足元の敷物', issue: '足元の敷物に、夜中つまずきかけたそうです。', fix: '敷物を片付ける' },
    { id: 'case', label: '扉の手前の通路', issue: '夜、扉の手前の衣装ケースにぶつかりそうになったそうです。', fix: '衣装ケースを移動する' },
  ],
  adjustments: [
    { id: 'removeRug', label: '敷物を片付ける', desc: 'ご家族と相談し、足元の敷物を撤去する', unlockedBy: 'rug', covers: 'rug', familyRisk: true },
    { id: 'moveCase', label: '衣装ケースを移動する', desc: '扉の手前の通路を広げる', unlockedBy: 'route', covers: 'case' },
  ],
  fit: {
    head: {
      bar: { level: 'good', covers: 'standup', reason: '梁のある枕元側。座った位置のすぐ横で握れ、引いて立ち上がれる。' },
      tachi: { level: 'good', covers: 'standup', reason: '枕元側の、座った位置のすぐ横。体を引き寄せて立ち上がれる。' },
      kaijo: { level: 'poor', reason: '家庭用ベッドなので、ベッド用手すりは取り付けられない。' },
      walker: { level: 'poor', reason: '歩行車は立ち上がりの支えにすると動いてしまう。' },
      iewalk: { level: 'partial', reason: '室内用歩行器は立ち上がりの支えには不安定。' },
    },
    foot: {
      bar: { level: 'major', reason: '足元側の天井は石膏ボードのみ。突っ張りが効かず、外れて転倒する危険がある。' },
      tachi: { level: 'poor', reason: '足元側では、座った位置から手が届かず立ち上がりの支えにならない。据置型は枕元側に置く。',
        unless: { adjust: 'removeRug', level: 'major', reason: '足元側の敷物の上に据置型手すりを置いている。ベースがずれて転倒する危険がある。' } },
      walker: { level: 'poor', reason: '歩行車は立ち上がりの支えにすると動いてしまう。' },
    },
    door: {
      bar: { level: 'good', covers: 'door', reason: '扉を開け閉めするときに体を支えられる。' },
      tachi: { level: 'poor', reason: '扉の前にベースを置くと、開け閉めの邪魔になりつまずく。' },
      agari: { level: 'partial', reason: '握れるが、扉の開け閉めの邪魔になりやすい。' },
    },
    hall: {
      smoothIn: { level: 'partial', reason: '廊下は壁伝いに歩けるので、優先度は低い。' },
      bar: { level: 'partial', reason: '廊下は壁伝いに歩けるので、優先度は低い。' },
      walker: { level: 'poor', reason: '屋内の短い廊下では歩行車は邪魔になる。' },
      iewalk: { level: 'partial', reason: '伝い歩きできるので、歩行器までは必要ない。' },
    },
    toilet: {
      bar: { level: 'good', covers: 'toilet', reason: '便座からの立ち座りを縦の握りで支えられる。' },
      frame: { level: 'good', covers: 'toilet', reason: '便器を挟む手すりで、腕で押して立ち座りできる。' },
      tachi: { level: 'poor', reason: 'トイレが狭く、ベースを置くスペースがない。' },
    },
  },
  optionFit: {
    head: { wave: { ok: true, reason: '波形の握りで、高さを変えながら段階的に立ち上がれる。' }, d: { ok: false, reason: 'D型は横向きの支え。立ち上がりにはウェーブ型が合う。' } },
    door: { d: { ok: true, reason: 'D型の横向きの握りで、扉の開け閉めのとき体を支えやすい。' }, wave: { ok: false, reason: '扉の前では、横から支えるD型が合う。' } },
    toilet: { wave: { ok: true, reason: '便座からの立ち上がりを段階的に支えられる。' }, d: { ok: true, reason: '横向きの握りで、座るときの体の向きを支えやすい。' } },
    hall: { ren: { ok: true, reason: '連結バーで廊下の手すりを途切れなくできる。' } },
  },
  walk: [
    { scene: 'bedroom', x: 106 }, { scene: 'bedroom', x: 80, need: 'standup' }, { scene: 'bedroom', x: 186, need: 'rug' },
    { scene: 'bedroom', x: 232, need: 'case' }, { scene: 'bedroom', x: 270, need: 'door' },
    { scene: 'hall', x: 30 }, { scene: 'hall', x: 160, need: 'hall' }, { scene: 'hall', x: 290 },
    { scene: 'toilet', x: 60 }, { scene: 'toilet', x: 160, need: 'toilet' },
  ],
  layouts: [
    { id: 1, name: '基本の間取り', desc: '梁は枕元側。重い開き戸。' },
    { id: 2, name: '左右反対の間取り', desc: 'ベッドの向きと扉の位置が左右反対。', flip: true },
    { id: 3, name: '梁が足元側の間取り', desc: '枕元側の天井は石膏ボード。', beamFoot: true,
      fit: {
        head: {
          bar: { level: 'major', reason: 'この家は枕元側の天井が石膏ボードのみ。突っ張りが効かず、外れて転倒する危険がある。' },
          tachi: { level: 'good', covers: 'standup', reason: '天井を使わない据置型なので、枕元側に置ける。座った位置のすぐ横で立ち上がれる。' },
        },
        foot: {
          bar: { level: 'partial', reason: '梁はあるが、足元側では座った位置から手が届かない。' },
          tachi: { level: 'poor', reason: '足元側では、座った位置から手が届かない。据置型は枕元側に置く。',
            unless: { adjust: 'removeRug', level: 'major', reason: '敷物の上に据置型手すりを置いている。ベースがずれて転倒する危険がある。' } },
        },
      },
      checks: { floor: {
        lines: [ME('床は平らなフローリング。天井は、足元側の上に梁が通っている。枕元側の天井は石膏ボードで、照明がある。扉の前とトイレの天井には下地がある。')],
        hint: [ME('（この家では、枕元側に突っ張り型は使えない。枕元側に置くなら据置型だ）')],
        memo: '床：平ら／天井：足元側に梁、枕元側は石膏ボード、扉前・トイレは下地あり',
        hotspot: { x: 140, y: 4, w: 96, h: 24 } } } },
    { id: 4, name: '廊下が長い間取り', desc: 'トイレまで約8m。途中で休みたくなる。', longHall: true,
      addNeeds: [{ id: 'hall', label: '長い廊下の歩行', issue: '廊下の途中で、壁のない所に来ると足が止まってしまうそうです。', fix: '廊下に歩行用の手すりを置く' }],
      fit: { hall: {
        smoothIn: { level: 'good', covers: 'hall', reason: '途切れない横の手すりで、長い廊下も伝い歩きできる。' },
        bar: { level: 'partial', reason: '縦の手すり1本では、長い廊下の歩行は支えきれない。' },
      } },
      checks: { route: {
        lines: [ME('寝室の扉は重い開き戸。開けるとき体がふらついた。扉の手前に衣装ケースがある。廊下は約8mと長く、途中に壁のない所（収納の扉）がある。')],
        hint: [ME('（扉の横の支えに加えて、廊下にも途切れない手すりが欲しい）')],
        memo: '動線：重い開き戸でふらつく。衣装ケースあり。廊下約8mで途中に壁のない所' } } },
    { id: 5, name: '引き戸の間取り', desc: '寝室の出入口は軽い引き戸。', slidingDoor: true,
      removeNeeds: ['door'],
      fit: { door: { bar: { level: 'partial', reason: '軽い引き戸なので、扉の横の手すりの優先度は低い。' } } },
      checks: { route: {
        lines: [ME('寝室の出入口は軽い引き戸で、花子さんも楽に開けられた。手前に衣装ケースがあり、通路が狭い。廊下は約5mで、壁伝いに歩ける。')],
        hint: [ME('（引き戸なら扉の手すりはいらない。そのぶん、ほかを優先しよう）')],
        memo: '動線：軽い引き戸。手前に衣装ケース。廊下約5m' } } },
  ],
  referral: { type: 'sales' },
  greet: [P('daughter', 'お待ちしていました。どうぞ、母の部屋へ。'), P('sato', 'わざわざすみませんねえ。佐藤花子です。', 'smile')],
  thanks: [P('daughter', '聞いてください！ 昨日の夜、母がひとりでトイレに行けたんです。', 'smile'), P('sato', '手すりにつかまると、すっと立てるのよ。本当にありがとう。', 'smile')],
};

// ============================================================ 高木勇様（1週目・玄関の外の階段）

const TAKAGI: CaseDef = {
  id: 'takagi', week: 1, name: '高木 勇', age: 81, care: '要介護1', family: '奥様と二人暮らし', disease: 7,
  summary: 'パーキンソン病で、玄関の外の階段が怖くて外出できなくなっている。',
  goal: '近所の公園まで散歩に行きたい',
  speaker: 'takagi', familySpeaker: 'kazoku', home: 'takagiHome', scenes: ['entrance', 'genkan'], maxPlacements: 3,
  checks: [
    { id: 'hope', label: '本人の希望', minutes: 10, scene: 'entrance', hotspot: { x: 256, y: 64, w: 34, h: 34 }, kind: 'hope', tags: [],
      lines: [P('takagi', '前は毎朝、公園まで散歩していたんだ。また歩きたいんだがね……。', 'worry')],
      hint: [ME('（外に出るには、まず玄関の中の段差と外の階段だ）')],
      memo: '希望：近所の公園まで散歩したい' },
    { id: 'gait', label: '歩き方', minutes: 10, scene: 'entrance', hotspot: { x: 252, y: 100, w: 40, h: 56 }, kind: 'body', tags: ['body'],
      lines: [NA('勇さんの歩幅は小さく、階段の前で足がすくんで止まってしまった。'), P('takagi', '段の前に来ると、足が地面に貼りついたようになるんだ。', 'worry')],
      hint: [ME('（パーキンソン病のすくみ足だ。段の端に目印があると足が出やすいと聞く）')],
      memo: '歩き方：小刻み歩行。段の前で足がすくむ' },
    { id: 'steps', label: '外の階段', minutes: 10, scene: 'entrance', hotspot: { x: 110, y: 100, w: 100, h: 60 }, kind: 'env', tags: ['floor'],
      lines: [ME('玄関前に3段の階段。手すりはなく、段の端（段鼻）が同じ色で見分けにくい。各段は平らで、ベースを置ける。')],
      hint: [ME('（工事なしで置ける屋外用の手すりがいい。段の端に目印テープも貼りたい）')],
      memo: '外の階段：3段・手すりなし・段の端が見分けにくい・各段は平ら' },
    { id: 'genkan', label: '玄関の中', minutes: 10, scene: 'genkan', hotspot: { x: 120, y: 96, w: 90, h: 64 }, kind: 'route', tags: [],
      lines: [ME('上がりかまちの段差は約25cm。靴を履くとき、立ったままで体がふらついている。'), P('kazoku', '靴を履くときに転びそうで、見ていられないんです。', 'worry')],
      hint: [ME('（上がりかまちの横に手すり、靴を履くための腰かけもあるといい）')],
      memo: '玄関の中：上がりかまち約25cm。立ったまま靴を履いてふらつく' },
  ],
  spots: [
    { id: 'stepsL', scene: 'entrance', label: 'A 階段の左側', desc: '壁のない側', x: 96, floor: 158 },
    { id: 'stepsR', scene: 'entrance', label: 'B 階段の右側', desc: '花壇の側', x: 224, floor: 158 },
    { id: 'kamachi', scene: 'genkan', label: 'C 上がりかまちの横', desc: '玄関の段差', x: 136, floor: 154 },
    { id: 'doma', scene: 'genkan', label: 'D 玄関の土間', desc: '靴を脱ぎ履きする場所', x: 74, floor: 160 },
  ],
  needs: [
    { id: 'stairs', label: '外の階段の昇り降り', core: true, issue: '外の階段が怖くて、結局散歩に出られなかったそうです。', fix: '階段に屋外用の手すりを置く' },
    { id: 'kamachi', label: '上がりかまちの段差', issue: '玄関の上がりかまちで、ふらついたそうです。', fix: '上がりかまちの横に手すりを置く' },
    { id: 'cue', label: '段の端の見えにくさ', issue: '階段の前で足がすくんで、なかなか一歩目が出なかったそうです。', fix: '段の端に目印テープを貼る' },
    { id: 'shoe', label: '靴の脱ぎ履き', issue: '立ったまま靴を履こうとして、ふらついたそうです。', fix: '玄関に腰かけ用の椅子を置く' },
  ],
  adjustments: [
    { id: 'tape', label: '段の端に目印テープを貼る', desc: 'すくみ足の一歩目が出やすくなる', unlockedBy: 'steps', covers: 'cue' },
    { id: 'bench', label: '玄関に腰かけ用の椅子を置く', desc: '座って靴を脱ぎ履きできる', unlockedBy: 'genkan', covers: 'shoe', familyRisk: true },
  ],
  fit: {
    stepsL: {
      smoothOut: { level: 'good', covers: 'stairs', reason: '工事なしで階段に置ける手すり。壁のない側を握って昇り降りできる。' },
      agari: { level: 'partial', reason: '段差用の手すりは1段分の長さしかなく、3段の階段では途切れる。' },
      walker: { level: 'poor', reason: '歩行車は階段では使えない。' },
      stick: { level: 'partial', reason: 'すくみ足があると、杖だけでは階段は不安定。' },
      bar: { level: 'poor', reason: '屋外には天井がなく、突っ張り型は使えない。' },
    },
    stepsR: {
      smoothOut: { level: 'good', covers: 'stairs', reason: '工事なしで階段に置ける手すり。花壇側でも握って昇り降りできる。' },
      walker: { level: 'poor', reason: '歩行車は階段では使えない。' },
      bar: { level: 'poor', reason: '屋外には天井がなく、突っ張り型は使えない。' },
    },
    kamachi: {
      agari: { level: 'good', covers: 'kamachi', reason: '上がりかまちの横で、縦と横の握りを使って段差を昇り降りできる。' },
      bar: { level: 'partial', reason: '玄関の天井に下地がなく、突っ張りに不安がある。' },
      tachi: { level: 'poor', reason: 'ベースが大きく、狭い玄関では邪魔になる。' },
    },
    doma: {
      agari: { level: 'partial', reason: '土間の真ん中では、段差を昇るときに届かない。' },
      walker: { level: 'poor', reason: '玄関の中で歩行車は使えない。' },
    },
  },
  walk: [
    { scene: 'genkan', x: 250 }, { scene: 'genkan', x: 150, need: 'kamachi' }, { scene: 'genkan', x: 80, need: 'shoe' }, { scene: 'genkan', x: 30 },
    { scene: 'entrance', x: 160 }, { scene: 'entrance', x: 160, need: 'cue' }, { scene: 'entrance', x: 160, need: 'stairs' }, { scene: 'entrance', x: 280 },
  ],
  referral: { type: 'call', day: 3, cm: 'ito' },
  greet: [P('kazoku', 'よく来てくださいました。主人は玄関の前で待っています。'), P('takagi', '高木です。外に出るのが怖くなってしまってね。', 'worry')],
  thanks: [P('takagi', '今朝、久しぶりに公園まで歩いたよ。手すりがあると、足が前に出るんだ。', 'smile'), P('kazoku', '主人の笑顔、久しぶりに見ました。', 'smile')],
};

// ============================================================ 2週目のケース

const MATSUI: CaseDef = {
  id: 'matsui', week: 2, name: '松井 久子', age: 76, care: '要介護3', family: '娘さんと同居', disease: 8,
  summary: '脊髄小脳変性症で、ベッドからの起き上がりとトイレまでの歩行が不安定。',
  goal: 'ベッドから起きて、自分でトイレまで歩きたい',
  speaker: 'matsui', familySpeaker: 'daughter', home: 'matsuiHome', scenes: ['bedroom', 'hall'], maxPlacements: 3,
  checks: [
    { id: 'hope', label: '本人の希望', minutes: 10, scene: 'bedroom', hotspot: { x: 88, y: 70, w: 34, h: 28 }, kind: 'hope', tags: [],
      lines: [P('matsui', '朝、ひとりで起き上がれるようになりたいの。トイレにも自分で行きたい。', 'worry')], hint: [ME('（起き上がり・立ち上がり・歩行の3つを順番に見よう）')],
      memo: '希望：ひとりで起き上がり、自分でトイレへ' },
    { id: 'rise', label: '起き上がり動作', minutes: 10, scene: 'bedroom', hotspot: { x: 84, y: 102, w: 44, h: 30 }, kind: 'body', tags: ['body'],
      lines: [NA('久子さんは体をひねって起き上がろうとするが、上半身が左右に揺れて、なかなか起き上がれない。')],
      hint: [ME('（脊髄小脳変性症のふらつきだ。ベッドに付けるタイプの手すりで、握りながら起き上がれるといい）')],
      memo: '起き上がり：体が左右に揺れ、つかまる所がないと起き上がれない' },
    { id: 'bedchk', label: 'ベッド', minutes: 10, scene: 'bedroom', hotspot: { x: 134, y: 112, w: 60, h: 22 }, kind: 'env', tags: ['bed', 'floor'],
      lines: [ME('介護ベッドをレンタル中。ベッド用手すりを差し込める。今は高さが高すぎて、座ると足が床に届いていない。床は平ら。')],
      hint: [ME('（介護ベッドならベッド用手すりが使える。高さも、足が床につくように下げよう）')],
      memo: 'ベッド：介護ベッド（手すり取付可）。高さが高すぎて足が床に届かない' },
    { id: 'walk', label: '歩き方', minutes: 10, scene: 'hall', hotspot: { x: 60, y: 40, w: 200, h: 100 }, kind: 'body', tags: ['route'],
      lines: [NA('伝い歩きでも体が揺れる。杖をつくと、かえってふらついた。'), ME('トイレまでは廊下を約4m。床は平らで、敷物はない。')],
      hint: [ME('（杖では不安定。車輪のない室内用の歩行器なら、体を両手で支えられる）')],
      memo: '歩き方：伝い歩きでも揺れ、杖では不安定。トイレまで約4m' },
  ],
  spots: [
    { id: 'head', scene: 'bedroom', label: 'A ベッドの枕元側', desc: '起き上がる側', x: 70, floor: 158 },
    { id: 'foot', scene: 'bedroom', label: 'B ベッドの足元側', desc: '歩き出す側', x: 190, floor: 158 },
    { id: 'hall', scene: 'hall', label: 'C 廊下', desc: 'トイレへの途中', x: 160, floor: 152 },
  ],
  needs: [
    { id: 'rise', label: '起き上がり', core: true, issue: '朝、ひとりで起き上がれなかったそうです。', fix: '介護ベッドにベッド用手すりを付ける' },
    { id: 'walk', label: 'トイレまでの歩行', issue: 'トイレまで歩くとき、ふらついて壁にぶつかったそうです。', fix: '室内用の歩行器を用意する' },
    { id: 'height', label: 'ベッドの高さ', issue: 'ベッドが高く、足が床につかず立ち上がりが不安定だったそうです。', fix: 'ベッドの高さを足が床につく高さに合わせる' },
  ],
  adjustments: [
    { id: 'bedHeight', label: 'ベッドの高さを調整する', desc: '座ったとき足の裏が床につく高さにする', unlockedBy: 'bedchk', covers: 'height', familyRisk: true },
  ],
  fit: {
    head: {
      kaijo: { level: 'good', covers: 'rise', reason: '介護ベッドに付けた手すりを握って、揺れを抑えながら起き上がれる。' },
      tachi: { level: 'partial', reason: '立ち上がりは助かるが、寝た姿勢からの起き上がりには届かない。' },
      bar: { level: 'partial', reason: '立ち上がりは助かるが、寝た姿勢からの起き上がりには届きにくい。' },
    },
    foot: {
      iewalk: { level: 'good', covers: 'walk', reason: '立ち上がったらすぐ使える位置。車輪がないので勝手に動かず、揺れても両手で支えられる。' },
      walker: { level: 'poor', reason: '室内では歩行車は大きすぎ、車輪で前に進みすぎて危険。' },
      stick: { level: 'poor', reason: '体が左右に揺れるため、杖ではかえって不安定。' },
      kaijo: { level: 'poor', reason: 'ベッド用手すりは起き上がる側（枕元側）に付ける。' },
    },
    hall: {
      smoothIn: { level: 'partial', reason: '伝い歩きはできるが、揺れが大きく手すりだけでは不安。歩行器のほうが合う。' },
      iewalk: { level: 'partial', reason: '廊下に置いても、ベッドから廊下まで歩けない。ベッドのそばに置く。' },
    },
  },
  walk: [
    { scene: 'bedroom', x: 80, need: 'rise' }, { scene: 'bedroom', x: 106, need: 'height' }, { scene: 'bedroom', x: 190, need: 'walk' }, { scene: 'bedroom', x: 270 },
    { scene: 'hall', x: 30 }, { scene: 'hall', x: 290 },
  ],
  referral: { type: 'call', day: 1, cm: 'sasaki' },
  greet: [P('daughter', '母の部屋はこちらです。'), P('matsui', 'よろしくお願いします。', 'smile')],
  thanks: [P('matsui', '今朝、ひとりで起き上がれたの！ 歩行器でトイレにも行けたわ。', 'smile')],
};

const OKADA: CaseDef = {
  id: 'okada', week: 2, name: '岡田 茂', age: 80, care: '要介護2', family: 'ひとり暮らし', disease: 15,
  summary: '慢性閉塞性肺疾患（COPD）で、少し歩くと息切れする。ベランダの段差も高い。',
  goal: '自分で洗濯物をベランダに干したい',
  speaker: 'okada', familySpeaker: 'kazoku', home: 'okadaHome', scenes: ['hall', 'veranda'], maxPlacements: 3,
  checks: [
    { id: 'hope', label: '本人の希望', minutes: 10, scene: 'hall', hotspot: { x: 140, y: 60, w: 40, h: 40 }, kind: 'hope', tags: [],
      lines: [P('okada', 'ひとり暮らしだからね。洗濯物くらい、自分でベランダに干したいんだ。', 'worry')], hint: [ME('（部屋からベランダまでの道のりと、ベランダの段差を見よう）')],
      memo: '希望：自分で洗濯物をベランダに干したい' },
    { id: 'breath', label: '歩くときの様子', minutes: 10, scene: 'hall', hotspot: { x: 60, y: 100, w: 60, h: 50 }, kind: 'body', tags: ['body'],
      lines: [NA('茂さんは廊下を半分ほど歩いたところで立ち止まり、肩で息をした。'), P('okada', '少し歩くと、すぐ息が切れてね……。', 'worry')],
      hint: [ME('（COPDの息切れだ。つかまりながら歩けて、途中で休める場所があるといい）')],
      memo: '歩行：廊下の途中で息切れし、立ち止まる' },
    { id: 'hallchk', label: '廊下', minutes: 10, scene: 'hall', hotspot: { x: 180, y: 40, w: 100, h: 100 }, kind: 'route', tags: ['route'],
      lines: [ME('廊下は約8mと長い。途中に壁のない所（収納の扉）がある。床は平らで、幅は十分。')],
      hint: [ME('（横の歩行手すりを連結して、途切れないようにしたい）')],
      memo: '廊下：約8m。途中に壁のない所。床は平らで幅は十分' },
    { id: 'verandaChk', label: 'ベランダの出入口', minutes: 10, scene: 'veranda', hotspot: { x: 150, y: 60, w: 110, h: 90 }, kind: 'env', tags: ['floor'],
      lines: [ME('掃き出し窓からベランダまでは段差が約30cm。サッシのレールもあり、またぐときに体がふらつく。ベランダの床は平ら。')],
      hint: [ME('（踏み台で段差を2段に分けて、横に握る手すりも欲しい）')],
      memo: 'ベランダ：段差約30cm・サッシのレールあり。ベランダの床は平ら' },
  ],
  spots: [
    { id: 'hall', scene: 'hall', label: 'A 廊下', desc: '寝室からベランダのある部屋まで', x: 160, floor: 152 },
    { id: 'sash', scene: 'veranda', label: 'B 掃き出し窓の横（室内）', desc: '段差をまたぐところ', x: 136, floor: 152 },
    { id: 'veranda', scene: 'veranda', label: 'C ベランダ側の段差', desc: '段差の下', x: 206, floor: 160 },
  ],
  needs: [
    { id: 'hall', label: '長い廊下の歩行', core: true, issue: '廊下の途中で息が切れ、壁のない所でふらついたそうです。', fix: '廊下に歩行用の手すりを置き、連結する' },
    { id: 'step', label: 'ベランダの段差', issue: 'ベランダの段差が高く、洗濯物を持ったまま降りられなかったそうです。', fix: '段差に踏み台を置く' },
    { id: 'grip', label: '段差での支え', issue: '段差をまたぐとき、つかまる所がなくふらついたそうです。', fix: '掃き出し窓の横に手すりを置く' },
    { id: 'rest', label: '途中で休む場所', issue: '途中で休めず、息切れがひどくなったそうです。', fix: '廊下の途中に休憩用の椅子を置く' },
  ],
  adjustments: [
    { id: 'restChair', label: '廊下の途中に休憩用の椅子を置く', desc: '息が切れたら座って休める', unlockedBy: 'breath', covers: 'rest' },
  ],
  fit: {
    hall: {
      smoothIn: { level: 'good', covers: 'hall', reason: '途切れない横の手すりで、つかまりながら長い廊下を歩ける。', needOption: 'ren' },
      bar: { level: 'partial', reason: '縦の手すり1本では、長い廊下の歩行は支えきれない。' },
      walker: { level: 'partial', reason: '座面で休めるが、室内では大きすぎて取り回しにくい。' },
      iewalk: { level: 'partial', reason: '持ち上げて進むので、息切れしやすい人には負担が大きい。' },
    },
    sash: {
      agari: { level: 'good', covers: 'grip', reason: '段差の横で縦と横の握りを使い、またぐ動作を支えられる。' },
      bar: { level: 'partial', reason: '窓際の天井は下地が弱く、突っ張りに不安がある。' },
    },
    veranda: {
      fumidai: { level: 'good', covers: 'step', reason: '30cmの段差を2段に分けて、楽に昇り降りできる。' },
      agari: { level: 'partial', reason: '握れるが、段差そのものは高いまま。' },
    },
  },
  optionFit: {
    hall: { ren: { ok: true, reason: '連結バーで、壁のない所も途切れずに手すりをつなげられる。' } },
  },
  walk: [
    { scene: 'hall', x: 30 }, { scene: 'hall', x: 110, need: 'rest' }, { scene: 'hall', x: 200, need: 'hall' }, { scene: 'hall', x: 290 },
    { scene: 'veranda', x: 80 }, { scene: 'veranda', x: 140, need: 'grip' }, { scene: 'veranda', x: 206, need: 'step' }, { scene: 'veranda', x: 270 },
  ],
  referral: { type: 'call', day: 2, cm: 'yamamoto' },
  greet: [P('okada', 'やあ、よく来てくれたね。散らかってるけど、どうぞ。', 'smile')],
  thanks: [P('okada', '途中で休みながら、自分でベランダに洗濯物を干せたよ。気分がいいもんだ。', 'smile')],
};

const FUJII: CaseDef = {
  id: 'fujii', week: 2, name: '藤井 文子', age: 78, care: '要介護2', family: 'ご主人と二人暮らし', disease: 2,
  summary: '関節リウマチで指の関節が痛み、トイレの立ち座りに困っている。ご主人が介助することもある。',
  goal: '夫の手を借りずにトイレを済ませたい',
  speaker: 'fujii', familySpeaker: 'kazoku', home: 'fujiiHome', scenes: ['toilet'], maxPlacements: 2,
  checks: [
    { id: 'hope', label: '本人の希望', minutes: 10, scene: 'toilet', hotspot: { x: 20, y: 60, w: 50, h: 80 }, kind: 'hope', tags: [],
      lines: [P('fujii', 'トイレくらいは、夫の手を借りずに済ませたいの。', 'worry')], hint: [ME('（でも、体調の悪い日はご主人の介助も必要になる。両方を考えよう）')],
      memo: '希望：夫の手を借りずにトイレを済ませたい' },
    { id: 'hand', label: '手の状態', minutes: 10, scene: 'toilet', hotspot: { x: 130, y: 80, w: 60, h: 60 }, kind: 'body', tags: ['body'],
      lines: [NA('文子さんは手すり代わりの棚を握ろうとして、指の痛みで顔をしかめた。ひじをついて体を支えている。'), P('kazoku', '調子の悪い日は、わしが横から抱えて立たせるんだ。', 'worry')],
      hint: [ME('（関節リウマチで握れない。縦の棒を握るより、ひじや腕で押せる手すりがいい。介助するときは横のスペースもいる）')],
      memo: '手：指が痛く握れない。ひじで支える。調子の悪い日は夫が横から介助' },
    { id: 'toiletChk', label: 'トイレの広さ・天井', minutes: 10, scene: 'toilet', hotspot: { x: 200, y: 20, w: 100, h: 60 }, kind: 'env', tags: ['ceiling', 'floor'],
      lines: [ME('トイレは少し広め。便器の左側に人がひとり立てるスペースがある。天井に下地があり、床は平ら。')],
      hint: [ME('（左側は介助のスペース。そこに手すりを置くなら、跳ね上げられる横手すりがいい）')],
      memo: 'トイレ：左側に介助スペース。天井に下地あり。床は平ら' },
  ],
  spots: [
    { id: 'toiletL', scene: 'toilet', label: 'A 便器の左側', desc: '介助スペース側', x: 112, floor: 152 },
    { id: 'toilet', scene: 'toilet', label: 'B 便器の右側', desc: '壁側', x: 206, floor: 152 },
  ],
  needs: [
    { id: 'stand', label: 'トイレの立ち座り', core: true, issue: 'トイレで立ち上がれず、結局ご主人を呼んだそうです。', fix: '腕で押して立てる手すりを置く' },
    { id: 'care', label: 'ご主人の介助スペース', issue: '調子の悪い日、手すりが邪魔でご主人が横から介助できなかったそうです。', fix: '介助側は跳ね上げ式の手すりにする' },
  ],
  adjustments: [],
  fit: {
    toilet: {
      frame: { level: 'good', covers: 'stand', reason: 'ひじ掛けのように腕で押して立てる。指で握らなくてよい。' },
      bar: { level: 'partial', reason: '縦の棒を握る手すりは、指の痛む人には使いにくい。', needOption: 'd' },
    },
    toiletL: {
      bar: { level: 'good', covers: 'care', reason: '跳ね上げ式の横手すりなら、ふだんは腕で押して使い、介助のときは上げてスペースを作れる。', needOption: 'hane' },
      frame: { level: 'partial', reason: '置き型の手すりは両側がふさがり、ご主人が横から介助できない。' },
    },
  },
  optionFit: {
    toilet: { d: { ok: true, reason: '横向きの握りに腕をのせて押せる。' }, wave: { ok: false, reason: 'ウェーブ型は握る手すり。指の痛む人には合わない。' } },
    toiletL: { hane: { ok: true, reason: '跳ね上げ式なら、介助のときに上げてスペースを作れる。' } },
  },
  walk: [{ scene: 'toilet', x: 60 }, { scene: 'toilet', x: 160, need: 'stand' }, { scene: 'toilet', x: 110, need: 'care' }],
  referral: { type: 'call', day: 3, cm: 'takahashi' },
  greet: [P('kazoku', '女房のこと、よろしく頼みます。'), P('fujii', '藤井です。トイレのことで困っていて……。', 'worry')],
  thanks: [P('fujii', '腕で押せば、ひとりで立てたの。夫に頼まなくて済むのがうれしいわ。', 'smile'), P('kazoku', '調子の悪い日は、手すりを上げて手伝えるから安心だよ。', 'smile')],
};

const OONISHI: CaseDef = {
  id: 'oonishi', week: 2, name: '大西 誠', age: 72, care: '要介護2', family: '奥様と二人暮らし', disease: 13,
  summary: '脳梗塞の後遺症で右半身にまひがある。浴室での転倒が心配。',
  goal: '自分でお風呂に入りたい',
  speaker: 'oonishi', familySpeaker: 'kazoku', home: 'oonishiHome', scenes: ['bath'], maxPlacements: 4,
  checks: [
    { id: 'hope', label: '本人の希望', minutes: 10, scene: 'bath', hotspot: { x: 20, y: 60, w: 40, h: 80 }, kind: 'hope', tags: [],
      lines: [P('oonishi', '風呂くらい、自分で入りたいんだ。妻に洗ってもらうのは情けなくてな……。', 'worry')], hint: [ME('（洗い場での動作と、浴槽の出入りの両方を見よう）')],
      memo: '希望：自分でお風呂に入りたい' },
    { id: 'body', label: '体の状態', minutes: 10, scene: 'bath', hotspot: { x: 60, y: 90, w: 60, h: 60 }, kind: 'body', tags: ['body'],
      lines: [NA('誠さんの体は右に傾き、右手はほとんど使えない。左手で壁を探しながら歩いている。'), ME('風呂椅子が低く、座ると右に倒れそうになった。')],
      hint: [ME('（右半身のまひ。左手＝健側で支えられる位置に手すりを。椅子は高めで、ひじ掛けと背もたれがあるといい）')],
      memo: '体：右半身まひで右に傾く。左手は使える。低い風呂椅子で倒れそうになる' },
    { id: 'tub', label: '浴槽', minutes: 10, scene: 'bath', hotspot: { x: 180, y: 90, w: 120, h: 60 }, kind: 'env', tags: ['size'],
      lines: [ME('浴槽のふちの高さは床から約55cmと高い。浴槽の中も深い。ふちは手すりを取り付けられる厚さ。左側のふちが洗い場側。')],
      hint: [ME('（またぐには高すぎる。浴槽台で低くして、左手で握れる洗い場側のふちに手すりを）')],
      memo: '浴槽：ふちの高さ約55cm・深い。ふちに手すり取付可。左側のふちが洗い場側' },
    { id: 'floor', label: '浴室の床', minutes: 10, scene: 'bath', hotspot: { x: 20, y: 150, w: 150, h: 26 }, kind: 'env', tags: ['floor'],
      lines: [ME('床はタイルで、濡れるとかなり滑る。')], hint: [ME('（滑り止めマットが必要だ）')],
      memo: '床：タイルで濡れると滑る' },
  ],
  spots: [
    { id: 'wash', scene: 'bath', label: 'A 洗い場', desc: '体を洗う場所', x: 100, floor: 156 },
    { id: 'floor', scene: 'bath', label: 'B 洗い場の床', desc: '浴槽への通り道', x: 160, floor: 166 },
    { id: 'tub', scene: 'bath', label: 'C 浴槽の中', desc: '浴槽の底', x: 244, floor: 150 },
    { id: 'rimL', scene: 'bath', label: 'D 浴槽のふち（洗い場側・左手側）', desc: '左手で握れる', x: 186, floor: 104 },
    { id: 'rimR', scene: 'bath', label: 'E 浴槽のふち（奥・右手側）', desc: '右手側', x: 294, floor: 104 },
  ],
  needs: [
    { id: 'sit', label: '洗い場で座る', core: true, issue: '低い風呂椅子で体が右に傾き、洗っている途中で倒れそうになったそうです。', fix: 'ひじ掛けつきのシャワーチェアを使う' },
    { id: 'slip', label: '滑りやすい床', issue: '濡れたタイルの床で足が滑ったそうです。', fix: '滑り止めマットを敷く' },
    { id: 'tubStep', label: '深い浴槽', issue: '浴槽が深く、またぐのも中で立つのも大変だったそうです。', fix: '浴槽台を置く' },
    { id: 'grip', label: '浴槽をまたぐ動作', issue: '浴槽をまたぐとき、つかまる所がなくふらついたそうです。', fix: '左手で握れる位置に浴槽手すりを付ける' },
  ],
  adjustments: [],
  fit: {
    wash: {
      chair: { level: 'good', covers: 'sit', reason: '座面が高く、ひじ掛けと背もたれで右への傾きを支えられる。' },
      mat: { level: 'partial', reason: '滑り止めにはなるが、座る場所の問題は残る。' },
    },
    floor: {
      mat: { level: 'good', covers: 'slip', reason: '洗い場から浴槽までの通り道が滑りにくくなる。' },
      chair: { level: 'partial', reason: '通り道に椅子を置くと邪魔になる。' },
    },
    tub: {
      step: { level: 'good', covers: 'tubStep', reason: '浴槽の中に踏み台を置き、またぐ高さと深さを小さくできる。' },
      mat: { level: 'partial', reason: '滑り止めにはなるが、深さは変わらない。' },
    },
    rimL: {
      yokusou: { level: 'good', covers: 'grip', reason: '洗い場側のふちに付ければ、使える左手で握ってまたげる。' },
      bar: { level: 'poor', reason: '浴室は湿気が多く、突っ張り型は向かない。' },
    },
    rimR: {
      yokusou: { level: 'poor', reason: 'まひのある右手側では握れない。健側（左手）で握れる位置に付ける。' },
    },
  },
  walk: [
    { scene: 'bath', x: 30 }, { scene: 'bath', x: 100, need: 'sit' }, { scene: 'bath', x: 160, need: 'slip' }, { scene: 'bath', x: 186, need: 'grip' }, { scene: 'bath', x: 244, need: 'tubStep' },
  ],
  referral: { type: 'call', day: 4, cm: 'kobayashi' },
  greet: [P('kazoku', '主人がお風呂のことで悩んでいて……。'), P('oonishi', '大西です。よろしく。', 'normal')],
  thanks: [P('oonishi', 'ひとりで風呂に入れたよ。座って洗えるし、浴槽もまたげた。', 'smile'), P('kazoku', '見守るだけで済むようになって、私も助かります。', 'smile')],
};

export const CASES: Record<CaseId, CaseDef> = { sato: SATO, takagi: TAKAGI, matsui: MATSUI, okada: OKADA, fujii: FUJII, oonishi: OONISHI };
export const CASE_ORDER: CaseId[] = ['sato', 'takagi', 'matsui', 'okada', 'fujii', 'oonishi'];

export function casesOfWeek(week: number): CaseId[] {
  return CASE_ORDER.filter((id) => CASES[id].week === week);
}

/** 間取りのバリエーションを反映したケース定義 */
export interface ResolvedCase extends CaseDef {
  layout: CaseLayout | null;
}

export function resolveCase(id: CaseId, layoutId: number | null): ResolvedCase {
  const base = CASES[id];
  const layout = base.layouts?.find((l) => l.id === layoutId) ?? null;
  if (!layout) return { ...base, layout: null };
  let needs = base.needs.filter((n) => !layout.removeNeeds?.includes(n.id));
  if (layout.addNeeds) needs = [...needs, ...layout.addNeeds];
  const fit: CaseDef['fit'] = {};
  for (const [spot, rules] of Object.entries(base.fit)) fit[spot] = { ...rules, ...(layout.fit?.[spot] ?? {}) };
  for (const [spot, rules] of Object.entries(layout.fit ?? {})) if (!fit[spot]) fit[spot] = rules;
  const checks = base.checks.map((c) => ({ ...c, ...(layout.checks?.[c.id] ?? {}) }));
  return { ...base, needs, fit, checks, layout };
}

export const NOT_FIT_REASON = NOT_HERE;
