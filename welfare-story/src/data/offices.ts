// 居宅介護支援事業所とケアマネジャー、営業行動の定義
// ※ 信頼度の増減値はゲームバランス用の仮設定です。

import type { Line, Speaker } from './clients';

export type OfficeId = 'sakura' | 'aozora';
export type CmId = 'takahashi' | 'sasaki' | 'ito' | 'yamamoto' | 'kobayashi';
export type SalesActionId = 'greet' | 'product' | 'report' | 'consult';

export interface CmDef {
  id: CmId;
  office: OfficeId;
  name: string;
  speaker: Speaker;
  style: string;
  initialTrust: number;
  /** 各営業行動の基本獲得信頼度（初回） */
  gains: Record<SalesActionId, number>;
  /** 事務所の絵の中の座席位置（x） */
  seatX: number;
}

export interface OfficeDef {
  id: OfficeId;
  name: string;
  cms: CmId[];
}

export const SALES_ACTIONS: { id: SalesActionId; label: string; minutes: number; desc: string }[] = [
  { id: 'greet', label: '挨拶', minutes: 10, desc: '顔を覚えてもらう' },
  { id: 'product', label: '商品案内', minutes: 20, desc: '福祉用具の特徴を紹介' },
  { id: 'report', label: '利用者報告', minutes: 15, desc: '担当利用者の状況を伝える' },
  { id: 'consult', label: '困りごとの相談', minutes: 20, desc: 'ケアマネの悩みを聞く' },
];

export const CMS: Record<CmId, CmDef> = {
  takahashi: {
    id: 'takahashi', office: 'sakura', name: '高橋ケアマネ', speaker: 'takahashi', style: '対応スピードを重視',
    initialTrust: 20, gains: { greet: 8, product: 5, report: 6, consult: 8 }, seatX: 120,
  },
  sasaki: {
    id: 'sasaki', office: 'sakura', name: '佐々木ケアマネ', speaker: 'sasaki', style: 'ご家族への配慮を重視',
    initialTrust: 12, gains: { greet: 5, product: 6, report: 8, consult: 8 }, seatX: 220,
  },
  ito: {
    id: 'ito', office: 'aozora', name: '伊藤ケアマネ', speaker: 'ito', style: '提案力と報告を重視',
    initialTrust: 15, gains: { greet: 4, product: 10, report: 12, consult: 7 }, seatX: 100,
  },
  yamamoto: {
    id: 'yamamoto', office: 'aozora', name: '山本ケアマネ', speaker: 'yamamoto', style: 'ベテラン。礼儀と継続を重視',
    initialTrust: 14, gains: { greet: 7, product: 4, report: 8, consult: 6 }, seatX: 180,
  },
  kobayashi: {
    id: 'kobayashi', office: 'aozora', name: '小林ケアマネ', speaker: 'kobayashi', style: '新人。相談に乗ってくれる人を重視',
    initialTrust: 10, gains: { greet: 5, product: 6, report: 6, consult: 10 }, seatX: 256,
  },
};

export const OFFICES: Record<OfficeId, OfficeDef> = {
  sakura: { id: 'sakura', name: 'さくら居宅', cms: ['takahashi', 'sasaki'] },
  aozora: { id: 'aozora', name: '青空居宅', cms: ['ito', 'yamamoto', 'kobayashi'] },
};

/** 佐藤様の新規依頼が発生する信頼度のしきい値（仮） */
export const REFERRAL_TRUST = 32;
/** 隣の席のケアマネから紹介が出る信頼度のしきい値（仮） */
export const NEIGHBOR_TRUST = 16;

/** 同じ営業行動を繰り返したときの倍率（同日2回目以降は0、別日の2回目は半分、3回目以降は0） */
export function repeatFactor(sameDayCount: number, totalCount: number): number {
  if (sameDayCount > 0) return 0;
  if (totalCount === 0) return 1;
  if (totalCount === 1) return 0.5;
  return 0;
}

export const GREET_LINES: Record<OfficeId, Line[]> = {
  sakura: [{ who: 'takahashi', text: 'はい、さくら居宅です。……あら、パナ・ビー・エムさんの新人さん？' }],
  aozora: [{ who: 'yamamoto', text: 'いらっしゃい。青空居宅です。今日はどなたにご用かしら？' }],
};

export const SALES_LINES: Record<CmId, Partial<Record<SalesActionId, Line[]>>> = {
  takahashi: {
    greet: [
      { who: 'player', text: 'パナ・ビー・エムの新人です。よろしくお願いします！' },
      { who: 'takahashi', text: '元気でいいわね。うちは急ぎの依頼が多いから、すぐ動いてくれると助かるの。', face: 'smile' },
    ],
    product: [
      { who: 'player', text: '工事のいらない手すりや、歩行車のご案内です。' },
      { who: 'takahashi', text: 'パンフレットは置いていって。……で、すぐ持って来られるのよね？' },
    ],
  },
  sasaki: {
    greet: [
      { who: 'player', text: 'パナ・ビー・エムの新人です。よろしくお願いします。' },
      { who: 'sasaki', text: '佐々木です。ご家族にも丁寧に説明してくれる業者さんだと、うれしいわ。', face: 'smile' },
    ],
    product: [
      { who: 'player', text: '手すりは、ご家族が掃除のときに動かしても戻しやすいものもあります。' },
      { who: 'sasaki', text: 'ご家族目線の説明ね。そういう話、もっと聞きたいわ。', face: 'smile' },
    ],
  },
  ito: {
    greet: [
      { who: 'player', text: 'パナ・ビー・エムの新人です。よろしくお願いします。' },
      { who: 'ito', text: 'よろしくお願いします。挨拶も大切ですが、私は「何をしてくれたか」を見ています。' },
    ],
    product: [
      { who: 'player', text: '据置型手すりと突っ張り型手すりの違いをご説明させてください。' },
      { who: 'ito', text: '天井の条件で使い分けるわけですね。根拠がはっきりしていて、いい説明です。', face: 'smile' },
    ],
  },
  yamamoto: {
    greet: [
      { who: 'player', text: 'はじめまして。パナ・ビー・エムの新人です。' },
      { who: 'yamamoto', text: 'きちんと挨拶に来てくれる人は信用できるわ。続けて顔を出してちょうだいね。', face: 'smile' },
    ],
    product: [
      { who: 'player', text: '新しい手すりのご案内です。' },
      { who: 'yamamoto', text: '商品の話はね、使った利用者さんの話と一緒に聞きたいの。' },
    ],
  },
  kobayashi: {
    greet: [
      { who: 'player', text: 'パナ・ビー・エムの新人です！' },
      { who: 'kobayashi', text: 'わあ、私も新人なんです。一緒に頑張りましょうね！', face: 'smile' },
    ],
    product: [
      { who: 'player', text: '手すりの種類と、選び方のポイントをまとめてきました。' },
      { who: 'kobayashi', text: '助かります！ 選び方、まだよくわからなくて……。', face: 'smile' },
    ],
  },
};

export const CONSULT_LINES: Record<CmId, Line[]> = {
  takahashi: [{ who: 'takahashi', text: '急ぎの依頼にすぐ対応してくれる業者さんって、なかなかいないのよねえ。' }],
  sasaki: [{ who: 'sasaki', text: 'ご家族が介護に疲れているケースが多くて……。道具で負担を減らせたらいいんだけど。' }],
  ito: [{ who: 'ito', text: '提案の理由をきちんと説明してくれる方がいると、ケアプランも立てやすいんです。' }],
  yamamoto: [{ who: 'yamamoto', text: '長く使ってもらうには、納品したあとのフォローが大事なのよ。' }],
  kobayashi: [{ who: 'kobayashi', text: '実は、どの手すりを勧めればいいか迷うことが多くて……。相談に乗ってもらえて助かります。', face: 'smile' }],
};

export const REPEAT_LINE = (cm: CmId): Line => ({ who: CMS[cm].speaker, text: 'そのお話は前にも伺いましたよ。次は新しい話を聞かせてくださいね。' });
