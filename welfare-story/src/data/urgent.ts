// 突発の依頼（急ぎの電話）
// ※ 発生する日時・所要時間はゲーム用の仮設定です。ランダムではなく決まった時間に発生します。

import type { Line } from './clients';
import type { CmId } from './offices';

export type UrgentId = 'ogawa' | 'arai' | 'mori' | 'kato' | 'nomura' | 'ueda';

export interface UrgentDef {
  id: UrgentId;
  week: number;
  day: number;
  /** この時刻以降の行動のあとに電話がかかってくる */
  after: number;
  cm: CmId;
  title: string;
  minutes: number;
  lines: Line[];
  doneText: string;
}

export const URGENTS: UrgentDef[] = [
  {
    id: 'ogawa', week: 1, day: 4, after: 13 * 60, cm: 'takahashi', title: '小川様の車いすのブレーキ不良', minutes: 45,
    lines: [
      { who: 'narration', text: '……プルルル。携帯電話が鳴った。さくら居宅の高橋ケアマネからだ。' },
      { who: 'takahashi', text: 'もしもし、急ぎでごめんなさい！ お店でレンタルしている小川さんの車いす、ブレーキが効かなくなったって。' },
      { who: 'takahashi', text: 'ご家族が不安がっていて……今日中に見てもらえないかしら？', face: 'worry' },
    ],
    doneText: '小川様の車いすのブレーキを調整し、点検も済ませた。',
  },
  {
    id: 'arai', week: 1, day: 5, after: 11 * 60, cm: 'yamamoto', title: '新井様の介護ベッドのリモコン故障', minutes: 45,
    lines: [
      { who: 'narration', text: '……プルルル。青空居宅の山本ケアマネからの電話だ。' },
      { who: 'yamamoto', text: '新井さんの介護ベッドのリモコンが動かないそうなの。起き上がれなくて困っているって。今日中にお願いできる？', face: 'worry' },
    ],
    doneText: '新井様のベッドのリモコンを交換し、動作を確認した。',
  },
  {
    id: 'mori', week: 1, day: 5, after: 14 * 60, cm: 'sasaki', title: '森様の退院に合わせた歩行器の手配', minutes: 45,
    lines: [
      { who: 'narration', text: '……また電話だ。さくら居宅の佐々木ケアマネから。' },
      { who: 'sasaki', text: '明日退院する森さん、家の中で使う歩行器が必要なの。ご家族が今日しか家にいなくて……今日中に届けてもらえない？', face: 'worry' },
    ],
    doneText: '森様のお宅に歩行器を届け、ご家族に使い方を説明した。',
  },
  {
    id: 'kato', week: 2, day: 3, after: 13 * 60, cm: 'sasaki', title: '加藤様の歩行車のブレーキ調整', minutes: 45,
    lines: [
      { who: 'narration', text: '……プルルル。さくら居宅の佐々木ケアマネからの電話だ。' },
      { who: 'sasaki', text: '加藤さんの歩行車、ブレーキの効きが悪いって。坂の多い地域だから心配で……今日見てもらえる？', face: 'worry' },
    ],
    doneText: '加藤様の歩行車のブレーキを調整し、ご本人と一緒に動作を確認した。',
  },
  {
    id: 'nomura', week: 2, day: 5, after: 11 * 60, cm: 'ito', title: '野村様の手すりのぐらつき点検', minutes: 45,
    lines: [
      { who: 'narration', text: '……プルルル。青空居宅の伊藤ケアマネからだ。' },
      { who: 'ito', text: '野村さんの突っ張り型の手すりが、少しぐらつくそうです。転倒の前に点検をお願いできますか。', face: 'worry' },
    ],
    doneText: '野村様の手すりの突っ張りを締め直し、天井側の当て板も確認した。',
  },
  {
    id: 'ueda', week: 2, day: 5, after: 14 * 60, cm: 'takahashi', title: '上田様の退院に合わせた介護ベッドの搬入', minutes: 45,
    lines: [
      { who: 'narration', text: '……また電話だ。さくら居宅の高橋ケアマネ。' },
      { who: 'takahashi', text: '上田さんが急に明日退院になったの！ 今日中に介護ベッドを入れられないかしら？', face: 'worry' },
    ],
    doneText: '上田様のお宅に介護ベッドを搬入し、高さと手すりを調整した。',
  },
];
