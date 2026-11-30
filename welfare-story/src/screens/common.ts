// HUD・移動メニューなど、複数画面で使う部品

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { audio } from '../core/audio';
import { fmtTime, fmtDuration, DAY_END, dayLabel } from '../core/time';
import { LOCATIONS } from '../data/locations';
import { OFFICES, CMS, GREET_LINES, type OfficeId } from '../data/offices';
import { STAFF } from '../data/staff';
import { CASES, casesOfWeek, SCENE_LABEL, type SceneId } from '../data/cases';
import { fmtYen } from '../core/state';
import type { App } from './app';
import type { Line } from '../data/clients';
import type { Game, Toast, ClientKind } from '../systems/game';

export function renderHud(app: App): void {
  const s = app.game.s;
  const hud = app.ui.hud;
  hud.replaceChildren();
  if (s.screen === 'title') return;
  const left = Math.max(0, DAY_END - s.time);
  const gauge = (id: OfficeId) => {
    const t = app.game.officeTrust(id);
    return h('div', { class: 'gauge', title: `${OFFICES[id].name} 信頼度（平均） ${t}` },
      h('span', { class: `gauge-name ${id}` }, OFFICES[id].name.replace('居宅', '')),
      h('span', { class: 'gauge-bar' }, h('span', { class: `gauge-fill ${id}`, style: `width:${t}%` })),
      h('span', { class: 'gauge-num' }, String(t)),
    );
  };
  hud.append(
    h('div', { class: 'hud-time window small' },
      h('span', { class: 'hud-day' }, dayLabel(s.week, s.day)),
      h('span', { class: 'hud-clock' }, fmtTime(s.time)),
      h('span', { class: `hud-left ${s.time > DAY_END ? 'ot' : ''}` }, s.finished ? '' : s.time > DAY_END ? `残業中 ${fmtDuration(s.time - DAY_END)}` : `残り${fmtDuration(left)}`),
    ),
    h('div', { class: 'hud-loc window small' }, LOCATIONS[s.location].short),
    h('div', { class: 'hud-money window small', title: '所持金' }, fmtYen(s.money)),
    h('div', { class: 'hud-trust window small' }, gauge('sakura'), gauge('aozora')),
    h('button', { class: 'hud-menu btn small', 'aria-label': 'メニュー', onclick: () => openMenu(app) }, 'メニュー'),
  );
}

export function openMenu(app: App): void {
  if (app.ui.busy) return;
  audio.play('click');
  const s = app.game.s;
  const plan = app.game.todayPlan();
  const planEl = plan.list.length
    ? h('ol', { class: 'todo' }, ...plan.list.map((l, i) => h('li', { class: i < plan.step ? 'ok' : '' }, LOCATIONS[l].short)))
    : h('p', { class: 'note' }, '今日は予定を立てていません。');
  const todoItems: HTMLElement[] = [];
  if (s.week === 1) todoItems.push(h('li', { class: s.tanaka.done ? 'ok' : '' }, `田中様のモニタリング（期限：水曜）${s.tanaka.done ? ' … 済' : ''}`));
  for (const id of casesOfWeek(s.week)) {
    const st = s.cases[id];
    if (!st?.referred) continue;
    const c = CASES[id];
    todoItems.push(h('li', { class: st.monitored ? 'ok' : '' }, `${c.name}様：${!st.proposal ? 'アセスメント・提案' : !st.monitored ? 'モニタリング（設置の2日後）' : '対応済み'}`));
  }
  if (s.week === 1 && !s.cases.sato?.referred) todoItems.push(h('li', {}, '新規依頼の獲得（居宅営業）'));
  if (s.week === 1 && s.suzuki.referred) todoItems.push(h('li', { class: s.suzuki.done ? 'ok' : '' }, `鈴木様への訪問・納品${s.suzuki.done ? ' … 済' : ''}`));
  todoItems.push(h('li', { class: s.lunchTaken ? 'ok' : '' }, `昼休憩（60分）${s.lunchTaken ? ' … 済' : ''}`));
  todoItems.push(h('li', { class: s.adminDone ? 'ok' : '' }, `事務処理（店舗）${s.adminDone ? ' … 済' : ''}`));
  const todo = h('ul', { class: 'todo' }, ...todoItems);
  const journal = h('ol', { class: 'journal' }, ...s.journal.slice(-12).map((j) => h('li', {}, `${dayLabel(j.week, j.day)} ${fmtTime(j.time)}　${j.text}`)));
  const soundBtn = h('button', {
    class: 'btn small',
    onclick: () => {
      audio.setEnabled(!audio.enabled);
      soundBtn.textContent = `音：${audio.enabled ? 'ON' : 'OFF'}`;
    },
  }, `音：${audio.enabled ? 'ON' : 'OFF'}`);
  const body = h('div', { class: 'menu-body' },
    h('h3', {}, '今日の予定'), planEl,
    h('h3', {}, 'やること'), todo,
    h('h3', {}, 'お店の状況'),
    h('p', {}, `所持金 ${fmtYen(s.money)}／レンタル中（担当分）${s.rentals.length}点／1日の見込み収入 ${fmtYen(app.game.dailyIncome())}`),
    h('h3', {}, '業務日誌'), s.journal.length ? journal : h('p', {}, 'まだ記録はありません。'),
    h('div', { class: 'menu-row' }, soundBtn, h('span', { class: 'note' }, '進行状況は自動でセーブされます。')),
  );
  void app.ui.modal('メニュー', body, [
    { label: 'タイトルへ戻る', onClick: () => app.backToTitle() },
    { label: 'ゲームに戻る', primary: true },
  ]);
}

/** 移動先の一覧 */
export function travelGroup(app: App, title = '移動する'): HTMLElement {
  const g = app.game;
  const list = g.destinations();
  return h('div', { class: 'group travel' },
    h('div', { class: 'group-title' }, title),
    h('div', { class: 'btn-grid' }, ...list.map((d) => {
      const L = LOCATIONS[d.id];
      const plan = g.todayPlan();
      const next = plan.list[plan.step] === d.id;
      const cid = g.caseAt(d.id);
      const pending = next ? '次の予定' : d.id === 'tanakaHome' && !g.s.tanaka.done ? '要訪問' : cid && g.caseMode(cid) === 'monitor' ? 'モニタリング' : cid && !g.s.cases[cid]?.proposal ? '新規' : '';
      return actionBtn(app.ui, {
        label: L.short + (pending ? `【${pending}】` : ''),
        sub: `移動${d.minutes}分`,
        primary: next,
        disabled: d.blocked,
        onClick: () => {
          const go = async () => {
            audio.play('move');
            const r = g.moveTo(d.id);
            await afterAction(app, { lines: [...r.lines, ...arrivalLines(g)], toasts: r.toasts });
          };
          const kind = clientKindOf(d.id);
          if (kind) clientGuard(app, d.minutes, kind, go, d.id);
          else void go();
        },
      });
    })),
  );
}

export function header(title: string, sub?: string): HTMLElement {
  return h('div', { class: 'panel-head' }, h('h2', {}, title), sub ? h('p', { class: 'panel-sub' }, sub) : null);
}

/** 行動後の共通処理：会話→トースト→再描画 */
export async function afterAction(app: App, r: { lines: Line[]; toasts: Toast[] }): Promise<void> {
  app.render();
  await app.ui.say(r.lines);
  app.ui.toast(r.toasts);
  app.render();
  if (app.game.nextUrgent()) await handleUrgent(app);
}

function clientKindOf(id: string): ClientKind | null {
  if (id === 'tanakaHome') return 'tanaka';
  if (id === 'suzukiHome') return 'suzuki';
  const c = (Object.keys(CASES) as (keyof typeof CASES)[]).find((k) => CASES[k].home === id);
  return c ?? null;
}

/** 絵の左上の、場面切り替えタブ（寝室・廊下・トイレなど） */
export function sceneTabs(app: App, scenes: SceneId[], current: SceneId, onPick: (s: SceneId) => void): void {
  if (scenes.length < 2) return;
  app.ui.sceneNav.append(h('div', { class: 'scene-tabs' }, h('span', { class: 'st-label' }, '場面：'), ...scenes.map((sc) => h('button', {
    class: `scene-tab ${sc === current ? 'on' : ''}`,
    onclick: () => {
      if (app.ui.busy) return;
      audio.play('click');
      onPick(sc);
    },
  }, SCENE_LABEL[sc]))));
}

/**
 * 利用者対応の前の確認。事務処理・休憩の時間が足りない場合は「残業になります」と確認し、
 * 利用者対応を優先できる（20時を過ぎる場合のみ不可）。
 */
export function clientGuard(app: App, minutes: number, kind: ClientKind, run: () => void | Promise<void>, dest?: Parameters<Game['clientCheck']>[1]): void {
  const g = app.game;
  const c = g.clientCheck(minutes, dest);
  if (c.blocked) {
    void app.ui.say([{ who: 'narration', text: c.blocked }]);
    return;
  }
  if (c.overtime <= 0 || g.s.rushDays.includes(g.dk)) {
    void run();
    return;
  }
  audio.play('warn');
  void app.ui.modal('残業になりますが、対応しますか？', h('div', {},
    h('p', {}, `この対応をすると、事務処理${g.s.lunchTaken ? '' : '・休憩'}を含めて約${fmtDuration(c.overtime)}の残業になる見込みです。`),
    h('p', {}, '利用者対応を優先すると、担当ケアマネからの信頼は上がります。一方で、残業すると店長・部長からの評価は下がります。'),
  ), [
    { label: 'やめておく' },
    {
      label: '利用者対応を優先する',
      primary: true,
      onClick: () => {
        app.ui.toast(g.acceptRush(kind));
        void run();
      },
    },
  ]);
}

/** 突発の依頼（急ぎの電話）。force=true なら時刻に関係なく発生させる（退勤前など） */
export async function handleUrgent(app: App, force = false): Promise<void> {
  const g = app.game;
  const u = g.nextUrgent(force);
  if (!u) return;
  await app.ui.say(u.lines);
  const can = g.clientCheck(u.minutes);
  const heavy = g.urgentHeavyDay();
  await new Promise<void>((resolve) => {
    const finish = (r: ReturnType<typeof g.respondUrgent>) => void afterAction(app, r).then(resolve);
    const refused = new Set<string>();
    const helpBtns = (): { label: string; onClick: () => void }[] => heavy
      ? (['nakamura', 'nishino'] as const).filter((id) => !refused.has(id)).map((id) => ({
          label: `ヘルプ：${STAFF[id].name}に頼む`,
          onClick: () => {
            const why = g.canAskUrgentHelp(id);
            if (why) {
              refused.add(id);
              void app.ui.say([{ who: STAFF[id].speaker, text: id === 'nakamura' ? 'ごめんね、今はちょっと……。' : '悪い、今は無理だ……。', face: 'worry' }, { who: 'narration', text: why }]).then(() => {
                // 断られたら、ほかの方法を選び直す
                handleUrgentChoice();
              });
              return;
            }
            finish(g.respondUrgent(u, 'help', id));
          },
        }))
      : [];
    const handleUrgentChoice = () => {
      void app.ui.modal(`急ぎの依頼：${u.title}`, h('div', {},
        h('p', {}, `${CMS[u.cm].name}からの依頼です。`),
        h('p', {}, can.blocked ? 'もう20時に近いため、今日は伺えません。' : `すぐ向かうと${u.minutes}分かかります${can.overtime > 0 ? `（約${fmtDuration(can.overtime)}の残業見込み）` : ''}。`),
        heavy ? h('p', { class: 'note' }, '今日は急ぎの依頼が重なっています。中村先輩か西野さんに「ヘルプ」を頼むこともできます（断られることもあります）。') : null,
      ), [
        { label: '明日の朝いちばんに伺う', onClick: () => finish(g.respondUrgent(u, 'later')) },
        ...helpBtns(),
        ...(can.blocked ? [] : [{ label: `すぐに向かう（${u.minutes}分）`, primary: true, onClick: () => {
          if (can.overtime > 0) app.ui.toast(g.acceptRush('urgent'));
          finish(g.respondUrgent(u, 'now'));
        } }]),
      ]);
    };
    handleUrgentChoice();
  });
  // 同じ時間帯にもう1件あれば続けて
  if (g.nextUrgent(force)) await handleUrgent(app, force);
}

/** 次にやることの案内（スクロールせずに次へ進めるように） */
export function guide(app: App): HTMLElement {
  const g = app.game;
  const sg = g.suggest();
  return h('div', { class: 'guide' },
    h('span', { class: 'g-label' }, '次にやること'),
    h('span', { class: 'g-text' }, sg.text),
    sg.dest
      ? actionBtn(app.ui, {
          label: `${LOCATIONS[sg.dest].short}へ`,
          primary: true,
          disabled: (() => {
            const d = g.destinations().find((x) => x.id === sg.dest);
            return d ? d.blocked : null;
          })(),
          onClick: () => {
            const d = g.destinations().find((x) => x.id === sg.dest)!;
            const go = async () => {
              audio.play('move');
              const r = g.moveTo(d.id);
              await afterAction(app, { lines: [...r.lines, ...arrivalLines(g)], toasts: r.toasts });
            };
            const kind = clientKindOf(d.id);
            if (kind) clientGuard(app, d.minutes, kind, go, d.id);
            else void go();
          },
        })
      : null,
  );
}

/** 到着時の会話 */
/** 利用者さんからの呼び方：3回目の訪問から名前で呼んでくれる */
export function callMe(g: Game, home: string): string {
  const s = g.s;
  const n = Object.entries(s.visits).filter(([k]) => k.endsWith(`:${home}`)).reduce((a, [, v]) => a + v, 0);
  return n >= 3 && s.playerName ? `${s.playerName}さん` : 'パナ・ビー・エムさん';
}

/** 到着時の会話 */
export function arrivalLines(g: Game): Line[] {
  const s = g.s;
  const loc = s.location;
  if (loc === 'sakura' || loc === 'aozora') {
    if ((s.visits[`${g.dk}:${loc}`] ?? 0) > 1) return [];
    const first = OFFICES[loc].cms[0];
    return g.familiarity(first) >= 2 ? [{ who: CMS[first].speaker, text: `あら、${g.cmCalls(first)}。いらっしゃい。`, face: 'smile' }] : GREET_LINES[loc];
  }
  if (loc === 'tanakaHome') {
    return s.tanaka.done
      ? [{ who: 'tanaka', text: `おう、${callMe(g, 'tanakaHome')}。また来てくれたのか。調子はいいよ。`, face: 'smile' }]
      : [{ who: 'tanaka', text: `おお、${callMe(g, 'tanakaHome')}か。待ってたよ。`, face: 'smile' }, { who: 'player', text: '（歩行車の使い方に不安があるとのこと。まずは様子を確認しよう）' }];
  }
  if (loc === 'suzukiHome') {
    return s.suzuki.done
      ? [{ who: 'suzuki', text: `あら、${callMe(g, 'suzukiHome')}。歩行車のおかげで、毎日が楽しいわ。`, face: 'smile' }]
      : [{ who: 'suzuki', text: 'まあ、わざわざありがとう。鈴木です。どうぞ上がって。', face: 'smile' }, { who: 'player', text: '（外出が不安とのこと。まずは様子を確認しよう）' }];
  }
  const id = g.caseAt(loc);
  if (!id) return [];
  const c = CASES[id];
  const st = s.cases[id]!;
  const mode = g.caseMode(id);
  const name = callMe(g, loc);
  if (mode === 'assess' && !st.checks.length) return [...c.greet, { who: 'player', text: '（気になるところをタップして確認しよう。確認には時間がかかる）' }];
  if (mode === 'waiting') return [{ who: c.familySpeaker, text: `あら、${name}、また来てくださったんですね。いま、使ってみているところです。` }];
  if (mode === 'monitor') return [{ who: c.familySpeaker, text: `${name}、お待ちしていました。使ってみた様子をお伝えしますね。` }, ...(name.includes('パナ') ? [] : [{ who: c.speaker, text: `${name}、いつもありがとうね。`, face: 'smile' as const }])];
  return [{ who: c.speaker, text: `${name}、こんにちは。` }];
}
