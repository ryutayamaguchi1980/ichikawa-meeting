// 低解像度キャンバスにドット絵を描くための小さなライブラリ
// すべての画像はこのライブラリで「プログラム描画」した独自素材です（外部画像不使用）。

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export class Pix {
  readonly ctx: CanvasRenderingContext2D;
  constructor(readonly canvas: HTMLCanvasElement, readonly w: number, readonly h: number) {
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D が利用できません');
    this.ctx = ctx;
    ctx.imageSmoothingEnabled = false;
  }

  clear(c = '#000'): void {
    this.rect(0, 0, this.w, this.h, c);
  }

  px(x: number, y: number, c: string): void {
    this.ctx.fillStyle = c;
    this.ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  rect(x: number, y: number, w: number, h: number, c: string): void {
    if (w <= 0 || h <= 0) return;
    this.ctx.fillStyle = c;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /** 1px 枠線つき矩形 */
  box(x: number, y: number, w: number, h: number, fill: string, line: string): void {
    this.rect(x, y, w, h, line);
    this.rect(x + 1, y + 1, w - 2, h - 2, fill);
  }

  hline(x: number, y: number, w: number, c: string): void {
    this.rect(x, y, w, 1, c);
  }

  vline(x: number, y: number, h: number, c: string): void {
    this.rect(x, y, 1, h, c);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: string): void {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    this.ctx.fillStyle = c;
    for (;;) {
      this.ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  /** 塗りつぶし楕円 */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: string): void {
    this.ctx.fillStyle = c;
    for (let y = -ry; y <= ry; y++) {
      const t = 1 - (y * y) / (ry * ry + 0.0001);
      if (t < 0) continue;
      const hw = Math.round(rx * Math.sqrt(t));
      this.ctx.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2 + 1, 1);
    }
  }

  /** 2色をベイヤー配列でディザ合成した矩形。ratio=0でa、1でb */
  dither(x: number, y: number, w: number, h: number, a: string, b: string, ratio: number): void {
    this.rect(x, y, w, h, a);
    const th = ratio * 16;
    this.ctx.fillStyle = b;
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        const gx = Math.round(x) + xx, gy = Math.round(y) + yy;
        if (BAYER4[gy & 3][gx & 3] < th) this.ctx.fillRect(gx, gy, 1, 1);
      }
    }
  }

  /** 縦グラデーション（色の段階をディザでつなぐ） */
  vgrad(x: number, y: number, w: number, h: number, colors: string[]): void {
    const seg = colors.length - 1;
    for (let yy = 0; yy < h; yy++) {
      const t = (yy / Math.max(1, h - 1)) * seg;
      const i = Math.min(seg - 1, Math.floor(t));
      const f = t - i;
      const th = f * 16;
      for (let xx = 0; xx < w; xx++) {
        const gx = Math.round(x) + xx, gy = Math.round(y) + yy;
        this.ctx.fillStyle = BAYER4[gy & 3][gx & 3] < th ? colors[i + 1] : colors[i];
        this.ctx.fillRect(gx, gy, 1, 1);
      }
    }
  }

  /** 1px の点線 */
  dashed(x: number, y: number, w: number, c: string, on = 2, off = 2): void {
    for (let i = 0; i < w; i += on + off) this.rect(x + i, y, Math.min(on, w - i), 1, c);
  }

  /** 文字列パターンからスプライトを描く。'.' は透明 */
  sprite(x: number, y: number, rows: string[], pal: Record<string, string>, scale = 1, flip = false): void {
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      for (let i = 0; i < row.length; i++) {
        const ch = row[flip ? row.length - 1 - i : i];
        if (ch === '.' || ch === ' ') continue;
        const c = pal[ch];
        if (!c) continue;
        this.rect(x + i * scale, y + j * scale, scale, scale, c);
      }
    }
  }
}

/** 共通パレット（温かみのある色を基調にする） */
export const C = {
  ink: '#2b1d16',
  inkSoft: '#4a3326',
  cream: '#fff4dc',
  paper: '#f6e7c8',
  wood1: '#c98b52',
  wood2: '#a86b3c',
  wood3: '#7d4a28',
  wood4: '#5a321c',
  wallA: '#f3dfbd',
  wallB: '#e8cc9f',
  wallC: '#d6b483',
  floorA: '#d9a46a',
  floorB: '#c28a52',
  floorC: '#9e6a3a',
  white: '#fffaf0',
  shadow: 'rgba(43,29,22,0.28)',
  green1: '#8fc46a',
  green2: '#5f9a48',
  green3: '#3d6b35',
  sky1: '#8ec9e8',
  sky2: '#bfe3f0',
  pink1: '#f7b6c2',
  pink2: '#e88aa0',
  blue1: '#7fa8d8',
  blue2: '#4e78b8',
  blue3: '#2f4f86',
  metal1: '#e6e9ee',
  metal2: '#b7bdc8',
  metal3: '#7d8494',
  metal4: '#4d5260',
  red: '#d9534a',
  orange: '#f0a050',
  yellow: '#f7d774',
  grip: '#e07a4a',
};
