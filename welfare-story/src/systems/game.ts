// ゲーム進行のルール（時間・営業・訪問・店舗・日の終了）
// UI からはこのクラスのメソッドだけを呼び、戻り値の会話（Line[]）を表示する。

import { type GameState, type ScreenId, type Proposal, type Placement, type DailyReport, newGame, saveGame, clamp, salesKey, fmtYen, snapshot } from '../core/state';
import { STAFF, STAFF_ACTIONS, STAFF_GREET, STAFF_REPORT_NONE, STAFF_HELP_LINES, HELP_TRUST, OVERTIME_PENALTY, RUSH_BONUS, HARD_END, ACCOMPANY_FEE, type StaffId, type StaffActionId } from '../data/staff';
import { DAY_END, DAY_START, LUNCH_LEN, LUNCH_FROM, LUNCH_DEADLINE, ADMIN_LEN, LAST_DAY, fmtTime } from '../core/time';
import { LOCATIONS, travelTime, type LocationId } from '../data/locations';
import { CMS, OFFICES, SALES_ACTIONS, SALES_LINES, CONSULT_LINES, REPEAT_LINE, REFERRAL_TRUST, NEIGHBOR_TRUST, repeatFactor, type CmId, type OfficeId, type SalesActionId } from '../data/offices';
import {
  SATO_CHECKS, TANAKA_CHECKS, SUZUKI_CHECKS,
  type Line, type SatoCheckId, type TanakaCheckId, type TanakaActionId, type SuzukiCheckId, type SuzukiOptionId,
} from '../data/clients';
import { PRODUCTS, type ProductId } from '../data/products';
import { POSITIONS } from '../data/floorplan';
import { SHOP_ITEMS, BASE_DAILY_INCOME, type ShopItemId } from '../data/shop';
import { judgeFit, removableItems, tanakaGood, suzukiGood } from './evaluation';
import { URGENTS, type UrgentDef } from '../data/urgent';
import { OPTIONS } from '../data/products';
import { MAINTENANCE_FEE } from '../data/shop';

export interface Toast {
  text: string;
  tone: 'up' | 'down' | 'info';
}

export interface ActionResult {
  lines: Line[];
  toasts: Toast[];
  report?: DailyReport;
}

export type ClientKind = 'sato' | 'tanaka' | 'suzuki' | 'urgent';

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
    if (this.s.journal.length > 120) this.s.journal.shift();
  }

  private trustChange(cm: CmId, delta: number, toasts: Toast[], why = ''): void {
    if (!delta) return;
    this.s.trust[cm] = clamp(this.s.trust[cm] + delta, 0, 100);
    toasts.push({ text: `${CMS[cm].name}の信頼度 ${delta > 0 ? '+' : ''}${delta}${why}`, tone: delta > 0 ? 'up' : 'down' });
  }

  officeTrust(office: OfficeId): number {
    const ids = OFFICES[office].cms;
    return Math.round(ids.reduce((a, id) => a + this.s.trust[id], 0) / ids.length);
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

  /**
   * 利用者対応の可否。事務処理・休憩の時間が足りなくても、利用者対応は優先できる（残業になる）。
   * blocked: 20時を過ぎるため不可 / overtime: 見込みの残業時間（分）
   */
  clientCheck(minutes: number, dest: LocationId = this.s.location): { blocked: string | null; overtime: number } {
    if (this.s.time + minutes > HARD_END) return { blocked: '20時を過ぎてしまうため、今日はもう訪問できません。明日にしましょう。', overtime: 0 };
    const end = this.s.time + minutes + this.reserveAfter(dest);
    return { blocked: null, overtime: Math.max(0, end - DAY_END) };
  }

  /** 残業してでも利用者対応を優先した（担当ケアマネの信頼度が上がる。1日1回） */
  acceptRush(kind: ClientKind): Toast[] {
    const s = this.s;
    const toasts: Toast[] = [];
    if (s.rushDays.includes(s.day)) return toasts;
    s.rushDays.push(s.day);
    const u = this.nextUrgent(true);
    const cm: CmId | null = kind === 'sato' ? s.sato.referredBy : kind === 'tanaka' ? 'ito' : kind === 'suzuki' ? s.suzuki.referredBy : u ? u.cm : null;
    if (cm) this.trustChange(cm, RUSH_BONUS, toasts, '（即日対応）');
    this.log('利用者対応を優先（残業覚悟）');
    this.commit();
    return toasts;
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

  /** 研修テキストを持っていれば確認時間が短くなる */
  checkMinutes(base: number): number {
    return this.s.owned.includes('textbook') ? Math.max(5, base - 5) : base;
  }

  // ------------------------------------------------------------ 予定

  availablePlaces(): LocationId[] {
    const ids: LocationId[] = ['sakura', 'aozora', 'tanakaHome'];
    if (this.s.sato.referred) ids.push('satoHome');
    if (this.s.suzuki.referred) ids.push('suzukiHome');
    return ids;
  }

  setPlan(list: LocationId[]): void {
    this.s.plans[this.s.day] = list;
    this.s.planStep[this.s.day] = 0;
    this.log(list.length ? `今日の予定：${list.map((l) => LOCATIONS[l].short).join(' → ')}` : '予定を立てずに出発');
    this.commit();
  }

  todayPlan(): { list: LocationId[]; step: number } {
    return { list: this.s.plans[this.s.day] ?? [], step: this.s.planStep[this.s.day] ?? 0 };
  }

  // ------------------------------------------------------------ 移動

  destinations(): { id: LocationId; minutes: number; blocked: string | null }[] {
    const ids: LocationId[] = ['store', ...this.availablePlaces()];
    return ids
      .filter((id) => id !== this.s.location)
      .map((id) => {
        const m = travelTime(this.s.location, id);
        // 店舗へ戻るのは常に可能。利用者宅は残業になっても向かえる（20時まで）
        const blocked = id === 'store' ? null : LOCATIONS[id].kind === 'home' ? this.clientCheck(m, id).blocked : this.canSpend(m, id);
        return { id, minutes: m, blocked };
      });
  }

  moveTo(dest: LocationId): ActionResult {
    const s = this.s;
    const m = travelTime(s.location, dest);
    s.location = dest;
    const kind = LOCATIONS[dest].kind;
    s.screen = kind === 'store' ? 'store' : kind === 'office' ? 'office' : 'home';
    const lines: Line[] = [];
    const toasts: Toast[] = [];
    const vk = `${s.day}:${dest}`;
    s.visits[vk] = (s.visits[vk] ?? 0) + 1;
    // 予定どおりに動けているか
    const plan = this.todayPlan();
    if (plan.list[plan.step] === dest) {
      s.planStep[s.day] = plan.step + 1;
      if (s.planStep[s.day] === plan.list.length) {
        toasts.push({ text: '今日の予定をすべて回った！', tone: 'info' });
      }
    }
    // 同じ居宅に何度も行くと、段取りが悪いと思われる
    if (kind === 'office' && s.visits[vk] >= 3) {
      const office = dest as OfficeId;
      s.dandori = clamp(s.dandori - 5, 0, 100);
      for (const cm of OFFICES[office].cms) this.trustChange(cm, -3, toasts);
      lines.push({ who: CMS[OFFICES[office].cms[0]].speaker, text: '今日はもう何度目かしら……？ 用件はまとめて来てもらえると助かるわ。', face: 'worry' });
      toasts.push({ text: '段取り評価 -5', tone: 'down' });
    }
    lines.push(...this.spend(m));
    this.log(`${LOCATIONS[dest].short}へ移動（${m}分）`);
    this.commit();
    return ok(lines, toasts);
  }

  // ------------------------------------------------------------ 営業

  /** そのケアマネに報告できる話題（まだ報告していないもの） */
  salesTopics(cm: CmId): { own: string[]; other: boolean } {
    const s = this.s;
    const own: string[] = [];
    if (cm === 'ito' && s.tanaka.done) own.push('tanaka-monitor');
    if (s.sato.referredBy === cm) {
      if (s.sato.proposal) own.push('sato-install');
      if (s.sato.monitored) own.push('sato-monitor');
    }
    if (s.suzuki.referredBy === cm && s.suzuki.done) own.push('suzuki-deliver');
    const other = (!!s.sato.proposal && s.sato.referredBy !== cm) || (s.suzuki.done && s.suzuki.referredBy !== cm);
    return { own: own.filter((t) => !s.reported.includes(`${cm}:${t}`)), other };
  }

  private topicGood(t: string): boolean {
    const s = this.s;
    if (t === 'tanaka-monitor') return tanakaGood(s);
    if (t === 'sato-install') return !!s.sato.proposal && judgeFit(s.sato.proposal).solvesStandup;
    if (t === 'sato-monitor') return !!s.sato.proposal && judgeFit(s.sato.proposal).outcome === 'A';
    if (t === 'suzuki-deliver') return suzukiGood(s);
    return false;
  }

  private topicDay(t: string): number | null {
    const s = this.s;
    if (t === 'tanaka-monitor') return s.tanaka.doneDay;
    if (t === 'sato-install') return s.sato.proposal?.day ?? null;
    if (t === 'suzuki-deliver') return s.suzuki.doneDay;
    return null;
  }

  doSales(cm: CmId, action: SalesActionId): ActionResult {
    const s = this.s;
    const def = CMS[cm];
    const act = SALES_ACTIONS.find((a) => a.id === action)!;
    const key = salesKey(s.day, cm, action);
    const sameDay = s.salesLog[key] ?? 0;
    let total = 0;
    for (let d = 1; d <= s.day; d++) total += s.salesLog[salesKey(d, cm, action)] ?? 0;
    s.salesLog[key] = sameDay + 1;

    const lines: Line[] = [];
    const toasts: Toast[] = [];
    let gain = 0;
    const who = def.speaker;

    if (action === 'report') {
      const topics = this.salesTopics(cm);
      if (topics.own.length) {
        let anyGood = false;
        for (const t of topics.own) {
          s.reported.push(`${cm}:${t}`);
          lines.push(...this.reportLines(cm, t));
          const good = this.topicGood(t);
          anyGood ||= good;
          let g = good ? def.gains.report : Math.round(def.gains.report / 2);
          if (this.topicDay(t) === s.day) {
            g += 4;
            lines.push({ who, text: 'その日のうちに報告をくれるなんて、助かるわ！', face: 'smile' });
          }
          gain += g;
        }
        if (anyGood) lines.push(...this.neighborHeard(cm, toasts));
      } else if (topics.other) {
        lines.push(
          { who: 'player', text: '先日、別の利用者様のお宅で……' },
          { who, text: 'ちょっと待って。私の担当ではない利用者さんの話は、個人情報だから控えてね。', face: 'worry' },
          { who: 'player', text: '（しまった……。報告は担当のケアマネさんにしよう）' },
        );
        gain = -2;
      } else {
        lines.push(
          { who: 'player', text: '担当している利用者さんのご報告を……' },
          { who, text: '報告は、伝える内容があってこそですよ。' },
          { who: 'player', text: '（まずは利用者さんのところへ行って、報告できることを作ろう）' },
        );
      }
    } else if (action === 'consult') {
      const f = repeatFactor(sameDay, total);
      if (f === 0) {
        lines.push(REPEAT_LINE(cm));
      } else if (!s.sato.referred && s.trust[cm] >= REFERRAL_TRUST) {
        lines.push(...this.referralLines(cm));
        s.sato.referred = true;
        s.sato.referredBy = cm;
        s.sato.referredDay = s.day;
        gain = Math.round(def.gains.consult * f);
        toasts.push({ text: '新規依頼：佐藤花子様', tone: 'info' });
        this.log(`${def.name}から新規依頼（佐藤花子様）`);
      } else {
        lines.push(...CONSULT_LINES[cm]);
        gain = Math.round(def.gains.consult * f);
        if (!s.sato.referred) lines.push({ who: 'player', text: '（もう少し信頼してもらえたら、相談の中身も変わってくるかもしれない）' });
      }
    } else {
      const f = repeatFactor(sameDay, total);
      if (f === 0) {
        lines.push(REPEAT_LINE(cm));
      } else {
        lines.push(...(SALES_LINES[cm][action] ?? []));
        gain = Math.round(def.gains[action] * f);
        if (action === 'product' && s.owned.includes('pamphlet')) {
          gain += 3;
          lines.push({ who, text: 'このパンフレット、写真が多くてわかりやすいわね。', face: 'smile' });
        }
        if (f < 1) lines.push({ who: 'player', text: '（前にも同じ話をしたからか、反応は控えめだ）' });
        if (cm === 'takahashi' && action === 'greet' && s.time < 10 * 60 + 30) {
          gain += 2;
          lines.push({ who, text: '朝一番に来てくれるのは助かるわ。動きが早い人は好きよ。', face: 'smile' });
        }
      }
    }

    this.trustChange(cm, gain, toasts);
    this.log(`${def.name}：${act.label}`);
    lines.push(...this.spend(act.minutes));
    this.commit();
    return ok(lines, toasts);
  }

  /** 良い報告を、隣の席のケアマネも聞いている */
  private neighborHeard(cm: CmId, toasts: Toast[]): Line[] {
    const s = this.s;
    const lines: Line[] = [];
    const neighbors = OFFICES[CMS[cm].office].cms.filter((id) => id !== cm);
    for (const n of neighbors) this.trustChange(n, 3, toasts, '（隣で聞いていた）');
    if (s.suzuki.referred) return lines;
    const nb = neighbors.find((n) => s.trust[n] >= NEIGHBOR_TRUST);
    if (!nb) return lines;
    const w = CMS[nb].speaker;
    s.suzuki.referred = true;
    s.suzuki.referredBy = nb;
    s.suzuki.referredDay = s.day;
    toasts.push({ text: `紹介：鈴木和子様（${CMS[nb].name}）`, tone: 'info' });
    this.log(`${CMS[nb].name}から紹介（鈴木和子様）`);
    lines.push(
      { who: w, text: 'ねえ、今の報告、隣で聞いていたんだけど……。', face: 'smile' },
      { who: w, text: '私の担当の鈴木和子さん、先月退院したばかりで外出を怖がっているの。一度見てもらえないかしら？' },
      { who: 'player', text: 'はい、ぜひ伺わせてください！' },
      { who: 'narration', text: 'お隣のケアマネから紹介を受けた！ 鈴木様宅（川沿いエリア）へ行けるようになった。' },
    );
    return lines;
  }

  private referralLines(cm: CmId): Line[] {
    const who = CMS[cm].speaker;
    return [
      { who, text: '実はね、相談したい方がいるの。あなたなら丁寧に見てくれそうだから。' },
      { who, text: '佐藤花子さん、82歳、要介護2。娘さんと同居されているの。' },
      { who, text: '膝が痛くて、ベッドから立ち上がるのが大変みたい。一度お宅を見てきてもらえる？' },
      { who: 'player', text: 'はい！ ぜひ伺わせてください！' },
      { who: 'narration', text: '新規依頼を受けた！ 佐藤様宅（川沿いエリア）へ行けるようになった。' },
    ];
  }

  private reportLines(cm: CmId, topic: string): Line[] {
    const who = CMS[cm].speaker;
    const good = this.topicGood(topic);
    if (topic === 'tanaka-monitor') {
      return good
        ? [
            { who: 'player', text: '田中様のモニタリングのご報告です。身体の変化に合わせてハンドルを調整し、ブレーキの練習もしました。' },
            { who, text: '変化に気づいて、その場で対応してくれたんですね。とても助かります。', face: 'smile' },
          ]
        : [
            { who: 'player', text: '田中様のモニタリングのご報告です。' },
            { who, text: 'ありがとうございます。……ただ、不安の原因まで解消できているか、もう少し詳しく知りたいですね。' },
          ];
    }
    if (topic === 'sato-install') {
      const p = this.s.sato.proposal!;
      return [
        { who: 'player', text: `佐藤様の件、アセスメントのうえ手すりなどを${p.placements.length}か所に試用設置しました。` },
        good
          ? { who, text: '座る位置のすぐ横に手すりを置いたのね。モニタリングの結果も教えてね。', face: 'smile' }
          : { who, text: 'なるほど……。本当に立ち上がりが楽になるか、モニタリングでしっかり見てきてね。' },
      ];
    }
    if (topic === 'suzuki-deliver') {
      return [
        { who: 'player', text: '鈴木様に歩行のための福祉用具をお届けしました。' },
        good
          ? { who, text: '高さ合わせと練習までしてくれたの？ 和子さん、明日から買い物に行けるって喜んでたわ。', face: 'smile' }
          : { who, text: 'ありがとう。……使いこなせているか、少し心配ね。' },
      ];
    }
    return [
      { who: 'player', text: '佐藤様のモニタリング結果をご報告します。' },
      good
        ? { who, text: '花子さん、夜も自分でトイレに行けるようになったのね！ 本当にありがとう。', face: 'smile' }
        : { who, text: '状況はわかりました。課題が残っているなら、一緒に考えていきましょう。' },
    ];
  }

  // ------------------------------------------------------------ 佐藤様宅

  satoMode(): 'assess' | 'waiting' | 'monitor' | 'after' {
    const st = this.s.sato;
    if (!st.proposal) return 'assess';
    if (st.monitored) return 'after';
    // 設置から2日たつか、最終日になったらモニタリング
    if (this.s.day >= LAST_DAY || this.s.day - st.proposal.day >= 2) return 'monitor';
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
      if (st.referredBy === 'takahashi' && st.referredDay === this.s.day) this.trustChange('takahashi', 8, toasts, '（当日対応）');
    }
    this.log(`佐藤様宅：${def.label}を確認`);
    lines.push(...this.spend(this.checkMinutes(def.minutes)));
    this.commit();
    return ok(lines, toasts);
  }

  installMinutes(count: number): number {
    const base = (this.s.sato.proposal ? 15 : 20) + count * 10;
    return this.accompanied() ? Math.max(15, base - 15) : base;
  }

  /** 今日、西野さんが同行しているか */
  accompanied(): boolean {
    return this.s.accompanyDays.includes(this.s.day);
  }

  private setSatoRentals(placements: Placement[]): void {
    this.s.rentals = this.s.rentals.filter((r) => r.client !== 'sato');
    for (const pl of placements) {
      this.s.rentals.push({
        client: 'sato',
        product: pl.product,
        option: pl.option,
        label: `佐藤様（${PRODUCTS[pl.product].name}${pl.option ? `＋${OPTIONS[pl.option].name}` : ''}・${POSITIONS[pl.position].label.slice(2)}）`,
      });
    }
  }

  install(p: Omit<Proposal, 'day'>): ActionResult {
    const st = this.s.sato;
    const minutes = this.installMinutes(p.placements.length) + (p.explainFamily ? 10 : 0);
    const proposal: Proposal = { ...p, day: this.s.day };
    const isRe = !!st.proposal;
    st.proposal = proposal;
    if (!isRe) {
      st.initialProposal = proposal;
      st.initialChecks = [...st.checks];
    } else {
      st.reproposed = true;
    }
    this.setSatoRentals(p.placements);
    // 付属手すりの部品代
    const parts = p.placements.reduce((a, pl) => a + (pl.option ? OPTIONS[pl.option].price : 0), 0);
    const toasts: Toast[] = [];
    if (parts) {
      this.s.money -= parts;
      this.s.spent += parts;
      toasts.push({ text: `付属手すりの部品代 -${fmtYen(parts)}`, tone: 'down' });
    }
    this.log(isRe ? '佐藤様宅：再提案・設置' : '佐藤様宅：福祉用具を試用設置');
    const lines = this.spend(minutes);
    this.commit();
    return ok(lines, toasts);
  }

  monitorSato(): ActionResult {
    const st = this.s.sato;
    st.monitored = true;
    const fit = judgeFit(st.proposal!);
    st.initialOutcome = fit.outcome;
    this.log(`佐藤様宅：モニタリング（結果${fit.outcome}）`);
    const lines = this.spend(30);
    // 使えない・危険な手すりは引き上げる（レンタル収入もなくなる）
    const remove = removableItems(fit);
    const toasts: Toast[] = [];
    if (remove.length) {
      const keep = st.proposal!.placements.filter((pl) => !remove.some((r) => r.placement === pl));
      this.setSatoRentals(keep);
      const fee = remove.length * MAINTENANCE_FEE;
      this.s.money -= fee;
      this.s.spent += fee;
      this.s.maintenancePaid += fee;
      lines.push({ who: 'narration', text: `使えなかった手すり（${remove.length}点）を引き上げた。レンタル収入がなくなり、消毒・点検費${fmtYen(fee)}もかかった。` });
      toasts.push({ text: `レンタル引き上げ ${remove.length}点・消毒点検費 -${fmtYen(fee)}`, tone: 'down' });
    }
    this.commit();
    return ok(lines, toasts);
  }

  // ------------------------------------------------------------ 田中様宅

  checkTanaka(id: TanakaCheckId): ActionResult {
    const def = TANAKA_CHECKS.find((c) => c.id === id)!;
    if (!this.s.tanaka.checks.includes(id)) this.s.tanaka.checks.push(id);
    this.log(`田中様宅：${def.label}`);
    const lines = [...def.lines, ...this.spend(this.checkMinutes(def.minutes))];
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
    if (has('height')) lines.push({ who: 'narration', text: 'ハンドルを今の姿勢に合わせて2段階下げた。' });
    if (has('brake')) lines.push({ who: 'narration', text: '下り坂を想定して、ブレーキを握るタイミングを一緒に練習した。' });
    if (has('swap')) lines.push({ who: 'tanaka', text: '交換？ こいつには愛着があるんだがなあ……。それに、壊れてはいないんだろう？', face: 'worry' });
    if (tanakaGood(this.s)) {
      lines.push({ who: 'tanaka', text: 'おお、腕が楽だ！ これなら坂道も怖くない。いやあ、ありがとう！', face: 'smile' });
      lines.push({ who: 'player', text: '（道具は同じでも、身体が変われば合わせ方も変わる。気づけてよかった）' });
    } else if (has('height') || has('brake')) {
      lines.push({ who: 'tanaka', text: 'うん、少しは良くなった気がするよ。', face: 'normal' });
      lines.push({ who: 'player', text: '（まだ不安が残っていそうだ……。原因をもっとよく見るべきだったかな）' });
    } else {
      lines.push({ who: 'tanaka', text: 'そうか……まあ、様子を見てみるよ。', face: 'worry' });
    }
    if (this.s.day > 2) lines.push({ who: 'tanaka', text: 'もう少し早く来てくれると、ありがたかったがね。', face: 'worry' });
    if (!this.s.rentals.some((r) => r.client === 'tanaka')) {
      this.s.rentals.push({ client: 'tanaka', product: 'walker', label: '田中様（スマイルウォーカー）' });
      lines.push({ who: 'tanaka', text: 'これならもう少し使い続けてみるよ。解約の話は取り消しだ。' });
    }
    this.log('田中様宅：モニタリング対応');
    lines.push(...this.spend(20));
    this.commit();
    return ok(lines);
  }

  // ------------------------------------------------------------ 鈴木様宅

  checkSuzuki(id: SuzukiCheckId): ActionResult {
    const def = SUZUKI_CHECKS.find((c) => c.id === id)!;
    if (!this.s.suzuki.checks.includes(id)) this.s.suzuki.checks.push(id);
    this.log(`鈴木様宅：${def.label}`);
    const lines = [...def.lines, ...this.spend(this.checkMinutes(def.minutes))];
    this.commit();
    return ok(lines);
  }

  deliverSuzuki(product: ProductId, options: SuzukiOptionId[]): ActionResult {
    const z = this.s.suzuki;
    z.product = product;
    z.options = product === 'walker' ? options : [];
    z.done = true;
    z.doneDay = this.s.day;
    const lines: Line[] = [];
    const toasts: Toast[] = [];
    if (product === 'walker') {
      this.s.rentals.push({ client: 'suzuki', product: 'walker', label: '鈴木様（スマイルウォーカー）' });
      if (options.includes('height')) lines.push({ who: 'narration', text: '肘が軽く曲がる高さに、ハンドルを合わせた。' });
      if (options.includes('brake')) lines.push({ who: 'narration', text: '玄関の段差と下り坂を想定して、ブレーキの練習をした。' });
      if (suzukiGood(this.s)) {
        lines.push({ who: 'suzuki', text: 'まあ、両手で押すとこんなに安心なのね！ 疲れたら座れるのもうれしいわ。', face: 'smile' });
        lines.push({ who: 'suzuki', text: '明日はさっそく、スーパーまで行ってみようかしら。', face: 'smile' });
      } else {
        lines.push({ who: 'suzuki', text: '歩きやすくはなったけれど……ちょっと手首が疲れるし、坂道が怖いわね。', face: 'worry' });
      }
      toasts.push({ text: 'レンタル開始：鈴木様（スマイルウォーカー）', tone: 'info' });
    } else {
      lines.push({ who: 'suzuki', text: 'これは……家の中で使うものよねえ？ 私は外に買い物に行きたいのよ。', face: 'worry' });
      lines.push({ who: 'narration', text: `${PRODUCTS[product].name}は使われず、その日のうちに引き上げることになった。` });
      toasts.push({ text: 'レンタルにつながらなかった', tone: 'down' });
    }
    this.log('鈴木様宅：福祉用具の納品');
    lines.push(...this.spend(30));
    this.commit();
    return ok(lines, toasts);
  }

  // ------------------------------------------------------------ 店舗

  dailyIncome(): number {
    return BASE_DAILY_INCOME + this.s.rentals.reduce((a, r) => a + PRODUCTS[r.product].rentPerDay + (r.option ? OPTIONS[r.option].rentPerDay : 0), 0);
  }

  buy(id: ShopItemId): ActionResult {
    const item = SHOP_ITEMS.find((i) => i.id === id)!;
    this.s.money -= item.price;
    this.s.owned.push(id);
    this.log(`購入：${item.name}（${fmtYen(item.price)}）`);
    this.commit();
    return ok([{ who: 'senior', text: `${item.name}ね。いい買い物だと思うわ。上手に使ってね。`, face: 'smile' }], [{ text: `購入：${item.name}`, tone: 'info' }]);
  }

  adminMinutes(): number {
    return this.s.helpedDays.includes(this.s.day) ? 30 : ADMIN_LEN;
  }

  doAdmin(): ActionResult {
    this.s.adminDone = true;
    const lines = this.spend(this.adminMinutes());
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
        L('居宅にはケアマネさんが何人もいるの。高橋さんは「早さ」、伊藤さんは「提案と報告」を大事にする人よ。'),
        L('信頼してもらえたら、困りごとの相談から依頼につながることもあるわ。'),
      ];
    }
    if (!s.sato.proposal) {
      return [
        L('佐藤様のお宅では、まず本人の希望を聞くこと。それから動作と住環境ね。'),
        L('ベッドの立ち上がりだけじゃなく、トイレまでの「道のり」全体を見てあげて。手すりは何か所に付けてもいいのよ。'),
        L('据置型の手すりはね、ベッドの枕元側、座った位置のすぐ横に置くのが基本。足元側だと手が届かないの。ここ、新人がよく間違えるところよ。'),
        L('設置場所で迷ったら、西野さんに相談してみて。同行もお願いできるわ（同行費はかかるけど）。'),
      ];
    }
    const cm = s.sato.referredBy;
    if (cm && !s.reported.includes(`${cm}:sato-install`)) return [L(`設置したら、${CMS[cm].name}への報告を忘れずにね。その日のうちに報告すると喜ばれるわよ。`)];
    if (!s.suzuki.referred) return [L('いい報告は、隣の席のケアマネさんも聞いているものよ。紹介につながることもあるわ。')];
    if (s.suzuki.referred && !s.suzuki.done) return [L('鈴木様は外に買い物に行きたいのよね。家の中の手すりとは、選ぶ道具が違うかもしれないわ。')];
    if (s.sato.monitored && cm && !s.reported.includes(`${cm}:sato-monitor`)) return [L('モニタリングの結果も、ケアマネさんに伝えておきましょう。')];
    return [L('いい調子よ。レンタルが増えると、お店の収入も増えるの。その分、新しい道具も買えるわ。')];
  }

  /** 1日を終える。翌日の冒頭で表示する会話を返す */
  endDay(): ActionResult {
    const s = this.s;
    const lines: Line[] = [];
    const toasts: Toast[] = [];
    if (!s.adminDone) {
      s.adminDone = true;
      s.time += this.adminMinutes();
      lines.push({ who: 'narration', text: '退勤前に、事務処理を済ませた。' });
    }
    if (!s.lunchTaken) lines.push({ who: 'senior', text: '今日はお昼休憩を取りそびれたでしょう？ 休むのも仕事のうちよ。' });
    const ot = Math.max(0, s.time - DAY_END);
    if (ot > 0) {
      s.overtime += ot;
      s.overtimeLog.push({ day: s.day, minutes: ot });
      this.staffChange('yamaguchi', -OVERTIME_PENALTY, toasts);
      this.staffChange('kikuchi', -OVERTIME_PENALTY, toasts);
      this.log(`残業 ${ot}分`);
      toasts.push({ text: `本日の残業 ${ot}分`, tone: 'down' });
      if (s.rushDays.includes(s.day)) {
        lines.push(
          { who: 'kikuchi', text: `今日は${ot}分の残業だな。利用者対応を優先したのはわかる。ケアマネさんも喜んでいるだろう。` },
          { who: 'kikuchi', text: 'だが、残業が続けば体を壊す。朝の段取りで減らせないか、考えてみろ。' },
        );
      } else {
        lines.push({ who: 'kikuchi', text: `今日は${ot}分の残業か。段取りで防げた残業じゃないのか？`, face: 'worry' });
      }
      lines.push({ who: 'yamaguchi', text: '遅くまでおつかれさま。明日は早めに上がれるように、一緒に予定を考えよう。' });
    }
    // 予定の達成度
    const plan = this.todayPlan();
    if (plan.list.length) {
      if (plan.step >= plan.list.length) {
        s.dandori = clamp(s.dandori + 10, 0, 100);
        lines.push({ who: 'senior', text: '今日は予定どおりに回れたわね。段取り上手！', face: 'smile' });
        toasts.push({ text: '段取り評価 +10', tone: 'up' });
      } else {
        s.dandori = clamp(s.dandori - 3, 0, 100);
        lines.push({ who: 'senior', text: '予定を全部は回れなかったみたいね。移動時間も考えて計画してみて。' });
        toasts.push({ text: '段取り評価 -3', tone: 'down' });
      }
    }
    // 2日目：田中様のモニタリング放置 → 解約（引き上げ）
    if (s.day === 2 && !s.tanaka.done && !s.tanaka.neglected) {
      s.tanaka.neglected = true;
      s.dandori = clamp(s.dandori - 10, 0, 100);
      this.trustChange('ito', -15, toasts);
      s.rentals = s.rentals.filter((r) => r.client !== 'tanaka');
      lines.push(
        { who: 'senior', text: '……田中様の奥様から電話があったわ。「歩行車で坂を下りるとき、怖い思いをした。もう返したい」って。' },
        { who: 'senior', text: '伊藤さんからも「モニタリングはまだですか」と連絡があったの。明日、必ず伺ってね。' },
      );
      toasts.push({ text: '田中様の歩行車が解約（レンタル収入なし）', tone: 'down' });
    }
    // 1日目：依頼がなければ先輩から紹介（主要ストーリーは必ず体験できる）
    if (s.day === 1 && !s.sato.referred) {
      s.sato.referred = true;
      s.sato.referredBy = 'takahashi';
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
    // レンタル収入
    const income = this.dailyIncome();
    s.money += income;
    s.income.push({ day: s.day, amount: income });
    const own = s.rentals.length;
    lines.push({ who: 'narration', text: `本日のレンタル収入：${fmtYen(income)}（担当分${own}点＋お店のほかの利用者さん分）。所持金 ${fmtYen(s.money)}` });
    toasts.push({ text: `レンタル収入 +${fmtYen(income)}`, tone: 'up' });

    const report = this.makeReport(income, ot);
    s.reports.push(report);
    if (s.day >= LAST_DAY) {
      s.finished = true;
      s.screen = 'result';
      this.log('4日間の業務を終えた');
      this.commit();
      return { lines, toasts, report };
    }
    s.day += 1;
    s.time = DAY_START;
    s.lunchTaken = false;
    s.adminDone = false;
    s.location = 'store';
    s.screen = 'store';
    s.dayStart = snapshot(s);
    this.commit();
    return { lines, toasts, report };
  }

  private makeReport(income: number, overtime: number): DailyReport {
    const s = this.s;
    const now = snapshot(s);
    const visits = s.journal.filter((j) => j.day === s.day && j.text.endsWith('分）') && j.text.includes('へ移動')).map((j) => j.text.replace(/へ移動.*/, ''));
    const notes = s.journal.filter((j) => j.day === s.day && /新規依頼|紹介|設置|モニタリング|納品|購入|急ぎ/.test(j.text)).map((j) => j.text);
    return {
      day: s.day,
      visits,
      cmDelta: now.cmTrust - s.dayStart.cmTrust,
      staffDelta: now.staffTrust - s.dayStart.staffTrust,
      overtime,
      income,
      dandoriDelta: now.dandori - s.dayStart.dandori,
      notes,
    };
  }

  // ------------------------------------------------------------ 社内コミュニケーション

  private staffChange(id: StaffId, delta: number, toasts: Toast[]): void {
    if (!delta) return;
    this.s.staffTrust[id] = clamp(this.s.staffTrust[id] + delta, 0, 100);
    toasts.push({ text: `${STAFF[id].name}の信頼度 ${delta > 0 ? '+' : ''}${delta}`, tone: delta > 0 ? 'up' : 'down' });
  }

  /** 社内で報告できる話題 */
  staffTopics(id: StaffId): string[] {
    const s = this.s;
    const t: string[] = [];
    if (s.sato.referred && !s.sato.viaSenior) t.push('sato-referral');
    if (s.tanaka.done) t.push('tanaka-done');
    if (s.sato.proposal) t.push('sato-install');
    if (s.suzuki.referred) t.push('suzuki-referral');
    if (s.suzuki.done) t.push('suzuki-done');
    if (s.sato.monitored) t.push('sato-monitor');
    if (Object.values(s.urgents).some((v) => v === 'now')) t.push('urgent');
    return t.filter((x) => !s.staffReported.includes(`${id}:${x}`));
  }

  private topicText(t: string): string {
    const s = this.s;
    switch (t) {
      case 'sato-referral': return `${CMS[s.sato.referredBy!].name}から、佐藤花子様の新規依頼をいただきました。`;
      case 'tanaka-done': return '田中様のモニタリングに行ってきました。歩行車のハンドルの高さを調整しました。';
      case 'sato-install': return `佐藤様のお宅に、手すりを${s.sato.proposal!.placements.length}か所、試用設置しました。`;
      case 'suzuki-referral': return '隣の席のケアマネさんから、鈴木和子様をご紹介いただきました。';
      case 'suzuki-done': return '鈴木様に歩行車を納品しました。';
      case 'sato-monitor': return `佐藤様のモニタリング結果は「${judgeFit(s.sato.proposal!).outcome}」でした。`;
      case 'urgent': return 'ケアマネさんからの急ぎの依頼に、その日のうちに対応してきました。';
      default: return '';
    }
  }

  canStaffHelp(id: StaffId): string | null {
    const s = this.s;
    if (STAFF[id].special !== 'admin') return `${STAFF[id].name}には頼めない仕事です。`;
    if (s.adminDone) return '今日の事務処理はもう済んでいます。';
    if (s.helpedDays.includes(s.day)) return '今日はもう手伝ってもらいました。';
    if (s.urgentHelp.some((h) => h.day === s.day && h.staff === id)) return '今日は急ぎの対応をお願いしたので、これ以上は頼めません。';
    if (s.staffTrust[id] < HELP_TRUST) return `まだ頼めるほどの関係ではありません（${STAFF[id].name}との信頼度${HELP_TRUST}以上で頼めます）。ふだんから声をかけたり、報告したりしましょう。`;
    return null;
  }

  canAccompany(): string | null {
    const s = this.s;
    if (s.accompanyDays.includes(s.day)) return '今日はもう同行をお願いしています。';
    if (s.urgentHelp.some((h) => h.day === s.day && h.staff === 'nishino')) return '西野さんは急ぎの対応に出ていて、今日は同行できません。';
    if (s.staffTrust.nishino < 30) return '「悪い、今日は自分の訪問で手一杯なんだ」と断られてしまった。（西野さんとの信頼度30以上で頼めます）';
    if (s.money < ACCOMPANY_FEE) return `同行費（${fmtYen(ACCOMPANY_FEE)}）が足りません。`;
    return null;
  }

  doStaff(id: StaffId, action: StaffActionId): ActionResult {
    const s = this.s;
    const def = STAFF[id];
    const act = STAFF_ACTIONS.find((a) => a.id === action)!;
    const key = `${s.day}:${id}:${action}`;
    const count = s.staffLog[key] ?? 0;
    s.staffLog[key] = count + 1;
    const lines: Line[] = [];
    const toasts: Toast[] = [];
    const who = def.speaker;
    let gain = 0;
    if (action === 'greet') {
      if (count) lines.push({ who, text: 'さっきも話したよな。今は仕事に集中しようか。' });
      else {
        lines.push(...STAFF_GREET[id]);
        gain = 3;
      }
    } else if (action === 'report') {
      // 報連相の順番：まず直属の指導係（中村先輩）へ。大事なことは店長へ。部長へは中村先輩に報告してから
      const IMPORTANT = ['sato-referral', 'sato-install', 'sato-monitor', 'suzuki-referral'];
      let topics = this.staffTopics(id);
      if (id === 'nishino') topics = [];
      if (id === 'yamaguchi') topics = topics.filter((t) => IMPORTANT.includes(t));
      if (id === 'kikuchi') {
        const notYet = topics.filter((t) => !s.staffReported.includes(`nakamura:${t}`));
        if (notYet.length) {
          lines.push({ who: 'player', text: this.topicText(notYet[0]) }, { who, text: 'その話、中村にはもう報告したのか？ まずは指導係に報告しなさい。順番を間違えるな。', face: 'worry' });
          topics = [];
        } else topics = topics.filter((t) => IMPORTANT.includes(t));
      }
      if (!topics.length && !lines.length) lines.push(STAFF_REPORT_NONE[id]);
      const per = id === 'nakamura' ? 6 : 3;
      for (const t of topics) {
        s.staffReported.push(`${id}:${t}`);
        lines.push({ who: 'player', text: this.topicText(t) });
        gain += per;
      }
      if (topics.length) {
        lines.push(
          id === 'kikuchi'
            ? { who, text: 'わかった。結果をこまめに上げてくれるのは助かる。', face: 'smile' }
            : id === 'yamaguchi'
              ? { who, text: '報告ありがとう！ 状況がわかると、こっちもフォローしやすいよ。', face: 'smile' }
              : { who, text: '教えてくれてありがとう。何かあったら手伝うからね。', face: 'smile' },
        );
      }
    } else if (action === 'consult') {
      if (count) lines.push({ who, text: 'さっきの話のとおりでいいと思うよ。自信を持って。' });
      else {
        gain = 4;
        if (id === 'nakamura') lines.push(...this.seniorHint());
        else if (id === 'yamaguchi') lines.push({ who, text: '迷ったら、まず利用者さんの「やりたいこと」に立ち返ること。それと、動いたらすぐ報告。ケアマネさんにも、社内にもね。' });
        else if (id === 'kikuchi') lines.push({ who, text: '利用者対応で遅くなるのは構わん。だが営業で残業はするな。午前に営業、午後に訪問、と決めておくと段取りがいい。' });
        else lines.push(...this.nishinoAdvice());
      }
    } else if (action === 'accompany') {
      const why = id === 'nishino' ? this.canAccompany() : `${def.name}には頼めない仕事です。`;
      if (why) {
        lines.push({ who: 'narration', text: why });
        this.commit();
        return ok(lines);
      }
      s.accompanyDays.push(s.day);
      s.money -= ACCOMPANY_FEE;
      s.spent += ACCOMPANY_FEE;
      lines.push(...STAFF_HELP_LINES[id], { who: 'narration', text: `今日の利用者宅への訪問に、西野さんが同行してくれる。設置場所の良し悪しがその場でわかり、設置も早く終わる。（同行費 ${fmtYen(ACCOMPANY_FEE)}）` });
      toasts.push({ text: `同行費 -${fmtYen(ACCOMPANY_FEE)}`, tone: 'down' });
      this.log('西野さんに同行を依頼');
    } else {
      const why = this.canStaffHelp(id);
      if (why) {
        lines.push({ who: 'narration', text: why });
        this.commit();
        return ok(lines);
      }
      s.helpedDays.push(s.day);
      lines.push(...STAFF_HELP_LINES[id], { who: 'narration', text: '今日の事務処理は30分で済むようになった。' });
      this.log(`${def.name}に事務処理を手伝ってもらう約束をした`);
    }
    this.staffChange(id, gain, toasts);
    if (action !== 'help' && action !== 'accompany') this.log(`${def.name}：${act.label}`);
    lines.push(...this.spend(act.minutes));
    this.commit();
    return ok(lines, toasts);
  }

  /** 西野さんの設置アドバイス */
  nishinoAdvice(): Line[] {
    const w = 'nishino' as const;
    if (!this.s.sato.referred) return [{ who: w, text: '設置の相談なら任せとけ。依頼が入ったら、また声をかけてくれ。', face: 'smile' }];
    return [
      { who: w, text: '手すりはな、「その人がどこで、どの向きで力を入れるか」で場所が決まるんだ。' },
      { who: w, text: 'ベッドからの立ち上がりなら、座った位置のすぐ横。つまり枕元側だ。足元側だと手が届かない。' },
      { who: w, text: 'ナイスポジションバーには付属の手すりも付けられる。立ち上がりにはウェーブ型、扉の前ならD型が使いやすいぞ。' },
      { who: w, text: 'それと、トイレまでの道のり全体を見ること。扉とトイレの中も忘れるなよ。', face: 'smile' },
    ];
  }

  /** 「次にやること」の案内 */
  suggest(): { text: string; dest: LocationId | null } {
    const s = this.s;
    const here = s.location;
    const go = (dest: LocationId, text: string) => ({ text, dest: dest === here ? null : dest });
    if (s.sato.proposal && !s.sato.monitored && this.satoMode() === 'monitor') return go('satoHome', '佐藤様のモニタリング（生活の様子を確認する）');
    if (!s.tanaka.done && s.day <= 2) return go('tanakaHome', `田中様のモニタリング（期限は2日目${s.day === 2 ? '＝今日' : ''}）`);
    for (const cm of Object.keys(CMS) as CmId[]) {
      if (this.salesTopics(cm).own.length) return go(CMS[cm].office, `${CMS[cm].name}に報告する（利用者報告）`);
    }
    if (!s.sato.referred) return go(s.tanaka.done ? 'aozora' : 'sakura', 'ケアマネに営業する（信頼されると「困りごとの相談」から依頼につながる）');
    if (!s.sato.proposal) return go('satoHome', '佐藤様のアセスメントと提案');
    if (this.staffTopics('nakamura').length) return go('store', '店に戻って、中村先輩に報告する');
    if (s.suzuki.referred && !s.suzuki.done) return go('suzukiHome', '鈴木様を訪問する');
    if (!s.adminDone && s.time >= 15 * 60) return go('store', '店に戻って事務処理をする');
    return go('store', s.day >= LAST_DAY ? '店に戻って最終日の業務を終える' : '店に戻って今日の業務を終える');
  }

  // ------------------------------------------------------------ 突発の依頼（急ぎの電話）

  /** いま発生すべき突発の依頼 */
  nextUrgent(force = false): UrgentDef | null {
    const s = this.s;
    if (s.finished) return null;
    return URGENTS.find((u) => u.day === s.day && !s.urgents[u.id] && (force || s.time >= u.after)) ?? null;
  }

  /** 同じ日に突発が2件以上あるか（ヘルプを頼める） */
  urgentHeavyDay(): boolean {
    return URGENTS.filter((u) => u.day === this.s.day).length >= 2;
  }

  /** 突発の対応を同僚に頼めるか。断られる場合は理由 */
  canAskUrgentHelp(id: StaffId): string | null {
    const s = this.s;
    const name = STAFF[id].name;
    if (STAFF[id].special === null) return `${name}には頼めません。`;
    if (s.urgentHelp.some((h) => h.day === s.day)) return 'もう今日は一度助けてもらいました。';
    if (id === 'nishino' && s.accompanyDays.includes(s.day)) return '西野さんは今日、あなたの同行で手が空いていません。';
    if (id === 'nakamura' && s.helpedDays.includes(s.day)) return '中村先輩は、あなたの書類整理を手伝っていて手が空いていません。';
    if (s.staffTrust[id] < HELP_TRUST) return `「ごめん、今は手が離せないんだ……」と断られてしまった。（${name}との信頼度が${HELP_TRUST}以上なら引き受けてもらえます）`;
    return null;
  }

  respondUrgent(u: UrgentDef, choice: 'now' | 'later' | 'help', staff?: StaffId): ActionResult {
    const s = this.s;
    s.urgents[u.id] = choice;
    const lines: Line[] = [];
    const toasts: Toast[] = [];
    const who = CMS[u.cm].speaker;
    if (choice === 'now') {
      lines.push(
        { who: 'player', text: 'わかりました。すぐに伺います！' },
        { who: 'narration', text: `${u.doneText}（移動・作業 ${u.minutes}分）` },
        { who, text: 'もう対応してくれたの？ 本当に助かったわ！', face: 'smile' },
      );
      this.trustChange(u.cm, 8, toasts, '（急ぎの対応）');
      lines.push(...this.spend(u.minutes));
      this.log(`突発：${u.title}をその日のうちに対応`);
    } else if (choice === 'help' && staff) {
      const st = STAFF[staff];
      s.urgentHelp.push({ day: s.day, staff });
      lines.push(
        { who: 'player', text: `${st.name}、急ぎの対応をお願いできませんか……？` },
        { who: st.speaker, text: 'わかった、こっちは任せて。あなたは今の予定を続けて。', face: 'smile' },
        { who: 'narration', text: `${st.name}が代わりに対応してくれた。${u.doneText}` },
        { who, text: 'お店のほかの方が来てくれたわ。チームで動いてくれて助かる。', face: 'smile' },
      );
      this.trustChange(u.cm, 4, toasts, '（同僚が対応）');
      this.log(`突発：${u.title}を${st.name}に依頼`);
    } else {
      lines.push(
        { who: 'player', text: '申し訳ありません、今日は予定が詰まっていて……明日の朝いちばんに伺います。' },
        { who, text: 'そう……。ご家族には、使わないよう伝えておくわ。', face: 'worry' },
      );
      this.trustChange(u.cm, -4, toasts);
      this.log(`突発：${u.title}は翌日の対応に`);
    }
    this.commit();
    return ok(lines, toasts);
  }
}
