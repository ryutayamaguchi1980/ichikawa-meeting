// 店舗スタッフ（パナ・ビー・エム）と社内コミュニケーション
// ※ 信頼度の増減値はゲームバランス用の仮設定です。

import type { Line, Speaker } from './clients';

export type StaffId = 'kikuchi' | 'yamaguchi' | 'nakamura' | 'nishino';
export type StaffActionId = 'greet' | 'report' | 'consult' | 'help';

export interface StaffDef {
  id: StaffId;
  name: string;
  role: string;
  speaker: Speaker;
  style: string;
  initialTrust: number;
  /** 店舗の絵の中の立ち位置（x） */
  x: number;
  /** 事務処理を手伝ってくれるか */
  canHelp: boolean;
}

export const STAFF: Record<StaffId, StaffDef> = {
  kikuchi: { id: 'kikuchi', name: '菊池部長', role: '部長', speaker: 'kikuchi', style: '数字と時間管理に厳しい', initialTrust: 30, x: 64, canHelp: false },
  yamaguchi: { id: 'yamaguchi', name: '山口店長', role: '店長', speaker: 'yamaguchi', style: '報告・連絡・相談を大切にする', initialTrust: 35, x: 128, canHelp: false },
  nakamura: { id: 'nakamura', name: '中村先輩', role: '社員（教育係）', speaker: 'senior', style: 'あなたの教育係。何でも相談に乗る', initialTrust: 40, x: 192, canHelp: true },
  nishino: { id: 'nishino', name: '西野さん', role: '社員', speaker: 'nishino', style: '事務作業が得意な先輩', initialTrust: 25, x: 256, canHelp: true },
};

export const STAFF_ORDER: StaffId[] = ['kikuchi', 'yamaguchi', 'nakamura', 'nishino'];

export const STAFF_ACTIONS: { id: StaffActionId; label: string; minutes: number; desc: string }[] = [
  { id: 'greet', label: '声をかける', minutes: 5, desc: 'ちょっとした会話' },
  { id: 'report', label: '報告する', minutes: 10, desc: '利用者対応の報告（報連相）' },
  { id: 'consult', label: '相談する', minutes: 10, desc: 'アドバイスをもらう' },
  { id: 'help', label: '事務処理を手伝ってもらう', minutes: 0, desc: '事務処理が30分で済む' },
];

/** 事務処理を手伝ってもらえる社内信頼度（仮） */
export const HELP_TRUST = 45;
/** 残業したときの店長・部長の信頼度の低下（仮） */
export const OVERTIME_PENALTY = 6;
/** 残業してでも利用者にすぐ対応したときの、担当ケアマネの信頼度の上昇（仮） */
export const RUSH_BONUS = 5;
/** 利用者対応で残業してよい上限（20:00） */
export const HARD_END = 20 * 60;

export const STAFF_GREET: Record<StaffId, Line[]> = {
  kikuchi: [{ who: 'kikuchi', text: 'おう、新人。顔色はいいな。無理はするなよ。……時間の使い方は見ているからな。' }],
  yamaguchi: [{ who: 'yamaguchi', text: 'おつかれさま。困ったことがあったら、小さなことでも言ってね。', face: 'smile' }],
  nakamura: [{ who: 'senior', text: 'あら、声をかけてくれてありがとう。今日の調子はどう？', face: 'smile' }],
  nishino: [{ who: 'nishino', text: 'お、おつかれ。事務処理で詰まったら言ってくれよ。書類は得意なんだ。', face: 'smile' }],
};

export const STAFF_REPORT_NONE: Record<StaffId, Line> = {
  kikuchi: { who: 'kikuchi', text: '報告は結果が出てからでいい。まずは動いてこい。' },
  yamaguchi: { who: 'yamaguchi', text: 'まだ報告することはなさそうだね。動きがあったら教えてね。' },
  nakamura: { who: 'senior', text: '今のところ、新しい報告はないみたいね。' },
  nishino: { who: 'nishino', text: '特に変わったことはないんだな。了解。' },
};

export const STAFF_HELP_LINES: Record<StaffId, Line[]> = {
  kikuchi: [],
  yamaguchi: [],
  nakamura: [{ who: 'senior', text: '記録の下書き、私がまとめておくわ。あなたは確認だけしてくれればいいから。', face: 'smile' }],
  nishino: [{ who: 'nishino', text: '任せとけ。計画書の入力はこっちでやっておくよ。いつも報告してくれるお礼だ。', face: 'smile' }],
};
