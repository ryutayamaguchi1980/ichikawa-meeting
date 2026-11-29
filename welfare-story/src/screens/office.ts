// 3. 居宅営業画面（事務所には複数のケアマネジャーがいる）

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintOffice } from '../gfx/scenes';
import { CMS, OFFICES, SALES_ACTIONS, type CmId, type OfficeId } from '../data/offices';
import { salesKey } from '../core/state';
import { audio } from '../core/audio';
import { header, travelGroup, afterAction } from './common';
import type { App } from './app';

const selected: Partial<Record<OfficeId, CmId>> = {};

export function renderOffice(app: App): void {
  const { ui, game } = app;
  const s = game.s;
  const office = s.location as OfficeId;
  const def = OFFICES[office];
  const cmId = selected[office] ?? def.cms[0];
  const cm = CMS[cmId];
  ui.paint((p) => paintOffice(p, office, Math.floor(s.time / 60), cmId));
  ui.clearOverlay();
  // 絵の中のケアマネをタップしても選べる
  for (const id of def.cms) {
    const x = CMS[id].seatX;
    ui.hotspot({ x: x - 22, y: 44, w: 44, h: 76 }, CMS[id].name, id === cmId, () => {
      selected[office] = id;
      renderOffice(app);
    }, 'person');
  }

  const chips = h('div', { class: 'cm-chips' }, ...def.cms.map((id) => {
    const c = CMS[id];
    const topics = game.salesTopics(id);
    return h('button', {
      class: `cm-chip ${id === cmId ? 'on' : ''}`,
      'aria-pressed': String(id === cmId),
      onclick: () => {
        if (ui.busy) return;
        audio.play('click');
        selected[office] = id;
        renderOffice(app);
      },
    },
      h('span', { class: 'cm-name' }, c.name + (topics.own.length ? '【報告あり】' : '')),
      h('span', { class: 'cm-style' }, c.style),
      h('span', { class: 'gauge-bar' }, h('span', { class: `gauge-fill ${office}`, style: `width:${s.trust[id]}%` })),
      h('span', { class: 'cm-num' }, `信頼度 ${s.trust[id]}`),
    );
  }));

  const topics = game.salesTopics(cmId);
  const visits = s.visits[`${s.day}:${office}`] ?? 0;
  ui.setPanel(
    header(`${def.name}介護支援事業所`, `ケアマネジャー ${def.cms.length}名${visits >= 2 ? `　｜　本日${visits}回目の訪問` : ''}`),
    h('div', { class: 'group-title' }, '話しかける相手'),
    chips,
    h('div', { class: 'group-title' }, `${cm.name}に営業する`),
    h('div', { class: 'btn-grid' }, ...SALES_ACTIONS.map((a) => {
      const used = (s.salesLog[salesKey(s.day, cmId, a.id)] ?? 0) > 0;
      const badge = a.id === 'report' && topics.own.length ? '報告あり' : '';
      return actionBtn(ui, {
        label: a.label + (badge ? `【${badge}】` : ''),
        sub: `${a.minutes}分・${a.desc}${used ? '（本日済）' : ''}`,
        done: used && a.id !== 'report',
        disabled: game.canSpend(a.minutes),
        onClick: () => void afterAction(app, game.doSales(cmId, a.id)),
      });
    })),
    visits >= 2 ? h('p', { class: 'note' }, '同じ居宅に1日に何度も行くと、段取りが悪いと思われます。用件はまとめましょう。') : null,
    travelGroup(app),
  );
}
