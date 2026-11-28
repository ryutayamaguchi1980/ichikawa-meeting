// ゲーム進行のルール（時間・営業・利用者対応・日の終了）
// UI からはこのクラスのメソッドだけを呼び、戻り値の会話（Line[]）を表示する。

import { type GameState, type ScreenId, type Proposal, newGame, saveGame, clamp, salesKey } from '../core/state';
import { DAY_END, DAY_START, LUNCH_LEN, LUNCH_FROM, LUNCH_DEADLINE, ADMIN_LEN, LAST_DAY, fmtTime } from '../core/time';
import { LOCATIONS, travelTime, type LocationId } from '../data/locations';
import { OFFICES, SALES_ACTIONS, SALES_LINES, REPEAT_LINES, REFERRAL_TRUST, repeatFactor, type OfficeId, type SalesActionId } from '../data/offices';
import { SATO_CHECKS, TANAKA_CHECKS, type Line, type SatoCheckId, type TanakaCheckId, type TanakaActionId } from '../data/clients';
import { judgeFit } from './evaluation';

export interface Toast {
  text: string;
  tone: 'up' | 'down' | 'info';
}

export interface ActionResult {
  lines: Line[];
  toasts: Toast[];
}

const ok = (lines: Line[] = [], toasts: Toast[] = []): ActionResult => ({ lines, toasts });

export class Game {
  s: GameState;
  constructor(s?: GameState) {
    this.s = s ?? newGame();
  }

  reset(): void {
    this.s = newGame();
    this.commit();
  }

  commit(): void {
    saveGame(this.s);
  }

  goto(screen: ScreenId): void {
    this.s.screen = screen;
    this.commit();
  }

  log(text: string): void {
    this.s.journal.push({ day: this.s.day, time: this.s.time, text });
    if (this.s.journal.length > 80) this.s.journal.shift();
  }

  // ------------------------------------------------------------ 時間

  /** その行動のあとに確保が必要な時間（店舗への戻り＋未実施の休憩・事務処理） */
  reserveAfter(dest: LocationId): number {
    const s = this.s;
    return travelTime(dest, 'store') + (s.adminDone ? 0 : ADMIN_LEN) + (s.lunchTaken ? 0 : LUNCH_LEN);
  }

  /** minutes 分の行動を dest で行えるか。できない場合は理由 */
  canSpend(minutes: number, dest: LocationId = this.s.location): string | null {
    const end = this.s.time + minutes + this.reserveAfter(dest);
    if (end > DAY_END) {
      const need: string[] = [];
      if (!this.s.lunchTaken) need.push('休憩');
      if (!this.s.adminDone) need.push('事務処理');
      return need.length
        ? `この行動をすると、${need.join('と')}の時間が確保できません。`
        : '今日はもう時間がありません。店舗に戻って業務を終えましょう。';
    }
    return null;
  }

  private spend(minutes: number): Line[] {
    this.s.time += minutes;
    const lines: Line[] = [];
    if (!this.s.lunchTaken && this.s.time >= LUNCH_DEADLINE) {
      this.s.lunchTaken = true;
      this.s.time += LUNCH_LEN;
      lines.push(
        { who: 'senior', text: '（電話）もしもし、お昼まだでしょう？ 休憩もちゃんと仕事のうちよ。一時間しっかり休んでね。' },
        { who: 'narration', text: `近くの公園で昼休憩をとった。（〜${fmtTime(this.s.time)}）` },
      );
      this.log('昼休憩（先輩に促されて）');
    }
    return lines;
  }

  canLunch(): boolean {
    return !this.s.lunchTaken && this.s.time >= LUNCH_FROM;
  }

  takeLunch(): ActionResult {
    this.s.lunchTaken = true;
    this.s.time += LUNCH_LEN;
    this.log('昼休憩');
    this.commit();
    return ok([{ who: 'narration', text: `お弁当を食べて、ひと息ついた。（〜${fmtTime(this.s.time)}）` }]);
  }

  // ------------------------------------------------------------ 移動

  destinations(): { id: LocationId; minutes: number; blocked: string | null }[] {
    const ids: LocationId[] = ['store', 'sakura', 'aozora', 'tanakaHome'];
    if (this.s.sato.referred) ids.push('satoHome');
    return ids
      .filter((id) => id !== this.s.location)
      .map((id) => {
        const m = travelTime(this.s.location, id);
        // 店舗へ戻るのは常に可能
        const blocked = id === 'store' ? null : this.canSpend(m, id);
        return { id, minutes: m, blocked };
      });
  }

  moveTo(dest: LocationId): ActionResult {
    const m = travelTime(this.s.location, dest);
    this.s.location = dest;
    const kind = LOCATIONS[dest].kind;
    this.s.screen = kind === 'store' ? 'store' : kind === 'office' ? 'office' : 'home';
    const lines = this.spend(m);
    this.log(`${LOCATIONS[dest].short}へ移動（${m}分）`);
    this.commit();
    return ok(lines);
  }

  // ------------------------------------------------------------ 営業

  salesTopics(office: OfficeId): { own: string[]; other: boolean } {
    const s = this.s;
    const own: string[] = [];
    if (office === 'aozora' && s.tanaka.done) own.push('tanaka-monitor');
    if (s.sato.referredBy === office) {
      if (s.sato.proposal) own.push('sato-install');
      if (s.sato.monitored) own.push('sato-monitor');
    }
    const other = !!s.sato.proposal && s.sato.referredBy !== office;
    return { own: own.filter((t) => !s.reported.includes(`${office}:${t}`)), other };
  }

  doSales(office: OfficeId, action: SalesActionId): ActionResult {
    const s = this.s;
    const def = OFFICES[office];
    const act = SALES_ACTIONS.find((a) => a.id === action)!;
    const key = salesKey(s.day, office, action);
    const sameDay = s.salesLog[key] ?? 0;
    let total = 0;
    for (let d = 1; d <= s.day; d++) total += s.salesLog[salesKey(d, office, action)] ?? 0;
    s.salesLog[key] = sameDay + 1;

    const lines: Line[] = [];
    const toasts: Toast[] = [];
    let gain = 0;
    const cm = def.cmSpeaker;

    if (action === 'report') {
      const topics = this.salesTopics(office);
      if (topics.own.length) {
        for (const t of topics.own) {
          s.reported.push(`${office}:${t}`);
          lines.push(...this.reportLines(office, t));
          let g = def.gains.report;
          if (t === 'tanaka-monitor') {
            const a = s.tanaka.actions;
            const good = a.includes('height') && a.includes('brake') && !a.includes('swap');
            if (!good) g = Math.round(g / 2);
          }
          if (t === 'sato-install' && office === 'sakura' && s.sato.proposal?.day === s.day) {
            g += 4;
            lines.push({ who: 'takahashi', text: 'その日のうちに報告をくれるなんて、さすがね！', face: 'smile' });
          }
          gain += g;
        }
      } else if (topics.other) {
        lines.push(
          { who: 'player', text: '先日、佐藤様のお宅で手すりを……' },
          { who: cm, text: 'ちょっと待って。うちの担当ではない利用者さんの話は、個人情報だから控えてね。', face: 'worry' },
          { who: 'player', text: '（しまった……。報告は担当のケアマネさんにしよう）' },
        );
        gain = -2;
      } else {
        lines.push(
          { who: 'player', text: '担当している利用者さんのご報告を……' },
          { who: cm, text: office === 'aozora' ? '報告は、伝える内容があってこそですよ。' : '今日は特に報告はなさそうね？' },
          { who: 'player', text: '（まずは利用者さんのところへ行って、報告できることを作ろう）' },
        );
      }
    } else if (action === 'consult') {
      const f = repeatFactor(sameDay, total);
      if (f === 0) {
        lines.push(...REPEAT_LINES[office]);
      } else if (!s.sato.referred && s.trust[office] >= REFERRAL_TRUST) {
        lines.push(...this.referralLines(office));
        s.sato.referred = true;
        s.sato.referredBy = office;
        s.sato.referredDay = s.day;
        gain = Math.round(def.gains.consult * f);
        toasts.push({ text: '新規依頼：佐藤花子様', tone: 'info' });
        this.log(`${def.name}から新規依頼（佐藤花子様）`);
      } else {
        lines.push(...this.consultLines(office, s.sato.referred));
        gain = Math.round(def.gains.consult * f);
        if (!s.sato.referred) lines.push({ who: 'player', text: '（もう少し信頼してもらえたら、相談の中身も変わってくるかもしれない）' });
      }
    } else {
      const f = repeatFactor(sameDay, total);
      if (f === 0) {
        lines.push(...REPEAT_LINES[office]);
      } else {
        lines.push(...SALES_LINES[office][action]);
        gain = Math.round(def.gains[action] * f);
        if (f < 1) lines.push({ who: 'player', text: '（前にも同じ話をしたからか、反応は控えめだ）' });
        if (office === 'sakura' && action === 'greet' && s.time < 10 * 60 + 30) {
          gain += 2;
          lines.push({ who: 'takahashi', text: '朝一番に来てくれるのは助かるわ。動きが早い人は好きよ。', face: 'smile' });
        }
      }
    }

    if (gain !== 0) {
      s.trust[office] = clamp(s.trust[office] + gain, 0, 100);
      toasts.push({ text: `${def.name}の信頼度 ${gain > 0 ? '+' : ''}${gain}`, tone: gain > 0 ? 'up' : 'down' });
    }
    this.log(`${def.name}：${act.label}`);
    lines.push(...this.spend(act.minutes));
    this.commit();
    return ok(lines, toasts);
  }

  private referralLines(office: OfficeId): Line[] {
    const cm = OFFICES[office].cmSpeaker;
    const intro: Line[] = office === 'sakura'
      ? [{ who: cm, text: '実はね、困ってるのよ。急ぎで見てほしい方がいて……すぐ動ける？' }]
      : [{ who: cm, text: 'ご相談があります。あなたの説明なら、きちんと考えてくれそうなので。' }];
    return [
      ...intro,
      { who: cm, text: '佐藤花子さん、82歳、要介護2。娘さんと同居されているの。' },
      { who: cm, text: '膝が痛くて、ベッドから立ち上がるのが大変みたい。一度お宅を見てきてもらえる？' },
      { who: 'player', text: 'はい！ ぜひ伺わせてください！' },
      { who: 'narration', text: '新規依頼を受けた！ 佐藤様宅（川沿いエリア）へ行けるようになった。' },
    ];
  }

  private consultLines(office: OfficeId, referred: boolean): Line[] {
    const cm = OFFICES[office].cmSpeaker;
    if (office === 'sakura') {
      return referred
        ? [{ who: cm, text: '退院直後の方は、とにかく早く環境を整えたいのよね。また頼むわ。' }]
        : [{ who: cm, text: '急ぎの依頼にすぐ対応してくれる業者さんって、なかなかいないのよねえ。' }];
    }
    return referred
      ? [{ who: cm, text: 'ご家族への説明まで丁寧な業者さんは信頼できます。覚えておいてくださいね。' }]
      : [{ who: cm, text: '提案の理由をきちんと説明してくれる方がいると、ケアプランも立てやすいんです。' }];
  }

  private reportLines(office: OfficeId, topic: string): Line[] {
    const cm = OFFICES[office].cmSpeaker;
    const s = this.s;
    if (topic === 'tanaka-monitor') {
      const a = s.tanaka.actions;
      const good = a.includes('height') && a.includes('brake') && !a.includes('swap');
      return good
        ? [
            { who: 'player', text: '田中様のモニタリングのご報告です。身体の変化に合わせてハンドルを調整し、ブレーキの練習もしました。' },
            { who: cm, text: '変化に気づいて、その場で対応してくれたんですね。とても助かります。', face: 'smile' },
          ]
        : [
            { who: 'player', text: '田中様のモニタリングのご報告です。' },
            { who: cm, text: 'ありがとうございます。……ただ、不安の原因まで解消できているか、もう少し詳しく知りたいですね。' },
          ];
    }
    if (topic === 'sato-install') {
      const p = s.sato.proposal;
      const fit = p ? judgeFit(p) : null;
      return [
        { who: 'player', text: '佐藤様の件、アセスメントのうえ福祉用具を試用設置しました。内容をご報告します。' },
        fit && fit.solvesStandup
          ? { who: cm, text: '立ち上がりの支えになる場所を選んだのね。モニタリングの結果も教えてね。', face: 'smile' }
          : { who: cm, text: 'なるほど……。本当に立ち上がりが楽になるか、モニタリングでしっかり見てきてね。' },
      ];
    }
    // sato-monitor
    const fit = s.sato.proposal ? judgeFit(s.sato.proposal) : null;
    return [
      { who: 'player', text: '佐藤様のモニタリング結果をご報告します。' },
      fit?.outcome === 'A'
        ? { who: cm, text: '花子さん、夜も自分でトイレに行けるようになったのね！ 本当にありがとう。', face: 'smile' }
        : { who: cm, text: '状況はわかりました。課題が残っているなら、一緒に考えていきましょう。' },
    ];
  }

  // ------------------------------------------------------------ 佐藤様宅

  satoMode(): 'assess' | 'waiting' | 'monitor' | 'after' {
    const st = this.s.sato;
    if (!st.proposal) return 'assess';
    if (st.monitored) return 'after';
    if (this.s.day >= LAST_DAY) return 'monitor';
    return 'waiting';
  }

  checkSato(id: SatoCheckId): ActionResult {
    const def = SATO_CHECKS.find((c) => c.id === id)!;
    const st = this.s.sato;
    const toasts: Toast[] = [];
    const lines: Line[] = [...def.lines];
    if (!st.checks.includes(id)) st.checks.push(id);
    if (st.firstAssessDay === null) {
      st.firstAssessDay = this.s.day;
      // 高橋ケアマネは対応スピードを重視：依頼当日の訪問で信頼度アップ
      if (st.referredBy === 'sakura' && st.referredDay === this.s.day) {
        this.s.trust.sakura = clamp(this.s.trust.sakura + 8, 0, 100);
        toasts.push({ text: 'さくら居宅の信頼度 +8（当日対応）', tone: 'up' });
      }
    }
    this.log(`佐藤様宅：${def.label}を確認`);
    lines.push(...this.spend(def.minutes));
    this.commit();
    return ok(lines, toasts);
  }

  installMinutes(): number {
    return this.s.sato.proposal ? 30 : 45;
  }

  install(p: Omit<Proposal, 'day'>): ActionResult {
    const st = this.s.sato;
    const minutes = this.installMinutes() + (p.explainFamily ? 10 : 0);
    const proposal: Proposal = { ...p, day: this.s.day };
    const isRe = !!st.proposal;
    st.proposal = proposal;
    if (!isRe) {
      st.initialProposal = proposal;
      st.initialChecks = [...st.checks];
    } else {
      st.reproposed = true;
    }
    this.log(isRe ? '佐藤様宅：再提案・設置' : '佐藤様宅：福祉用具を試用設置');
    const lines = this.spend(minutes);
    this.commit();
    return ok(lines);
  }

  monitorSato(): ActionResult {
    const st = this.s.sato;
    st.monitored = true;
    const fit = judgeFit(st.proposal!);
    st.initialOutcome = fit.outcome;
    this.log(`佐藤様宅：モニタリング（結果${fit.outcome}）`);
    const lines = this.spend(30);
    this.commit();
    return ok(lines);
  }

  // ------------------------------------------------------------ 田中様宅

  checkTanaka(id: TanakaCheckId): ActionResult {
    const def = TANAKA_CHECKS.find((c) => c.id === id)!;
    if (!this.s.tanaka.checks.includes(id)) this.s.tanaka.checks.push(id);
    this.log(`田中様宅：${def.label}`);
    const lines = [...def.lines, ...this.spend(def.minutes)];
    this.commit();
    return ok(lines);
  }

  respondTanaka(actions: TanakaActionId[]): ActionResult {
    const t = this.s.tanaka;
    t.actions = actions;
    t.done = true;
    t.doneDay = this.s.day;
    const has = (a: TanakaActionId) => actions.includes(a);
    const lines: Line[] = [];
    const toasts: Toast[] = [];
    if (has('height')) lines.push({ who: 'narration', text: 'ハンドルを今の姿勢に合わせて2段階下げた。' });
    if (has('brake')) lines.push({ who: 'narration', text: '下り坂を想定して、ブレーキを握るタイミングを一緒に練習した。' });
    if (has('swap')) lines.push({ who: 'tanaka', text: '交換？ こいつには愛着があるんだがなあ……。それに、壊れてはいないんだろう？', face: 'worry' });
    if (has('height') && has('brake') && !has('swap')) {
      lines.push({ who: 'tanaka', text: 'おお、腕が楽だ！ これなら坂道も怖くない。いやあ、ありがとう！', face: 'smile' });
      lines.push({ who: 'player', text: '（道具は同じでも、身体が変われば合わせ方も変わる。気づけてよかった）' });
    } else if (has('height') || has('brake')) {
      lines.push({ who: 'tanaka', text: 'うん、少しは良くなった気がするよ。', face: 'normal' });
      lines.push({ who: 'player', text: '（まだ不安が残っていそうだ……。原因をもっとよく見るべきだったかな）' });
    } else if (has('wait') || !actions.length) {
      lines.push({ who: 'tanaka', text: 'そうか……まあ、様子を見てみるよ。', face: 'worry' });
    }
    if (this.s.day > 2) {
      lines.push({ who: 'tanaka', text: 'もう少し早く来てくれると、ありがたかったがね。', face: 'worry' });
    }
    this.log('田中様宅：モニタリング対応');
    lines.push(...this.spend(20));
    this.commit();
    return ok(lines, toasts);
  }

  // ------------------------------------------------------------ 店舗

  canAdmin(): boolean {
    return !this.s.adminDone;
  }

  doAdmin(): ActionResult {
    this.s.adminDone = true;
    const lines = this.spend(ADMIN_LEN);
    this.log('事務処理（記録・計画書作成）');
    this.commit();
    return ok([{ who: 'narration', text: `訪問記録と計画書をまとめた。（〜${fmtTime(this.s.time)}）` }, ...lines]);
  }

  seniorHint(): Line[] {
    const s = this.s;
    const L = (text: string): Line => ({ who: 'senior', text });
    if (s.day === LAST_DAY && s.sato.proposal && !s.sato.monitored) return [L('今日は佐藤様のモニタリングの日よ。生活がどう変わったか、見てきてね。')];
    if (!s.tanaka.done && s.day <= 2) return [L('田中様のモニタリング、期限は2日目までよ。既存の利用者さんを後回しにしないでね。')];
    if (!s.sato.referred) {
      return [
        L('高橋さんは「早さ」、伊藤さんは「提案と報告」を大事にする人よ。'),
        L('信頼してもらえたら、困りごとの相談から依頼につながることもあるわ。'),
      ];
    }
    if (!s.sato.proposal) {
      return [
        L('佐藤様のお宅では、まず本人の希望を聞くこと。それから動作と住環境ね。'),
        L('手すりは、天井や床、敷物の状態で使えるものが変わるわ。確認を省いちゃだめよ。'),
      ];
    }
    const cm = s.sato.referredBy;
    if (cm && !s.reported.includes(`${cm}:sato-install`)) return [L(`設置したら、${OFFICES[cm].cm}への報告を忘れずにね。`)];
    if (s.sato.monitored && cm && !s.reported.includes(`${cm}:sato-monitor`)) return [L('モニタリングの結果も、ケアマネさんに伝えておきましょう。')];
    return [L('いい調子よ。困ったら、いつでも相談してね。')];
  }

  /** 1日を終える。翌日の冒頭で表示する会話を返す */
  endDay(): ActionResult {
    const s = this.s;
    const lines: Line[] = [];
    const toasts: Toast[] = [];
    if (!s.adminDone) {
      s.adminDone = true;
      s.time += ADMIN_LEN;
      lines.push({ who: 'narration', text: '退勤前に、事務処理を済ませた。' });
    }
    if (!s.lunchTaken) {
      lines.push({ who: 'senior', text: '今日はお昼休憩を取りそびれたでしょう？ 休むのも仕事のうちよ。' });
    }
    if (s.time > DAY_END) {
      s.overtime += s.time - DAY_END;
      lines.push({ who: 'senior', text: '少し残業になったわね。明日は時間配分も意識してみて。' });
    }
    // 1日目：依頼がなければ先輩から紹介（主要ストーリーは必ず体験できる）
    if (s.day === 1 && !s.sato.referred) {
      s.sato.referred = true;
      s.sato.referredBy = 'sakura';
      s.sato.viaSenior = true;
      s.sato.referredDay = 2;
      lines.push(
        { who: 'senior', text: 'おつかれさま。実はさくら居宅の高橋さんから、私に相談があったの。' },
        { who: 'senior', text: '佐藤花子さん、82歳。膝が痛くてベッドから立ち上がるのが大変みたい。あなたが担当してみて。' },
        { who: 'senior', text: '次は自分の力で依頼をもらえるように、ケアマネさんとの関係も作っていこうね。' },
        { who: 'narration', text: '先輩の紹介で、佐藤花子様を担当することになった。' },
      );
      toasts.push({ text: '先輩の紹介：佐藤花子様', tone: 'info' });
    }
    // 2日目：田中様のモニタリング放置
    if (s.day === 2 && !s.tanaka.done && !s.tanaka.neglected) {
      s.tanaka.neglected = true;
      s.trust.aozora = clamp(s.trust.aozora - 15, 0, 100);
      lines.push(
        { who: 'senior', text: '……田中様の奥様から電話があったわ。「歩行車で坂を下りるとき、怖い思いをした」って。' },
        { who: 'senior', text: '伊藤さんからも「モニタリングはまだですか」と連絡があったの。明日、必ず伺ってね。' },
      );
      toasts.push({ text: '青空居宅の信頼度 -15', tone: 'down' });
    }
    if (s.day >= LAST_DAY) {
      s.finished = true;
      s.screen = 'result';
      this.log('3日間の業務を終えた');
      this.commit();
      return ok(lines, toasts);
    }
    s.day += 1;
    s.time = DAY_START;
    s.lunchTaken = false;
    s.adminDone = false;
    s.location = 'store';
    s.screen = 'store';
    this.commit();
    return ok(lines, toasts);
  }
}
