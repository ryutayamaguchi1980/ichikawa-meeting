// 3. 居宅営業画面（事務所には複数のケアマネジャーがいる）

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintOffice } from '../gfx/scenes';
import { CMS, OFFICES, SALES_ACTIONS, type CmId, type OfficeId } from '../data/offices';
import { salesKey } from '../core/state';
import { audio } from '../core/audio';
import { header, travelGroup, afterAction, guide } from './common';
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

  const tabs = h('div', { class: 'who-tabs' }, ...def.cms.map((id) => h('button', {
    class: `who-tab ${id === cmId ? 'on' : ''}`,
    onclick: () => {
      if (ui.busy) return;
      audio.play('click');
      selected[office] = id;
      renderOffice(app);
    },
  }, CMS[id].name.replace('ケアマネ', ''), game.salesTopics(id).own.length ? h('span', { class: 'dot' }, '●') : null)));

  const topics = game.salesTopics(cmId);
  const visits = s.visits[`${s.day}:${office}`] ?? 0;
  ui.setBar(
    tabs,
    h('div', { class: 'who-card' },
      h('span', { class: 'who-name' }, cm.name),
      h('span', { class: 'gauge-bar' }, h('span', { class: `gauge-fill ${office}`, style: `width:${s.trust[cmId]}%` })),
      h('span', {}, `信頼度 ${s.trust[cmId]}`),
      h('span', { class: 'who-style' }, cm.style),
    ),
    h('div', { class: 'bar-actions' }, ...SALES_ACTIONS.map((a) => {
      const used = (s.salesLog[salesKey(s.day, cmId, a.id)] ?? 0) > 0;
      const badge = a.id === 'report' && topics.own.length ? '●' : '';
      return actionBtn(ui, {
        label: a.label + badge,
        sub: `${a.minutes}分${used && a.id !== 'report' ? '・済' : ''}`,
        done: used && a.id !== 'report',
        disabled: game.canSpend(a.minutes),
        onClick: () => void afterAction(app, game.doSales(cmId, a.id)),
      });
    })),
  );
  ui.setPanel(
    guide(app),
    header(`${def.name}介護支援事業所`, `ケアマネジャー ${def.cms.length}名${visits >= 2 ? `　｜　本日${visits}回目の訪問` : ''}`),
    travelGroup(app),
    visits >= 2 ? h('p', { class: 'note' }, '同じ居宅に1日に何度も行くと、段取りが悪いと思われます。用件はまとめましょう。') : null,
    h('p', { class: 'note' }, '絵の中の人や、上の名前をタップすると話す相手を変えられます。●は報告できることがある人です。'),
  );
}
