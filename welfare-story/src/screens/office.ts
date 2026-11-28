// 3. 居宅営業画面

import { h } from '../ui/dom';
import { actionBtn } from '../ui/ui';
import { paintOffice } from '../gfx/scenes';
import { OFFICES, SALES_ACTIONS, type OfficeId } from '../data/offices';
import { salesKey } from '../core/state';
import { header, travelGroup, afterAction } from './common';
import type { App } from './app';

export function renderOffice(app: App): void {
  const { ui, game } = app;
  const s = game.s;
  const office = s.location as OfficeId;
  const def = OFFICES[office];
  ui.paint((p) => paintOffice(p, office, Math.floor(s.time / 60)));
  ui.clearOverlay();

  const topics = game.salesTopics(office);
  ui.setPanel(
    header(`${def.name}介護支援事業所`, `${def.cm}　｜　${def.style}`),
    h('div', { class: 'trust-line' },
      h('span', {}, '信頼度'),
      h('span', { class: 'gauge-bar big' }, h('span', { class: `gauge-fill ${office}`, style: `width:${s.trust[office]}%` })),
      h('span', { class: 'gauge-num' }, `${s.trust[office]} / 100`),
    ),
    h('div', { class: 'group-title' }, '営業する'),
    h('div', { class: 'btn-grid' }, ...SALES_ACTIONS.map((a) => {
      const used = (s.salesLog[salesKey(s.day, office, a.id)] ?? 0) > 0;
      const badge = a.id === 'report' && topics.own.length ? '報告あり' : '';
      return actionBtn(ui, {
        label: a.label + (badge ? `【${badge}】` : ''),
        sub: `${a.minutes}分・${a.desc}${used ? '（本日済）' : ''}`,
        done: used && a.id !== 'report',
        disabled: game.canSpend(a.minutes),
        onClick: () => void afterAction(app, game.doSales(office, a.id)),
      });
    })),
    travelGroup(app),
  );
}
