// 朝礼・先輩の会話データ

import type { Line } from './clients';

/** 毎朝の朝礼（店長・部長・先輩） */
export const MORNING: Record<number, Line[]> = {
  1: [
    { who: 'narration', text: 'パナ・ビー・エムの朝礼がはじまった。' },
    { who: 'yamaguchi', text: 'おはようございます。今日から新人が外回りに出ます。みんなでフォローしていきましょう。', face: 'smile' },
    { who: 'kikuchi', text: '部長の菊池だ。うちの仕事はモノを売ることじゃない。利用者さんの生活を良くすることだ。それと、時間は守れ。', face: 'normal' },
    { who: 'senior', text: '教育係の中村です。よろしくね！', face: 'smile' },
    { who: 'senior', text: 'まずは居宅のケアマネさんに顔を覚えてもらいましょう。さくら居宅には2人、青空居宅には3人のケアマネさんがいるわ。' },
    { who: 'senior', text: '田中正雄様のモニタリングも入っているわ。歩行車の使い方に不安があるみたい。2日目までに伺ってね。' },
    { who: 'yamaguchi', text: '外で何かあったら、店に戻ったときに報告・相談してね。社内の連携が、いい仕事につながるから。' },
    { who: 'nishino', text: '事務処理が大変なときは声かけてくれよ。……まあ、普段から話してくれる人の頼みなら、だけどな。', face: 'smile' },
    { who: 'senior', text: '最後に、今日まわる予定を立ててから出かけましょう。' },
  ],
  2: [
    { who: 'narration', text: '2日目の朝礼。' },
    { who: 'yamaguchi', text: 'おはようございます。昨日はおつかれさま。今日も安全運転でいきましょう。', face: 'smile' },
    { who: 'kikuchi', text: '利用者対応で遅くなるのは仕方ない。だが、段取りで防げる残業はするな。', face: 'normal' },
    { who: 'senior', text: '今日の予定を立てましょう。田中様のモニタリング、期限は今日までよ。' },
  ],
  3: [
    { who: 'narration', text: '最終日の朝礼。' },
    { who: 'yamaguchi', text: 'おはようございます。今日は佐藤様のモニタリングの日だね。', face: 'smile' },
    { who: 'senior', text: '設置して終わりじゃない。使ってみて生活がどう変わったか、しっかり見てきて。' },
    { who: 'kikuchi', text: '終わったら、結果をきちんと報告すること。ケアマネにも、社内にもだ。' },
  ],
};
