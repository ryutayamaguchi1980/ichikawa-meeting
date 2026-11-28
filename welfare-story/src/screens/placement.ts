// 5. 商品選定・設置画面（間取り図）

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { Pix } from '../gfx/pixel';
import { paintPlan, SW, SH } from '../gfx/scenes';
import { drawProductIcon } from '../gfx/items';
import { PRODUCTS, PRODUCT_ORDER, type ProductId } from '../data/products';
import { POSITIONS, POSITION_ORDER, ADJUSTMENTS, PLAN, type PositionId, type AdjustId } from '../data/floorplan';
import { SATO_CHECKS, type Line, type SatoCheckId } from '../data/clients';
import { judgeFit, missingSafetyChecks } from '../systems/evaluation';
import { audio } from '../core/audio';
import { header, afterAction } from './common';
import type { App } from './app';

interface Draft {
  /** undefined=未選択, null=福祉用具を使わない */
  product: ProductId | null | undefined;
  position: PositionId | null;
  adjustments: AdjustId[];
  explainFamily: boolean;
}

let draft: Draft | null = null;

const checkLabel = (id: SatoCheckId) => SATO_CHECKS.find((c) => c.id === id)!.label;

export function renderPlacement(app: App): void {
  const { ui, game } = app;
  const st = game.s.sato;
  if (!draft) {
    const p = st.proposal;
    draft = p
      ? { product: p.product, position: p.position, adjustments: [...p.adjustments], explainFamily: p.explainFamily }
      : { product: undefined, position: null, adjustments: [], explainFamily: false };
  }
  const d = draft;
  const isRe = !!st.proposal;
  const checks = st.checks;

  ui.paint((p) =>
    paintPlan(p, {
      product: d.product ?? null,
      position: d.position,
      rug: !d.adjustments.includes('removeRug'),
      clothesCase: !d.adjustments.includes('moveCase'),
      showBeam: checks.includes('floor'),
      showRug: checks.includes('rug'),
      showRoute: checks.includes('route'),
    }),
  );
  ui.clearOverlay();
  const label = (x: number, y: number, text: string, cls = '') =>
    ui.overlay.append(h('div', { class: `plan-label ${cls}`, style: `left:${(x / SW) * 100}%;top:${(y / SH) * 100}%` }, text));
  label(PLAN.bedroom.x + 100, PLAN.bedroom.y + 70, '寝室');
  label(PLAN.hall.x + 20, PLAN.hall.y + 30, '廊下');
  label(PLAN.toilet.x + 6, PLAN.toilet.y + 4, 'トイレ');
  label(PLAN.bed.x + 10, PLAN.bed.y + 70, 'ベッド');
  label(PLAN.chest.x + 6, PLAN.chest.y + 2, 'タンス', 'tiny');
  if (checks.includes('floor')) label(PLAN.bedroom.x + 140, PLAN.beamY - 10, '梁（天井）', 'tiny warn');
  if (checks.includes('route')) label(150, 136, '動線', 'tiny route');
  for (const id of POSITION_ORDER) {
    const pos = POSITIONS[id];
    const sel = d.position === id;
    ui.overlay.append(h('button', {
      class: `plan-marker ${sel ? 'on' : ''}`,
      style: `left:${(pos.x / SW) * 100}%;top:${(pos.y / SH) * 100}%`,
      'aria-label': pos.label,
      onclick: () => selectPosition(id),
    }, pos.label.charAt(0)));
  }

  const rerender = () => renderPlacement(app);
  function selectPosition(id: PositionId) {
    if (ui.busy) return;
    if (d.product === undefined || d.product === null) {
      audio.play('warn');
      void ui.say([{ who: 'narration', text: d.product === null ? '福祉用具を使わない提案では、設置場所はありません。' : '先に福祉用具を選んでください。' }]);
      return;
    }
    audio.play('click');
    d.position = id;
    rerender();
  }

  // 商品カード
  const card = (id: ProductId | null) => {
    const def = id ? PRODUCTS[id] : null;
    const cv = h('canvas', { class: 'product-icon' });
    const p = new Pix(cv, 48, 48);
    if (id) drawProductIcon(p, id);
    else {
      p.dither(0, 0, 48, 48, '#fdf3df', '#f3e2c2', 0.35);
      p.rect(12, 30, 24, 10, '#c8604a');
      p.line(10, 14, 38, 42, '#4f9e86');
      p.line(11, 14, 39, 42, '#4f9e86');
    }
    const sel = d.product === id;
    return h('div', { class: `product-card ${sel ? 'on' : ''}` },
      h('button', {
        class: 'product-pick',
        'aria-pressed': String(sel),
        onclick: () => {
          if (ui.busy) return;
          audio.play('click');
          d.product = id;
          if (id === null) d.position = null;
          rerender();
        },
      }, cv, h('span', { class: 'pc-name' }, def ? def.name : '福祉用具を使わない'), h('span', { class: 'pc-kind' }, def ? def.kind : '環境の調整のみ')),
      def ? h('button', { class: 'btn small pc-more', onclick: () => showProduct(id!) }, '詳しく') : null,
    );
  };
  function showProduct(id: ProductId) {
    const def = PRODUCTS[id];
    const cv = h('canvas', { class: 'product-icon big' });
    drawProductIcon(new Pix(cv, 48, 48), id);
    const sec = (t: string, items: string[]) => h('div', { class: 'pd-sec' }, h('h3', {}, t), h('ul', {}, ...items.map((i) => h('li', {}, i))));
    void ui.modal(def.name, h('div', { class: 'product-detail' },
      h('div', { class: 'pd-head' }, cv, h('div', {}, h('div', { class: 'pc-kind' }, def.kind), h('p', {}, def.tagline))),
      sec('特徴', def.features), sec('用途', def.uses), sec('適合条件', def.conditions), sec('注意点', def.cautions),
      h('p', { class: 'note' }, `設置前に必要な確認：${def.requiredChecks.map(checkLabel).join('・')}`),
      h('p', { class: 'note' }, '※ 商品名は仮名称です。'),
    ));
  }

  const posBtns = h('div', { class: 'btn-grid compact' }, ...POSITION_ORDER.map((id) => {
    const pos = POSITIONS[id];
    return h('button', { class: `btn choice-btn ${d.position === id ? 'on' : ''}`, onclick: () => selectPosition(id) },
      h('span', { class: 'btn-label' }, pos.label), h('span', { class: 'btn-sub' }, pos.desc));
  }));

  const adjBtns = h('div', { class: 'btn-grid compact' }, ...(Object.keys(ADJUSTMENTS) as AdjustId[]).map((id) => {
    const a = ADJUSTMENTS[id];
    const unlocked = checks.includes(a.unlockedBy);
    const on = d.adjustments.includes(id);
    return h('button', {
      class: `btn choice-btn ${on ? 'on' : ''} ${unlocked ? '' : 'locked'}`,
      onclick: () => {
        if (ui.busy) return;
        if (!unlocked) {
          audio.play('warn');
          void ui.say([{ who: 'narration', text: `「${checkLabel(a.unlockedBy)}」を確認していないので、この調整が必要かどうか判断できない。` }]);
          return;
        }
        audio.play('click');
        d.adjustments = on ? d.adjustments.filter((x) => x !== id) : [...d.adjustments, id];
        rerender();
      },
    }, h('span', { class: 'btn-label' }, `${on ? '■' : '□'} ${a.label}`), h('span', { class: 'btn-sub' }, unlocked ? a.desc : `未確認（${checkLabel(a.unlockedBy)}）`));
  }));

  const famBtn = h('button', {
    class: `btn choice-btn ${d.explainFamily ? 'on' : ''}`,
    onclick: () => {
      if (ui.busy) return;
      audio.play('click');
      d.explainFamily = !d.explainFamily;
      rerender();
    },
  }, h('span', { class: 'btn-label' }, `${d.explainFamily ? '■' : '□'} 娘さんにも使い方と注意点を説明する`), h('span', { class: 'btn-sub' }, '＋10分'));

  const memo = h('details', { class: 'memo-box' },
    h('summary', {}, `確認できた情報（${checks.length}/${SATO_CHECKS.length}）`),
    h('ul', {}, ...SATO_CHECKS.map((c) => h('li', { class: checks.includes(c.id) ? 'ok' : 'ng' }, checks.includes(c.id) ? c.memo : `${c.label}：未確認`))),
  );

  const minutes = game.installMinutes() + (d.explainFamily ? 10 : 0);
  const install = () => {
    if (d.product === undefined) return void ui.say([{ who: 'narration', text: '福祉用具を選んでください。（使わない場合は「福祉用具を使わない」を選びます）' }]);
    if (d.product && !d.position) return void ui.say([{ who: 'narration', text: '間取り図から設置場所を選んでください。' }]);
    const proposal = { product: d.product, position: d.position, adjustments: d.adjustments, explainFamily: d.explainFamily };
    const missing = missingSafetyChecks({ ...proposal, day: game.s.day }, checks);
    if (missing.length) {
      audio.play('warn');
      void ui.modal('安全確認が不足しています', h('div', {},
        h('p', {}, 'このままでは安全に納品できません。次の項目を確認してください。'),
        h('ul', {}, ...missing.map((m) => h('li', {}, checkLabel(m)))),
        h('p', { class: 'note' }, '重大な安全条件は、確認しないまま設置できません。'),
      ), [
        { label: '選び直す' },
        { label: '確認しに戻る', primary: true, onClick: goBack },
      ]);
      return;
    }
    const why = game.canSpend(minutes);
    if (why) return void ui.say([{ who: 'narration', text: why }]);
    const def = d.product ? PRODUCTS[d.product] : null;
    void ui.modal(isRe ? 'この内容で再提案しますか？' : 'この内容で設置しますか？', h('div', {},
      h('p', {}, `福祉用具：${def ? `${def.name}（${def.kind}）` : '使わない'}`),
      d.position ? h('p', {}, `設置場所：${POSITIONS[d.position].label}`) : null,
      h('p', {}, `環境の調整：${d.adjustments.length ? d.adjustments.map((a) => ADJUSTMENTS[a].label).join('、') : 'なし'}`),
      h('p', {}, `説明：${d.explainFamily ? '花子さんと娘さん' : '花子さんのみ'}`),
      h('p', { class: 'note' }, `所要時間：${minutes}分`),
    ), [
      { label: 'やめる' },
      { label: isRe ? '再提案する' : '設置する', primary: true, onClick: () => void doInstall(proposal) },
    ]);
  };

  async function doInstall(proposal: { product: ProductId | null; position: PositionId | null; adjustments: AdjustId[]; explainFamily: boolean }) {
    const r = game.install(proposal);
    draft = null;
    const lines: Line[] = [];
    if (proposal.product === 'bar') lines.push({ who: 'narration', text: '床と天井の間に突っ張り、緩みがないことを確かめた。' });
    else if (proposal.product === 'tachi') lines.push({ who: 'narration', text: 'ベースを床に置き、ぐらつきがないことを確かめた。' });
    else if (proposal.product === 'walker') lines.push({ who: 'narration', text: '歩行車を組み立て、ブレーキの効きを確かめた。' });
    else lines.push({ who: 'narration', text: '福祉用具は使わず、環境の調整だけを行った。' });
    if (proposal.adjustments.includes('removeRug')) lines.push({ who: 'daughter', text: '敷物は片付けますね。足元が寒くないよう、靴下を用意します。' });
    if (proposal.adjustments.includes('moveCase')) lines.push({ who: 'narration', text: '衣装ケースを部屋の奥へ移し、出入口までの通路を広げた。' });
    lines.push({ who: 'narration', text: proposal.explainFamily ? '花子さんと娘さんに、使い方と注意点を説明した。' : '花子さんに使い方を説明した。' });
    const fit = judgeFit({ ...proposal, day: game.s.day });
    lines.push(fit.solvesStandup
      ? { who: 'sato', text: 'あら……手すりにつかまると、すっと立てるわ。', face: 'smile' }
      : { who: 'sato', text: 'うーん……立ち上がるのは、まだ大変ねえ。', face: 'worry' });
    if (isRe) {
      lines.push({ who: 'player', text: '（再提案した内容で、もう一度生活の様子を確かめよう）' });
      game.goto('result');
    } else {
      lines.push({ who: 'player', text: '3日目に、使い心地を伺いに来ますね。' });
      game.goto('home');
    }
    await afterAction(app, { lines: [...lines, ...r.lines], toasts: r.toasts });
  }

  function goBack() {
    // 選びかけの内容は保持したまま、お宅の確認に戻る
    game.goto('home');
    app.render();
  }

  ui.setPanel(
    header(isRe ? '再提案（商品選定・設置）' : '商品選定・設置', '佐藤花子様のお宅　間取り図'),
    memo,
    h('div', { class: 'group-title' }, '1. 福祉用具を選ぶ'),
    h('div', { class: 'product-grid' }, ...PRODUCT_ORDER.map((id) => card(id)), card(null)),
    h('div', { class: 'group-title' }, '2. 設置場所を選ぶ（間取り図のA〜Dでも選べます）'),
    posBtns,
    h('div', { class: 'group-title' }, '3. 既存環境の調整'),
    adjBtns,
    h('div', { class: 'group-title' }, '4. 説明・フォロー'),
    famBtn,
    h('div', { class: 'btn-grid sticky-actions' },
      actionBtn(ui, { label: 'もう一度確認する', sub: '再評価：お宅の確認に戻る', onClick: goBack }),
      actionBtn(ui, { label: isRe ? '再提案して設置する' : 'この内容で設置する', sub: `${minutes}分`, primary: true, onClick: install }),
    ),
  );
}
