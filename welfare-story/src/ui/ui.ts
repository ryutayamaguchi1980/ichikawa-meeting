// 画面共通の UI：シーン領域、会話ウィンドウ、HUD、トースト、モーダル

import { h, clear } from './dom';
import { Pix } from '../gfx/pixel';
import { drawPortrait, SPEAKER_NAMES } from '../gfx/characters';
import { SW, SH } from '../gfx/scenes';
import { audio } from '../core/audio';
import type { Line } from '../data/clients';
import type { Toast } from '../systems/game';

export class UI {
  readonly root: HTMLElement;
  readonly hud: HTMLElement;
  readonly sceneWrap: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly pix: Pix;
  readonly overlay: HTMLElement;
  readonly panel: HTMLElement;
  readonly bar: HTMLElement;
  /** 絵のすぐ下の、場面切り替えタブの帯 */
  readonly sceneNav: HTMLElement;
  readonly toasts: HTMLElement;
  private anim: number | null = null;
  private dialogActive = false;

  constructor(mount: HTMLElement) {
    this.canvas = h('canvas', { class: 'scene-canvas', 'aria-hidden': 'true' });
    this.pix = new Pix(this.canvas, SW, SH);
    this.overlay = h('div', { class: 'scene-overlay' });
    this.hud = h('div', { class: 'hud' });
    this.sceneWrap = h('div', { class: 'scene' }, this.canvas, this.overlay);
    this.panel = h('div', { class: 'panel' });
    this.bar = h('div', { class: 'bar' });
    this.sceneNav = h('div', { class: 'scene-nav' });
    this.toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
    this.root = h('div', { class: 'game' }, this.hud, this.sceneWrap, this.sceneNav, this.bar, this.panel, this.toasts);
    mount.append(this.root);
  }

  /** シーンを描き直す。animate を渡すと毎フレーム呼ぶ */
  paint(draw: (p: Pix) => void, animate?: (p: Pix, t: number) => void): void {
    this.stopAnim();
    draw(this.pix);
    if (animate) {
      const buf = document.createElement('canvas');
      buf.width = SW;
      buf.height = SH;
      buf.getContext('2d')!.drawImage(this.canvas, 0, 0);
      const loop = (t: number) => {
        this.pix.ctx.drawImage(buf, 0, 0);
        animate(this.pix, t);
        this.anim = requestAnimationFrame(loop);
      };
      this.anim = requestAnimationFrame(loop);
    }
  }

  stopAnim(): void {
    if (this.anim !== null) cancelAnimationFrame(this.anim);
    this.anim = null;
  }

  clearOverlay(): void {
    clear(this.overlay);
    clear(this.sceneNav);
  }

  /** シーン上のタップ領域（320x180 座標をパーセントに変換） */
  hotspot(r: { x: number; y: number; w: number; h: number }, label: string, done: boolean, onClick: () => void, extra = ''): HTMLButtonElement {
    const b = h('button', {
      class: `hotspot ${done ? 'done' : ''} ${extra}`,
      style: `left:${(r.x / SW) * 100}%;top:${(r.y / SH) * 100}%;width:${(r.w / SW) * 100}%;height:${(r.h / SH) * 100}%`,
      'aria-label': label,
      onclick: () => {
        if (this.dialogActive) return;
        audio.play('click');
        onClick();
      },
    }, h('span', { class: 'hotspot-label' }, done ? `✓ ${label}` : label));
    this.overlay.append(b);
    return b;
  }

  setPanel(...nodes: (Node | null | false)[]): void {
    clear(this.panel);
    for (const n of nodes) if (n) this.panel.append(n);
    this.panel.scrollTop = 0;
  }

  /** パネル内の最初の .bar-actions を行動バーへ移す（なければバーを隠す） */
  liftActions(): void {
    const el = this.panel.querySelector('.bar-actions');
    this.setBar(el);
  }

  /** 絵のすぐ下の、スクロールしない行動バー */
  setBar(...nodes: (Node | null | false)[]): void {
    clear(this.bar);
    for (const n of nodes) if (n) this.bar.append(n);
    this.bar.hidden = !this.bar.childNodes.length;
  }

  get busy(): boolean {
    return this.dialogActive;
  }

  /** 会話を順に表示する。タップで送り。 */
  say(lines: Line[]): Promise<void> {
    if (!lines.length) return Promise.resolve();
    this.dialogActive = true;
    this.root.classList.add('talking');
    return new Promise((resolve) => {
      let i = 0;
      let typing: number | null = null;
      let full = '';
      const portraitCanvas = h('canvas', { class: 'portrait' });
      const portrait = new Pix(portraitCanvas, 48, 48);
      const nameEl = h('div', { class: 'dlg-name' });
      const textEl = h('div', { class: 'dlg-text' });
      const next = h('div', { class: 'dlg-next' }, '▼');
      const box = h('div', { class: 'dialog', role: 'button', tabindex: '0', 'aria-label': '会話を進める' }, h('div', { class: 'dlg-face' }, portraitCanvas), h('div', { class: 'dlg-body' }, nameEl, textEl), next);
      const prev = Array.from(this.panel.childNodes);
      this.setPanel(box);

      const show = () => {
        const ln = lines[i];
        const nm = SPEAKER_NAMES[ln.who];
        nameEl.textContent = nm;
        nameEl.style.visibility = nm ? 'visible' : 'hidden';
        box.classList.toggle('narration', ln.who === 'narration');
        if (ln.who !== 'narration') drawPortrait(portrait, ln.who, ln.face ?? 'normal');
        full = ln.text;
        let n = 0;
        textEl.textContent = '';
        next.style.visibility = 'hidden';
        if (typing !== null) clearInterval(typing);
        typing = window.setInterval(() => {
          n += 1;
          textEl.textContent = full.slice(0, n);
          if (n % 2 === 0) audio.play('text');
          if (n >= full.length) finishTyping();
        }, 28);
      };
      const finishTyping = () => {
        if (typing !== null) clearInterval(typing);
        typing = null;
        textEl.textContent = full;
        next.style.visibility = 'visible';
      };
      const advance = () => {
        if (typing !== null) {
          finishTyping();
          return;
        }
        i += 1;
        if (i >= lines.length) {
          window.removeEventListener('keydown', onKey);
          this.dialogActive = false;
          this.root.classList.remove('talking');
          clear(this.panel);
          for (const n of prev) this.panel.append(n);
          resolve();
          return;
        }
        audio.play('click');
        show();
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          advance();
        }
      };
      box.addEventListener('click', advance);
      window.addEventListener('keydown', onKey);
      show();
    });
  }

  toast(items: Toast[]): void {
    items.forEach((t, i) => {
      window.setTimeout(() => {
        while (this.toasts.children.length >= 3) this.toasts.firstElementChild?.remove();
        const el = h('div', { class: `toast ${t.tone}` }, t.tone === 'up' ? '▲ ' : t.tone === 'down' ? '▼ ' : '★ ', t.text);
        this.toasts.append(el);
        audio.play(t.tone === 'down' ? 'warn' : t.tone === 'info' ? 'success' : 'check');
        window.setTimeout(() => el.classList.add('out'), 2600);
        window.setTimeout(() => el.remove(), 3200);
      }, i * 450);
    });
  }

  /** モーダル。閉じると resolve */
  modal(title: string, body: Node, buttons: { label: string; primary?: boolean; onClick?: () => void }[] = [{ label: '閉じる' }]): Promise<void> {
    return new Promise((resolve) => {
      const close = () => {
        wrap.remove();
        resolve();
      };
      const wrap = h('div', { class: 'modal-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'modal window' },
          h('h2', { class: 'modal-title' }, title),
          h('div', { class: 'modal-body' }, body),
          h('div', { class: 'modal-actions' }, ...buttons.map((b) => h('button', {
            class: `btn ${b.primary ? 'primary' : ''}`,
            onclick: () => {
              audio.play(b.primary ? 'confirm' : 'click');
              close();
              b.onClick?.();
            },
          }, b.label))),
        ),
      );
      this.root.append(wrap);
    });
  }
}

export interface BtnOpts {
  label: string;
  sub?: string;
  onClick: () => void;
  disabled?: string | null;
  primary?: boolean;
  done?: boolean;
  icon?: string;
}

/** 行動ボタン。disabled に理由を渡すと押したときに理由を表示する（押しても何も起きないボタンを作らない） */
export function actionBtn(ui: UI, o: BtnOpts): HTMLButtonElement {
  return h('button', {
    class: `btn action ${o.primary ? 'primary' : ''} ${o.disabled ? 'locked' : ''} ${o.done ? 'done' : ''}`,
    onclick: () => {
      if (ui.busy) return;
      if (o.disabled) {
        audio.play('warn');
        void ui.say([{ who: 'narration', text: o.disabled }]);
        return;
      }
      audio.play('confirm');
      o.onClick();
    },
  }, o.icon ? h('span', { class: 'btn-icon' }, o.icon) : null, h('span', { class: 'btn-label' }, o.label), o.sub ? h('span', { class: 'btn-sub' }, o.sub) : null);
}
