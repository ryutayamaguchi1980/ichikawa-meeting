// 居宅介護支援事業所とケアマネジャー、営業行動の定義
// ※ 信頼度の増減値はゲームバランス用の仮設定です。

import type { Line, Speaker } from './clients';

export type OfficeId = 'sakura' | 'aozora';
export type SalesActionId = 'greet' | 'product' | 'report' | 'consult';

export interface OfficeDef {
  id: OfficeId;
  name: string;
  cm: string;
  cmSpeaker: Speaker;
  style: string;
  initialTrust: number;
  /** 各営業行動の基本獲得信頼度（初回） */
  gains: Record<SalesActionId, number>;
  greetLines: Line[];
}

export const SALES_ACTIONS: { id: SalesActionId; label: string; minutes: number; desc: string }[] = [
  { id: 'greet', label: '挨拶', minutes: 10, desc: '顔を覚えてもらう' },
  { id: 'product', label: '商品案内', minutes: 25, desc: '福祉用具の特徴を紹介' },
  { id: 'report', label: '利用者報告', minutes: 15, desc: '担当利用者の状況を伝える' },
  { id: 'consult', label: '困りごとの相談', minutes: 20, desc: 'ケアマネの悩みを聞く' },
];

export const OFFICES: Record<OfficeId, OfficeDef> = {
  sakura: {
    id: 'sakura',
    name: 'さくら居宅',
    cm: '高橋ケアマネジャー',
    cmSpeaker: 'takahashi',
    style: '対応スピードを重視',
    initialTrust: 20,
    gains: { greet: 8, product: 5, report: 6, consult: 8 },
    greetLines: [{ who: 'takahashi', text: 'はい、さくら居宅の高橋です。……あら、ひだまりさんの新人さん？' }],
  },
  aozora: {
    id: 'aozora',
    name: '青空居宅',
    cm: '伊藤ケアマネジャー',
    cmSpeaker: 'ito',
    style: '提案力と報告を重視',
    initialTrust: 15,
    gains: { greet: 4, product: 10, report: 12, consult: 7 },
    greetLines: [{ who: 'ito', text: '青空居宅の伊藤です。今日はどんなご用件でしょう？' }],
  },
};

/** 新規依頼が発生する信頼度のしきい値（仮） */
export const REFERRAL_TRUST = 32;

/** 同じ営業行動を繰り返したときの倍率（同日2回目以降は0、別日の2回目は半分、3回目以降は0） */
export function repeatFactor(sameDayCount: number, totalCount: number): number {
  if (sameDayCount > 0) return 0;
  if (totalCount === 0) return 1;
  if (totalCount === 1) return 0.5;
  return 0;
}

export const SALES_LINES: Record<OfficeId, Record<SalesActionId, Line[]>> = {
  sakura: {
    greet: [
      { who: 'player', text: 'ひだまり福祉用具の新人です。よろしくお願いします！' },
      { who: 'takahashi', text: '元気でいいわね。うちは急ぎの依頼が多いから、すぐ動いてくれると助かるの。', face: 'smile' },
    ],
    product: [
      { who: 'player', text: '工事のいらない手すりや、歩行車のご案内です。' },
      { who: 'takahashi', text: 'ふむふむ。パンフレットは置いていって。……で、すぐ持って来られるのよね？' },
    ],
    report: [],
    consult: [],
  },
  aozora: {
    greet: [
      { who: 'player', text: 'ひだまり福祉用具の新人です。よろしくお願いします。' },
      { who: 'ito', text: 'よろしくお願いします。挨拶も大切ですが、私は「何をしてくれたか」を見ています。' },
    ],
    product: [
      { who: 'player', text: '据置型手すりと突っ張り型手すりの違いをご説明させてください。' },
      { who: 'ito', text: '天井の条件で使い分けるわけですね。根拠がはっきりしていて、いい説明です。', face: 'smile' },
    ],
    report: [],
    consult: [],
  },
};

export const REPEAT_LINES: Record<OfficeId, Line[]> = {
  sakura: [{ who: 'takahashi', text: 'それはさっきも聞いたわよ。……忙しいから、また今度ね。' }],
  aozora: [{ who: 'ito', text: '同じお話は先ほど伺いました。次は新しい情報を期待していますね。' }],
};
