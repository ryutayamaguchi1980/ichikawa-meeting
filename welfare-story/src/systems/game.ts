// ゲーム進行のルール（時間・営業・訪問・店舗・日の終了・週）
// UI からはこのクラスのメソッドだけを呼び、戻り値の会話（Line[]）を表示する。

import {
  type GameState, type ScreenId, type Proposal, type Placement, type DailyReport, type CaseState,
  newGame, newCaseState, saveGame, clamp, salesKey, fmtYen, snapshot, dayKey, rand, avgTrust,
} from '../core/state';
import { STAFF, STAFF_ACTIONS, STAFF_GREET, STAFF_REPORT_NONE, STAFF_HELP_LINES, HELP_TRUST, OVERTIME_PENALTY, RUSH_BONUS, HARD_END, ACCOMPANY_FEE, type StaffId, type StaffActionId } from '../data/staff';
import { DAY_END, DAY_START, LUNCH_LEN, LUNCH_FROM, LUNCH_DEADLINE, ADMIN_LEN, LAST_DAY, fmtTime, DAY_NAMES } from '../core/time';
import { LOCATIONS, travelTime, type LocationId } from '../data/locations';
import { CMS, OFFICES, SALES_ACTIONS, SALES_LINES, CONSULT_LINES, REPEAT_LINE, NEIGHBOR_TRUST, repeatFactor, type CmId, type OfficeId, type SalesActionId } from '../data/offices';
import { TANAKA_CHECKS, SUZUKI_CHECKS, type Line, type TanakaCheckId, type TanakaActionId, type SuzukiCheckId, type SuzukiOptionId } from '../data/clients';
import { PRODUCTS, OPTIONS, type ProductId } from '../data/products';
import { CASES, casesOfWeek, type CaseId } from '../data/cases';
import { SHOP_ITEMS, BASE_DAILY_INCOME, MAINTENANCE_FEE, type ShopItemId } from '../data/shop';
import { URGENTS, type UrgentDef } from '../data/urgent';
import { caseOf, judgeFit, removableItems, tanakaGood, suzukiGood, weekEvaluation, satisfaction, spotLabel } from './evaluation';

export interface Toast {
  text: string;
  tone: 'up' | 'down' | 'info';
}

export interface ActionResult {
  lines: Line[];
  toasts: Toast[];
  report?: DailyReport;
}

/** 残業してでも利用者対応を優先するときの対象 */
export type ClientKind = CaseId | 'tanaka' | 'suzuki' | 'urgent';

const ok = (lines: Line[] = [], toasts: Toast[] = []): ActionResult => ({ lines, toasts });

/** 曜日ごとの、営業で依頼が出る基本の確率（仮） */
const REFERRAL_BASE = [0, 0.12, 0.2, 0.32, 0.45, 0.55];
/** 先輩から依頼を回してもらえる確率（毎朝・仮） */
const SENIOR_HANDOFF = 0.1;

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

  get dk(): string {
    return dayKey(this.s);
  }

  log(text: string): void {
    this.s.journal.push({ day: this.s.day, week: this.s.week, time: this.s.time, text });
    if (this.s.journal.length > 160) this.s.journal.shift();
  }

  private trustChange(cm: CmId, delta: number, toasts: Toast[], why = ''): void {
    if (!delta) return;
    this.s.trust[cm] = clamp(this.s.trust[cm] + delta, 0, 100);
    toasts.push({ text: `${CMS[cm].name}の信頼度 ${delta > 0 ? '+' : ''}${delta}${why}`, tone: delta > 0 ? 'up' : 'down' });
  }

  private staffChange(id: StaffId, delta: number, toasts: Toast[]): void {
    if (!delta) return;
    this.s.staffTrust[id] = clamp(this.s.staffTrust[id] + delta, 0, 100);
    toasts.push({ text: `${STAFF[id].name}の信頼度 ${delta > 0 ? '+' : ''}${delta}`, tone: delta > 0 ? 'up' : 'down' });
  }

  officeTrust(office: OfficeId): number {
    const ids = OFFICES[office].cms;
    return Math.round(ids.reduce((a, id) => a + this.s.trust[id], 0) / ids.length);
  }

  /** ヒントありのときだけ返す */
  hint(lines: Line[]): Line[] {
    return this.s.hints ? lines : [];
  }

  // ------------------------------------------------------------ ケース

  caseState(id: CaseId): CaseState | undefined {
    return this.s.cases[id];
  }

  caseAt(loc: LocationId = this.s.location): CaseId | null {
    const id = (Object.keys(CASES) as CaseId[]).find((c) => CASES[c].home === loc);
    return id && this.s.cases[id]?.referred ? id : null;
  }

  /** 新しい依頼を受ける（間取りのバリエーションもここで決まる） */
  private refer(id: CaseId, by: CmId, viaSenior = false): void {
    const def = CASES[id];
    const layouts = def.layouts ?? [];
    const layout = layouts.length ? layouts[Math.floor(rand(this.s) * layouts.length)].id : null;
    this.s.cases[id] = { ...newCaseState(layout), referred: true, referredBy: by, viaSenior, referredDay: this.s.day };
    this.log(`新規依頼：${def.name}様（${viaSenior ? '先輩から' : CMS[by].name}）`);
  }

  caseMode(id: CaseId): 'assess' | 'waiting' | 'monitor' | 'after' {
    const st = this.s.cases[id];
    if (!st?.proposal) return 'assess';
    if (st.monitored) return 'after';
    if (this.s.day >= LAST_DAY || this.s.day - st.proposal.day >= 2) return 'monitor';
    return 'waiting';
  }

  checkCase(id: CaseId, checkId: string): ActionResult {
    const c = caseOf(this.s, id);
    const def = c.checks.find((x) => x.id === checkId)!;
    const st = this.s.cases[id]!;
    const toasts: Toast[] = [];
    const lines: Line[] = [...def.lines, ...this.hint(def.hint)];
    if (!st.checks.includes(checkId)) st.checks.push(checkId);
    if (st.firstAssessDay === null) {
      st.firstAssessDay = this.s.day;
      // 高橋ケアマネは対応スピードを重視：依頼当日の訪問で信頼度アップ
      if (st.referredBy === 'takahashi' && st.referredDay === this.s.day) this.trustChange('takahashi', 8, toasts, '（当日対応）');
    }
    this.log(`${c.name}様宅：${def.label}を確認`);
    lines.push(...this.spend(this.checkMinutes(def.minutes)));
    this.commit();
    return ok(lines, toasts);
  }

  installMinutes(id: CaseId, count: number): number {
    const base = (this.s.cases[id]?.proposal ? 15 : 20) + count * 10;
    return this.accompanied() ? Math.max(15, base - 15) : base;
  }

  accompanied(): boolean {
    return this.s.accompanyDays.includes(this.dk);
  }

  private setCaseRentals(id: CaseId, placements: Placement[]): void {
    const c = caseOf(this.s, id);
    this.s.rentals = this.s.rentals.filter((r) => r.client !== id);
    for (const pl of placements) {
      if (!PRODUCTS[pl.product].rentPerDay) continue;
      this.s.rentals.push({
        client: id, product: pl.product, option: pl.option,
        label: `${c.name}様（${PRODUCTS[pl.product].name}${pl.option ? `＋${OPTIONS[pl.option].name}` : ''}・${spotLabel(c, pl.spot).slice(2)}）`,
      });
    }
  }

  install(id: CaseId, p: Omit<Proposal, 'day'>): ActionResult {
    const st = this.s.cases[id]!;
    const minutes = this.installMinutes(id, p.placements.length) + (p.explainFamily ? 10 : 0);
    const proposal: Proposal = { ...p, day: this.s.day };
    const isRe = !!st.proposal;
    const prevSales = new Set((st.proposal?.placements ?? []).map((x) => `${x.product}@${x.spot}`));
    st.proposal = proposal;
    if (!isRe) {
      st.initialProposal = proposal;
      st.initialChecks = [...st.checks];
    } else st.reproposed = true;
    this.setCaseRentals(id, p.placements);
    const toasts: Toast[] = [];
    // 付属手すりの部品代
    const parts = p.placements.reduce((a, pl) => a + (pl.option ? OPTIONS[pl.option].price : 0), 0);
    if (parts) {
      this.s.money -= parts;
      this.s.spent += parts;
      toasts.push({ text: `付属手すりの部品代 -${fmtYen(parts)}`, tone: 'down' });
    }
    // 入浴用品などの販売（レンタルではなく、その場の売上）
    const sale = p.placements.filter((pl) => PRODUCTS[pl.product].salePrice && !prevSales.has(`${pl.product}@${pl.spot}`)).reduce((a, pl) => a + (PRODUCTS[pl.product].salePrice ?? 0), 0);
    if (sale) {
      this.s.money += sale;
      this.s.income.push({ day: this.s.day, week: this.s.week, amount: sale });
      toasts.push({ text: `入浴用品などの販売 +${fmtYen(sale)}`, tone: 'up' });
    }
    this.log(`${CASES[id].name}様宅：${isRe ? '再提案・設置' : '福祉用具を試用設置'}`);
    const lines = this.spend(minutes);
    this.commit();
    return ok(lines, toasts);
  }

  monitorCase(id: CaseId): ActionResult {
    const st = this.s.cases[id]!;
    const c = caseOf(this.s, id);
    st.monitored = true;
    const fit = judgeFit(c, st.proposal!);
    st.initialOutcome = fit.outcome;
    this.log(`${c.name}様宅：モニタリング（結果${fit.outcome}）`);
    const lines = this.spend(30);
    const remove = removableItems(fit).filter((r) => PRODUCTS[r.placement.product].rentPerDay);
    const toasts: Toast[] = [];
    if (remove.length) {
      const keep = st.proposal!.placements.filter((pl) => !remove.some((r) => r.placement === pl));
      this.setCaseRentals(id, keep);
      const fee = remove.length * MAINTENANCE_FEE;
      this.s.money -= fee;
      this.s.spent += fee;
      this.s.maintenancePaid += fee;
      lines.push({ who: 'narration', text: `使えなかった用具（${remove.length}点）を引き上げた。レンタル収入がなくなり、消毒・点検費${fmtYen(fee)}もかかった。` });
      toasts.push({ text: `引き上げ ${remove.length}点・消毒点検費 -${fmtYen(fee)}`, tone: 'down' });
    }
    this.commit();
    return ok(lines, toasts);
  }

  // ------------------------------------------------------------ 時間

  reserveAfter(dest: LocationId): number {
    const s = this.s;
    return travelTime(dest, 'store') + (s.adminDone ? 0 : this.adminMinutes()) + (s.lunchTaken ? 0 : LUNCH_LEN);
  }

  canSpend(minutes: number, dest: LocationId = this.s.location): string | null {
    const end = this.s.time + minutes + this.reserveAfter(dest);
    if (end > DAY_END) {
      const need: string[] = [];
      if (!this.s.lunchTaken) need.push('休憩');
      if (!this.s.adminDone) need.push('事務処理');
      return need.length ? `この行動をすると、${need.join('と')}の時間が確保できません。` : '今日はもう時間がありません。店舗に戻って業務を終えましょう。';
    }
    return null;
  }

  /** 利用者対応の可否。事務処理・休憩の時間が足りなくても、利用者対応は優先できる（残業になる） */
  clientCheck(minutes: number, dest: LocationId = this.s.location): { blocked: string | null; overtime: number } {
    if (this.s.time + minutes > HARD_END) return { blocked: '20時を過ぎてしまうため、今日はもう訪問できません。明日にしましょう。', overtime: 0 };
    const end = this.s.time + minutes + this.reserveAfter(dest);
    return { blocked: null, overtime: Math.max(0, end - DAY_END) };
  }

  acceptRush(kind: ClientKind): Toast[] {
    const s = this.s;
    const toasts: Toast[] = [];
    if (s.rushDays.includes(this.dk)) return toasts;
    s.rushDays.push(this.dk);
    const u = this.nextUrgent(true);
    const cm: CmId | null = kind === 'tanaka' ? 'ito' : kind === 'suzuki' ? s.suzuki.referredBy : kind === 'urgent' ? (u ? u.cm : null) : s.cases[kind]?.referredBy ?? null;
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

  checkMinutes(base: number): number {
    return this.s.owned.includes('textbook') ? Math.max(5, base - 5) : base;
  }

  // ------------------------------------------------------------ 予定

  availablePlaces(): LocationId[] {
    const s = this.s;
    const ids: LocationId[] = ['sakura', 'aozora'];
    if (s.week === 1) ids.push('tanakaHome');
    for (const id of casesOfWeek(s.week)) if (s.cases[id]?.referred) ids.push(CASES[id].home);
    if (s.week === 1 && s.suzuki.referred) ids.push('suzukiHome');
    return ids;
  }

  setPlan(list: LocationId[]): void {
    this.s.plans[this.dk] = list;
    this.s.planStep[this.dk] = 0;
    this.log(list.length ? `今日の予定：${list.map((l) => LOCATIONS[l].short).join(' → ')}` : '予定を立てずに出発');
    this.commit();
  }

  todayPlan(): { list: LocationId[]; step: number } {
    return { list: this.s.plans[this.dk] ?? [], step: this.s.planStep[this.dk] ?? 0 };
  }

  // ------------------------------------------------------------ 移動

  destinations(): { id: LocationId; minutes: number; blocked: string | null }[] {
    const ids: LocationId[] = ['store', ...this.availablePlaces()];
    return ids.filter((id) => id !== this.s.location).map((id) => {
      const m = travelTime(this.s.location, id);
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
    s.activeCase = this.caseAt(dest);
    const lines: Line[] = [];
    const toasts: Toast[] = [];
    const vk = `${this.dk}:${dest}`;
    s.visits[vk] = (s.visits[vk] ?? 0) + 1;
    const plan = this.todayPlan();
    if (plan.list[plan.step] === dest) {
      s.planStep[this.dk] = plan.step + 1;
      if (s.planStep[this.dk] === plan.list.length) toasts.push({ text: '今日の予定をすべて回った！', tone: 'info' });
    }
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

  // ------------------------------------------------------------ 営業・顔なじみ

  familiarity(cm: CmId): number {
    return this.s.familiar[cm]?.length ?? 0;
  }

  /** ケアマネからの呼ばれ方：何日か通うと名前で呼んでくれる */
  cmCalls(cm: CmId): string {
    return this.familiarity(cm) >= 2 && this.s.playerName ? `${this.s.playerName}さん` : 'パナ・ビー・エムさん';
  }

  salesTopics(cm: CmId): { own: string[]; other: boolean } {
    const s = this.s;
    const own: string[] = [];
    if (s.week === 1 && cm === 'ito' && s.tanaka.done) own.push('tanaka-monitor');
    for (const id of casesOfWeek(s.week)) {
      const st = s.cases[id];
      if (st?.referredBy !== cm) continue;
      if (st.proposal) own.push(`${id}-install`);
      if (st.monitored) own.push(`${id}-monitor`);
    }
    if (s.week === 1 && s.suzuki.referredBy === cm && s.suzuki.done) own.push('suzuki-deliver');
    const other = casesOfWeek(s.week).some((id) => s.cases[id]?.proposal && s.cases[id]?.referredBy !== cm);
    return { own: own.filter((t) => !s.reported.includes(`${cm}:${t}`)), other };
  }

  private topicGood(t: string): boolean {
    const s = this.s;
    if (t === 'tanaka-monitor') return tanakaGood(s);
    if (t === 'suzuki-deliver') return suzukiGood(s);
    const [id, kind] = t.split('-') as [CaseId, string];
    const st = s.cases[id];
    if (!st?.proposal) return false;
    const fit = judgeFit(caseOf(s, id), st.proposal);
    return kind === 'install' ? fit.solvesCore : fit.outcome === 'A';
  }

  private topicDay(t: string): number | null {
    const s = this.s;
    if (t === 'tanaka-monitor') return s.tanaka.doneDay;
    if (t === 'suzuki-deliver') return s.suzuki.doneDay;
    const [id, kind] = t.split('-') as [CaseId, string];
    return kind === 'install' ? s.cases[id]?.proposal?.day ?? null : null;
  }

  /** 営業で佐藤様の依頼が出る確率（月曜でも少しある。通うほど上がる） */
  referralChance(cm: CmId): number {
    const base = REFERRAL_BASE[this.s.day] ?? 0.5;
    return Math.min(0.85, base + 0.06 * this.familiarity(cm) + Math.max(0, this.s.trust[cm] - 20) * 0.005);
  }

  doSales(cm: CmId, action: SalesActionId): ActionResult {
    const s = this.s;
    const def = CMS[cm];
    const act = SALES_ACTIONS.find((a) => a.id === action)!;
    const key = salesKey(s, cm, action);
    const sameDay = s.salesLog[key] ?? 0;
    let total = 0;
    for (const k of Object.keys(s.salesLog)) if (k.endsWith(`:${cm}:${action}`)) total += s.salesLog[k];
    total -= sameDay;
    s.salesLog[key] = sameDay + 1;
    const firstToday = !s.familiar[cm].includes(this.dk);
    if (firstToday) s.familiar[cm].push(this.dk);

    const lines: Line[] = [];
    const toasts: Toast[] = [];
    let gain = 0;
    const who = def.speaker;
    if (firstToday && this.familiarity(cm) === 2 && s.playerName) {
      lines.push({ who, text: `あら、${s.playerName}さん。今日も来てくれたのね。名前、覚えたわよ。`, face: 'smile' });
      toasts.push({ text: `${def.name}に名前を覚えてもらった`, tone: 'info' });
    }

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
        if (anyGood && s.week === 1) lines.push(...this.neighborHeard(cm, toasts));
      } else if (topics.other) {
        lines.push(
          { who: 'player', text: '先日、別の利用者様のお宅で……' },
          { who, text: 'ちょっと待って。私の担当ではない利用者さんの話は、個人情報だから控えてね。', face: 'worry' },
          { who: 'player', text: '（しまった……。報告は担当のケアマネさんにしよう）' },
        );
        gain = -2;
      } else {
        lines.push({ who: 'player', text: '担当している利用者さんのご報告を……' }, { who, text: '報告は、伝える内容があってこそですよ。' });
      }
    } else if (action === 'consult') {
      const f = repeatFactor(sameDay, total);
      const sato = s.cases.sato;
      if (f === 0) {
        lines.push(REPEAT_LINE(cm));
      } else if (s.week === 1 && !sato?.referred && rand(s) < this.referralChance(cm)) {
        this.refer('sato', cm);
        lines.push(...this.referralLines(cm));
        gain = Math.round(def.gains.consult * f);
        toasts.push({ text: '新規依頼：佐藤花子様', tone: 'info' });
      } else {
        lines.push(...CONSULT_LINES[cm]);
        gain = Math.round(def.gains.consult * f);
        if (s.week === 1 && !sato?.referred) lines.push({ who: 'player', text: '（今日は依頼の話にはならなかった。何度か通って、顔を覚えてもらおう）' });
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
    const c = CASES.sato;
    return [
      { who, text: `実はね、${this.cmCalls(cm)}に相談したい方がいるの。` },
      { who, text: `${c.name}さん、${c.age}歳、${c.care}。${c.family}されているの。` },
      { who, text: '両膝が悪くて、ベッドから立ち上がるのが大変みたい。一度お宅を見てきてもらえる？' },
      { who: 'player', text: 'はい！ ぜひ伺わせてください！' },
      { who: 'narration', text: `新規依頼を受けた！ ${LOCATIONS[c.home].short}へ行けるようになった。` },
    ];
  }

  private reportLines(cm: CmId, topic: string): Line[] {
    const who = CMS[cm].speaker;
    const good = this.topicGood(topic);
    if (topic === 'tanaka-monitor') {
      return good
        ? [{ who: 'player', text: '田中様のモニタリングのご報告です。身体の変化に合わせてハンドルを調整し、ブレーキの練習もしました。' }, { who, text: '変化に気づいて、その場で対応してくれたんですね。とても助かります。', face: 'smile' }]
        : [{ who: 'player', text: '田中様のモニタリングのご報告です。' }, { who, text: 'ありがとうございます。……ただ、不安の原因まで解消できているか、もう少し知りたいですね。' }];
    }
    if (topic === 'suzuki-deliver') {
      return [{ who: 'player', text: '鈴木様に歩行のための福祉用具をお届けしました。' },
        good ? { who, text: '高さ合わせと練習までしてくれたの？ 和子さん、喜んでたわ。', face: 'smile' } : { who, text: 'ありがとう。……使いこなせているか、少し心配ね。' }];
    }
    const [id, kind] = topic.split('-') as [CaseId, string];
    const c = CASES[id];
    if (kind === 'install') {
      const n = this.s.cases[id]?.proposal?.placements.length ?? 0;
      return [{ who: 'player', text: `${c.name}様の件、アセスメントのうえ福祉用具を${n}点、試用設置しました。` },
        good ? { who, text: 'いちばん困っていたところに、ちゃんと手を打ってくれたのね。モニタリングの結果も教えてね。', face: 'smile' } : { who, text: 'なるほど……。本当に生活が楽になるか、モニタリングでしっかり見てきてね。' }];
    }
    return [{ who: 'player', text: `${c.name}様のモニタリング結果をご報告します。` },
      good ? { who, text: `${c.name.split(' ')[1]}さん、とても喜んでいたわ。本当にありがとう。`, face: 'smile' } : { who, text: '状況はわかりました。課題が残っているなら、一緒に考えていきましょう。' }];
  }

  // ------------------------------------------------------------ 朝のできごと（依頼の電話・先輩からの依頼）

  morningEvents(): ActionResult {
    const s = this.s;
    const lines: Line[] = [];
    const toasts: Toast[] = [];
    // 先輩から依頼を回してもらうこともある（1週目・佐藤様）
    if (s.week === 1 && !s.cases.sato?.referred && rand(s) < SENIOR_HANDOFF) {
      this.refer('sato', 'takahashi', true);
      lines.push(
        { who: 'senior', text: 'ねえ、ちょっといい？ 高橋さんから私に来た依頼なんだけど、あなたに担当してもらおうと思って。' },
        { who: 'senior', text: '佐藤花子さん、82歳。両膝が悪くて、ベッドから立ち上がるのが大変みたい。お願いできる？', face: 'smile' },
        { who: 'narration', text: '先輩から依頼を回してもらった！ 佐藤様宅へ行けるようになった。' },
      );
      toasts.push({ text: '先輩から：佐藤花子様', tone: 'info' });
    }
    // 決まった日に、ケアマネから依頼の電話
    for (const id of casesOfWeek(s.week)) {
      const def = CASES[id];
      if (def.referral.type !== 'call' || s.cases[id]?.referred || s.day < def.referral.day) continue;
      const cm = def.referral.cm;
      this.refer(id, cm);
      const w = CMS[cm].speaker;
      lines.push(
        { who: 'narration', text: `……プルルル。${CMS[cm].name}から電話だ。` },
        { who: w, text: `${this.cmCalls(cm)}、新しい依頼をお願いしたいの。${def.name}さん、${def.age}歳、${def.care}。` },
        { who: w, text: `${def.summary}` },
        { who: 'narration', text: `新規依頼を受けた！ ${LOCATIONS[def.home].short}へ行けるようになった。` },
      );
      toasts.push({ text: `新規依頼：${def.name}様`, tone: 'info' });
    }
    if (lines.length) this.commit();
    return ok(lines, toasts);
  }

  // ------------------------------------------------------------ 田中様宅（1週目）

  checkTanaka(id: TanakaCheckId): ActionResult {
    const def = TANAKA_CHECKS.find((c) => c.id === id)!;
    if (!this.s.tanaka.checks.includes(id)) this.s.tanaka.checks.push(id);
    this.log(`田中様宅：${def.label}`);
    const lines = [...def.lines.filter((l) => this.s.hints || !(l.who === 'player' && l.text.startsWith('（'))), ...this.spend(this.checkMinutes(def.minutes))];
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
      lines.push(...this.hint([{ who: 'player', text: '（脊柱管狭窄症で前かがみが楽になり、姿勢が変わっていたんだ。道具は同じでも、合わせ方は変わる）' }]));
    } else if (has('height') || has('brake')) {
      lines.push({ who: 'tanaka', text: 'うん、少しは良くなった気がするよ。', face: 'normal' });
    } else {
      lines.push({ who: 'tanaka', text: 'そうか……まあ、様子を見てみるよ。', face: 'worry' });
    }
    if (this.s.day > 3) lines.push({ who: 'tanaka', text: 'もう少し早く来てくれると、ありがたかったがね。', face: 'worry' });
    if (!this.s.rentals.some((r) => r.client === 'tanaka')) {
      this.s.rentals.push({ client: 'tanaka', product: 'walker', label: '田中様（スマイルウォーカー）' });
      lines.push({ who: 'tanaka', text: 'これならもう少し使い続けてみるよ。解約の話は取り消しだ。' });
    }
    this.log('田中様宅：モニタリング対応');
    lines.push(...this.spend(20));
    this.commit();
    return ok(lines);
  }

  // ------------------------------------------------------------ 鈴木様宅（1週目）

  checkSuzuki(id: SuzukiCheckId): ActionResult {
    const def = SUZUKI_CHECKS.find((c) => c.id === id)!;
    if (!this.s.suzuki.checks.includes(id)) this.s.suzuki.checks.push(id);
    this.log(`鈴木様宅：${def.label}`);
    const lines = [...def.lines.filter((l) => this.s.hints || !(l.who === 'player' && l.text.startsWith('（'))), ...this.spend(this.checkMinutes(def.minutes))];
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
      lines.push(suzukiGood(this.s)
        ? { who: 'suzuki', text: 'まあ、両手で押すとこんなに安心なのね！ 疲れたら座れるのもうれしいわ。', face: 'smile' }
        : { who: 'suzuki', text: '歩きやすくはなったけれど……ちょっと手首が疲れるし、坂道が怖いわね。', face: 'worry' });
      toasts.push({ text: 'レンタル開始：鈴木様（スマイルウォーカー）', tone: 'info' });
    } else if (product === 'stick') {
      this.s.rentals.push({ client: 'suzuki', product: 'stick', label: '鈴木様（よつあしステッキ）' });
      lines.push({ who: 'suzuki', text: '杖よりは安定するけれど……スーパーまでは、やっぱり不安ねえ。', face: 'worry' });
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
    return BASE_DAILY_INCOME + this.s.rentals.reduce((a, r) => a + (PRODUCTS[r.product].rentPerDay ?? 0) + (r.option ? OPTIONS[r.option].rentPerDay : 0), 0);
  }

  buy(id: ShopItemId): ActionResult {
    const item = SHOP_ITEMS.find((i) => i.id === id)!;
    this.s.money -= item.price;
    this.s.spent += item.price;
    this.s.owned.push(id);
    this.log(`購入：${item.name}（${fmtYen(item.price)}）`);
    this.commit();
    return ok([{ who: 'senior', text: `${item.name}ね。いい買い物だと思うわ。上手に使ってね。`, face: 'smile' }], [{ text: `購入：${item.name}`, tone: 'info' }]);
  }

  adminMinutes(): number {
    return this.s.helpedDays.includes(this.dk) ? 30 : ADMIN_LEN;
  }

  doAdmin(): ActionResult {
    this.s.adminDone = true;
    const lines = this.spend(this.adminMinutes());
    this.log('事務処理（記録・計画書作成）');
    this.commit();
    return ok([{ who: 'narration', text: `訪問記録と計画書をまとめた。（〜${fmtTime(this.s.time)}）` }, ...lines]);
  }

  /** 中村先輩の助言（ヒントなしのときは、ぼかした言い方） */
  seniorHint(): Line[] {
    const s = this.s;
    const L = (text: string): Line => ({ who: 'senior', text });
    const pending = casesOfWeek(s.week).find((id) => s.cases[id]?.referred && this.caseMode(id) === 'monitor');
    if (pending) return [L(`${CASES[pending].name}様のモニタリングの時期よ。生活がどう変わったか、見てきてね。`)];
    if (s.week === 1 && !s.tanaka.done && s.day <= 3) return [L('田中様のモニタリング、期限は水曜までよ。既存の利用者さんを後回しにしないでね。')];
    if (s.week === 1 && !s.cases.sato?.referred) {
      return [L('依頼はね、何度も通って顔を覚えてもらってからよ。同じ日に何度も行くより、毎日少しずつ顔を出すの。'), L('ケアマネさんの困りごとを聞くのも大事。そこから依頼につながるわ。')];
    }
    const assess = casesOfWeek(s.week).find((id) => s.cases[id]?.referred && !s.cases[id]?.proposal);
    if (assess) {
      const c = CASES[assess];
      return s.hints
        ? [L(`${c.name}様は「${c.goal}」が希望ね。病気は${c.disease === 16 ? '変形性膝関節症' : '特定疾病のひとつ'}。病気の特徴が、動作にどう出ているかを見て。`), L('据置型の手すりはベッドの枕元側、座った位置のすぐ横に置くのが基本。浴室なら、まひのない側の手で握れる位置よ。')]
        : [L(`${c.name}様のお宅では、まず本人の希望。それから、どこで・どの向きで力を入れているかをよく見てね。`)];
    }
    for (const id of casesOfWeek(s.week)) {
      const cm = s.cases[id]?.referredBy;
      if (cm && s.cases[id]?.proposal && !s.reported.includes(`${cm}:${id}-install`)) return [L(`${CASES[id].name}様の設置、${CMS[cm].name}への報告を忘れずにね。`)];
    }
    if (s.week === 1 && !s.suzuki.referred) return [L('いい報告は、隣の席のケアマネさんも聞いているものよ。紹介につながることもあるわ。')];
    return [L('いい調子よ。困ったら、いつでも相談してね。')];
  }

  /** 西野さんの設置の助言（ヒントなしのときは、ぼかした言い方） */
  nishinoAdvice(): Line[] {
    const w = 'nishino' as const;
    if (!this.s.hints) return [{ who: w, text: '手すりはな、「その人がどこで、どの向きで力を入れるか」で場所が決まるんだ。あとは自分の目で見てこい。', face: 'smile' }];
    return [
      { who: w, text: '手すりは「その人がどこで、どの向きで力を入れるか」で場所が決まる。ベッドなら座った位置のすぐ横、つまり枕元側だ。' },
      { who: w, text: 'ナイスポジションバーには付属の手すりも付けられる。立ち上がりにはウェーブ型、扉の前ならD型、介助が要るトイレなら跳ね上げ式、長い所は連結バーだ。' },
      { who: w, text: '浴室ならシャワーチェア・滑り止め・浴槽台・浴槽手すりのセットで考える。まひがある人は、使えるほうの手で握れる位置にな。', face: 'smile' },
    ];
  }

  // ------------------------------------------------------------ 社内コミュニケーション

  staffTopics(id: StaffId): string[] {
    const s = this.s;
    const t: string[] = [];
    for (const cid of casesOfWeek(s.week)) {
      const st = s.cases[cid];
      if (!st?.referred) continue;
      if (!st.viaSenior) t.push(`${cid}-referral`);
      if (st.proposal) t.push(`${cid}-install`);
      if (st.monitored) t.push(`${cid}-monitor`);
    }
    if (s.week === 1) {
      if (s.tanaka.done) t.push('tanaka-done');
      if (s.suzuki.referred) t.push('suzuki-referral');
      if (s.suzuki.done) t.push('suzuki-done');
    }
    if (Object.entries(s.urgents).some(([k, v]) => k.startsWith(`w${s.week}:`) && v === 'now')) t.push(`w${s.week}-urgent`);
    return t.filter((x) => !s.staffReported.includes(`${id}:${x}`));
  }

  private topicText(t: string): string {
    const s = this.s;
    if (t === 'tanaka-done') return '田中様のモニタリングに行ってきました。歩行車のハンドルの高さを調整しました。';
    if (t === 'suzuki-referral') return '隣の席のケアマネさんから、鈴木和子様をご紹介いただきました。';
    if (t === 'suzuki-done') return '鈴木様に歩行のための用具を納品しました。';
    if (t.endsWith('-urgent')) return 'ケアマネさんからの急ぎの依頼に、その日のうちに対応してきました。';
    const [id, kind] = t.split('-') as [CaseId, string];
    const c = CASES[id];
    const st = s.cases[id]!;
    if (kind === 'referral') return `${st.referredBy ? CMS[st.referredBy].name : 'ケアマネ'}から、${c.name}様の新規依頼をいただきました。`;
    if (kind === 'install') return `${c.name}様のお宅に、福祉用具を${st.proposal!.placements.length}点、試用設置しました。`;
    return `${c.name}様のモニタリング結果は「${judgeFit(caseOf(s, id), st.proposal!).outcome}」でした。`;
  }

  canStaffHelp(id: StaffId): string | null {
    const s = this.s;
    if (STAFF[id].special !== 'admin') return `${STAFF[id].name}には頼めない仕事です。`;
    if (s.adminDone) return '今日の事務処理はもう済んでいます。';
    if (s.helpedDays.includes(this.dk)) return '今日はもう手伝ってもらいました。';
    if (s.urgentHelp.some((h) => h.day === this.dk && h.staff === id)) return '今日は急ぎの対応をお願いしたので、これ以上は頼めません。';
    if (s.staffTrust[id] < HELP_TRUST) return `まだ頼めるほどの関係ではありません（${STAFF[id].name}との信頼度${HELP_TRUST}以上で頼めます）。ふだんから声をかけたり、報告したりしましょう。`;
    return null;
  }

  canAccompany(): string | null {
    const s = this.s;
    if (s.accompanyDays.includes(this.dk)) return '今日はもう同行をお願いしています。';
    if (s.urgentHelp.some((h) => h.day === this.dk && h.staff === 'nishino')) return '西野さんは急ぎの対応に出ていて、今日は同行できません。';
    if (s.staffTrust.nishino < 30) return '「悪い、今日は自分の訪問で手一杯なんだ」と断られてしまった。（西野さんとの信頼度30以上で頼めます）';
    if (s.money < ACCOMPANY_FEE) return `同行費（${fmtYen(ACCOMPANY_FEE)}）が足りません。`;
    return null;
  }

  doStaff(id: StaffId, action: StaffActionId): ActionResult {
    const s = this.s;
    const def = STAFF[id];
    const act = STAFF_ACTIONS.find((a) => a.id === action)!;
    const key = `${this.dk}:${id}:${action}`;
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
      const isImportant = (t: string) => /-(referral|install|monitor)$/.test(t);
      let topics = this.staffTopics(id);
      if (id === 'nishino') topics = [];
      if (id === 'yamaguchi') topics = topics.filter(isImportant);
      if (id === 'kikuchi') {
        const notYet = topics.filter((t) => !s.staffReported.includes(`nakamura:${t}`));
        if (notYet.length) {
          lines.push({ who: 'player', text: this.topicText(notYet[0]) }, { who, text: 'その話、中村にはもう報告したのか？ まずは指導係に報告しなさい。順番を間違えるな。', face: 'worry' });
          topics = [];
        } else topics = topics.filter(isImportant);
      }
      if (!topics.length && !lines.length) lines.push(STAFF_REPORT_NONE[id]);
      const per = id === 'nakamura' ? 6 : 3;
      for (const t of topics) {
        s.staffReported.push(`${id}:${t}`);
        lines.push({ who: 'player', text: this.topicText(t) });
        gain += per;
      }
      if (topics.length) {
        lines.push(id === 'kikuchi'
          ? { who, text: 'わかった。結果をこまめに上げてくれるのは助かる。', face: 'smile' }
          : id === 'yamaguchi'
            ? { who, text: '報告ありがとう！ 状況がわかると、こっちもフォローしやすいよ。', face: 'smile' }
            : { who, text: '教えてくれてありがとう。何かあったら手伝うからね。', face: 'smile' });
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
      s.accompanyDays.push(this.dk);
      s.money -= ACCOMPANY_FEE;
      s.spent += ACCOMPANY_FEE;
      lines.push(...STAFF_HELP_LINES[id], { who: 'narration', text: `今日の利用者宅への訪問に、西野さんが同行してくれる。設置も早く終わる。（同行費 ${fmtYen(ACCOMPANY_FEE)}）${s.hints ? '置き場所の良し悪しも、その場で教えてくれる。' : ''}` });
      toasts.push({ text: `同行費 -${fmtYen(ACCOMPANY_FEE)}`, tone: 'down' });
      this.log('西野さんに同行を依頼');
    } else {
      const why = this.canStaffHelp(id);
      if (why) {
        lines.push({ who: 'narration', text: why });
        this.commit();
        return ok(lines);
      }
      s.helpedDays.push(this.dk);
      lines.push(...STAFF_HELP_LINES[id], { who: 'narration', text: '今日の事務処理は30分で済むようになった。' });
      this.log(`${def.name}に書類整理を手伝ってもらう`);
    }
    this.staffChange(id, gain, toasts);
    if (action !== 'help' && action !== 'accompany') this.log(`${def.name}：${act.label}`);
    lines.push(...this.spend(act.minutes));
    this.commit();
    return ok(lines, toasts);
  }

  // ------------------------------------------------------------ 突発の依頼（急ぎの電話）

  private urgentKey(u: UrgentDef): string {
    return `w${u.week}:${u.id}`;
  }

  nextUrgent(force = false): UrgentDef | null {
    const s = this.s;
    if (s.finished) return null;
    return URGENTS.find((u) => u.week === s.week && u.day === s.day && !s.urgents[this.urgentKey(u)] && (force || s.time >= u.after)) ?? null;
  }

  urgentHeavyDay(): boolean {
    return URGENTS.filter((u) => u.week === this.s.week && u.day === this.s.day).length >= 2;
  }

  canAskUrgentHelp(id: StaffId): string | null {
    const s = this.s;
    const name = STAFF[id].name;
    if (STAFF[id].special === null) return `${name}には頼めません。`;
    if (s.urgentHelp.some((h) => h.day === this.dk)) return 'もう今日は一度助けてもらいました。';
    if (id === 'nishino' && s.accompanyDays.includes(this.dk)) return '西野さんは今日、あなたの同行で手が空いていません。';
    if (id === 'nakamura' && s.helpedDays.includes(this.dk)) return '中村先輩は、あなたの書類整理を手伝っていて手が空いていません。';
    if (s.staffTrust[id] < HELP_TRUST) return `「ごめん、今は手が離せないんだ……」と断られてしまった。（${name}との信頼度が${HELP_TRUST}以上なら引き受けてもらえます）`;
    return null;
  }

  respondUrgent(u: UrgentDef, choice: 'now' | 'later' | 'help', staff?: StaffId): ActionResult {
    const s = this.s;
    s.urgents[this.urgentKey(u)] = choice;
    const lines: Line[] = [];
    const toasts: Toast[] = [];
    const who = CMS[u.cm].speaker;
    if (choice === 'now') {
      lines.push({ who: 'player', text: 'わかりました。すぐに伺います！' }, { who: 'narration', text: `${u.doneText}（移動・作業 ${u.minutes}分）` }, { who, text: 'もう対応してくれたの？ 本当に助かったわ！', face: 'smile' });
      this.trustChange(u.cm, 8, toasts, '（急ぎの対応）');
      lines.push(...this.spend(u.minutes));
      this.log(`急ぎ：${u.title}をその日のうちに対応`);
    } else if (choice === 'help' && staff) {
      const st = STAFF[staff];
      s.urgentHelp.push({ day: this.dk, staff });
      lines.push(
        { who: 'player', text: `${st.name}、急ぎの対応をお願いできませんか……？` },
        { who: st.speaker, text: 'わかった、こっちは任せて。あなたは今の予定を続けて。', face: 'smile' },
        { who: 'narration', text: `${st.name}が代わりに対応してくれた。${u.doneText}` },
        { who, text: 'お店のほかの方が来てくれたわ。チームで動いてくれて助かる。', face: 'smile' },
      );
      this.trustChange(u.cm, 4, toasts, '（同僚が対応）');
      this.log(`急ぎ：${u.title}を${st.name}に依頼`);
    } else {
      lines.push({ who: 'player', text: '申し訳ありません、今日は予定が詰まっていて……明日の朝いちばんに伺います。' }, { who, text: 'そう……。ご家族には、使わないよう伝えておくわ。', face: 'worry' });
      this.trustChange(u.cm, -4, toasts);
      this.log(`急ぎ：${u.title}は翌日の対応に`);
    }
    this.commit();
    return ok(lines, toasts);
  }

  // ------------------------------------------------------------ 次にやること

  suggest(): { text: string; dest: LocationId | null } {
    const s = this.s;
    const here = s.location;
    const go = (dest: LocationId, text: string) => ({ text, dest: dest === here ? null : dest });
    for (const id of casesOfWeek(s.week)) {
      if (s.cases[id]?.referred && s.cases[id]?.proposal && !s.cases[id]?.monitored && this.caseMode(id) === 'monitor') return go(CASES[id].home, `${CASES[id].name}様のモニタリング（生活の様子を確認する）`);
    }
    if (s.week === 1 && !s.tanaka.done && s.day <= 3) return go('tanakaHome', `田中様のモニタリング（期限は水曜${s.day === 3 ? '＝今日' : ''}）`);
    for (const cm of Object.keys(CMS) as CmId[]) if (this.salesTopics(cm).own.length) return go(CMS[cm].office, `${CMS[cm].name}に報告する（利用者報告）`);
    for (const id of casesOfWeek(s.week)) if (s.cases[id]?.referred && !s.cases[id]?.proposal) return go(CASES[id].home, `${CASES[id].name}様のアセスメントと提案`);
    if (s.week === 1 && !s.cases.sato?.referred) return go(s.familiar.ito.length <= s.familiar.takahashi.length ? 'aozora' : 'sakura', 'ケアマネに営業する（何度か通って顔を覚えてもらうと、依頼につながる）');
    if (this.staffTopics('nakamura').length) return go('store', '店に戻って、中村先輩に報告する');
    if (s.week === 1 && s.suzuki.referred && !s.suzuki.done) return go('suzukiHome', '鈴木様を訪問する');
    if (!s.adminDone && s.time >= 15 * 60) return go('store', '店に戻って事務処理をする');
    return go('store', s.day >= LAST_DAY ? '店に戻って、今週の業務を終える' : '店に戻って今日の業務を終える');
  }

  // ------------------------------------------------------------ 1日の終わり・週の終わり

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
      s.overtimeLog.push({ day: s.day, week: s.week, minutes: ot });
      this.staffChange('yamaguchi', -OVERTIME_PENALTY, toasts);
      this.staffChange('kikuchi', -OVERTIME_PENALTY, toasts);
      this.log(`残業 ${ot}分`);
      toasts.push({ text: `本日の残業 ${ot}分`, tone: 'down' });
      lines.push(s.rushDays.includes(this.dk)
        ? { who: 'kikuchi', text: `今日は${ot}分の残業だな。利用者対応を優先したのはわかる。だが、残業が続けば体を壊す。段取りで減らせないか考えてみろ。` }
        : { who: 'kikuchi', text: `今日は${ot}分の残業か。段取りで防げた残業じゃないのか？`, face: 'worry' });
      lines.push({ who: 'yamaguchi', text: '遅くまでおつかれさま。明日は早めに上がれるように、一緒に予定を考えよう。' });
    }
    const plan = this.todayPlan();
    if (plan.list.length) {
      if (plan.step >= plan.list.length) {
        s.dandori = clamp(s.dandori + 8, 0, 100);
        lines.push({ who: 'senior', text: '今日は予定どおりに回れたわね。段取り上手！', face: 'smile' });
        toasts.push({ text: '段取り評価 +8', tone: 'up' });
      } else {
        s.dandori = clamp(s.dandori - 3, 0, 100);
        lines.push({ who: 'senior', text: '予定を全部は回れなかったみたいね。移動時間も考えて計画してみて。' });
        toasts.push({ text: '段取り評価 -3', tone: 'down' });
      }
    }
    // 水曜：田中様のモニタリング放置 → 解約
    if (s.week === 1 && s.day === 3 && !s.tanaka.done && !s.tanaka.neglected) {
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
    // 水曜の夕方：まだ依頼がなければ先輩が紹介（主要ストーリーは必ず体験できる）
    if (s.week === 1 && s.day === 3 && !s.cases.sato?.referred) {
      this.refer('sato', 'takahashi', true);
      lines.push(
        { who: 'senior', text: 'おつかれさま。高橋さんから私に相談があった佐藤花子さんの件、あなたが担当してみて。' },
        { who: 'senior', text: '依頼はね、通い続けた人のところに来るものよ。来週は自分の力でもらえるように、ケアマネさんとの関係を作っていこうね。' },
        { who: 'narration', text: '先輩の紹介で、佐藤花子様を担当することになった。' },
      );
      toasts.push({ text: '先輩の紹介：佐藤花子様', tone: 'info' });
    }
    const income = this.dailyIncome();
    s.money += income;
    s.income.push({ day: s.day, week: s.week, amount: income });
    lines.push({ who: 'narration', text: `本日のレンタル収入：${fmtYen(income)}（担当分${s.rentals.length}点＋お店のほかの利用者さん分）。所持金 ${fmtYen(s.money)}` });
    toasts.push({ text: `レンタル収入 +${fmtYen(income)}`, tone: 'up' });

    const report = this.makeReport(income, ot);
    s.reports.push(report);
    if (s.day >= LAST_DAY) {
      s.finished = true;
      s.screen = 'result';
      const ev = weekEvaluation(s);
      s.weekResults.push({
        week: s.week, total: ev.total, satisfaction: satisfaction(s), cmTrust: avgTrust(s.trust), staffTrust: avgTrust(s.staffTrust),
        dandori: s.dandori, overtime: s.overtimeLog.filter((o) => o.week === s.week).reduce((a, b) => a + b.minutes, 0),
        income: s.income.filter((i) => i.week === s.week).reduce((a, b) => a + b.amount, 0), hints: s.hints,
      });
      this.log(`${s.week}週目の研修を終えた`);
      this.commit();
      return { lines, toasts, report };
    }
    this.startDay(s.day + 1);
    this.commit();
    return { lines, toasts, report };
  }

  private startDay(day: number): void {
    const s = this.s;
    s.day = day;
    s.time = DAY_START;
    s.lunchTaken = false;
    s.adminDone = false;
    s.location = 'store';
    s.screen = 'store';
    s.activeCase = null;
    s.dayStart = snapshot(s);
  }

  /** 「来週も続ける」：信頼度・お金・社内の関係を引き継いで2週目へ */
  continueNextWeek(): void {
    const s = this.s;
    s.week += 1;
    s.finished = false;
    s.dandori = Math.max(50, Math.round(s.dandori * 0.8));
    s.rentals = s.rentals.filter((r) => r.client === 'tanaka' || r.client === 'suzuki' || (CASES[r.client as CaseId]?.week ?? 0) < s.week);
    this.startDay(1);
    this.log(`${s.week}週目の研修がはじまった`);
    this.commit();
  }

  private makeReport(income: number, overtime: number): DailyReport {
    const s = this.s;
    const now = snapshot(s);
    const today = s.journal.filter((j) => j.day === s.day && j.week === s.week);
    const visits = today.filter((j) => j.text.includes('へ移動')).map((j) => j.text.replace(/へ移動.*/, ''));
    const notes = today.filter((j) => /新規依頼|紹介|設置|モニタリング|納品|購入|急ぎ/.test(j.text)).map((j) => j.text);
    return {
      day: s.day, visits, cmDelta: now.cmTrust - s.dayStart.cmTrust, staffDelta: now.staffTrust - s.dayStart.staffTrust,
      overtime, income, dandoriDelta: now.dandori - s.dayStart.dandori, notes,
    };
  }

  dayName(): string {
    return DAY_NAMES[this.s.day];
  }
}
