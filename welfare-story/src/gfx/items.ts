// 福祉用具のドット絵（独自デザイン。実在商品の画像ではありません）

import { Pix, C } from './pixel';
import type { ProductId } from '../data/products';

/** 48x48 の商品イラスト */
export function drawProductIcon(p: Pix, id: ProductId): void {
  p.dither(0, 0, 48, 48, '#fdf3df', '#f3e2c2', 0.35);
  p.ellipse(24, 44, 16, 3, C.shadow);
  if (id === 'bar') drawBar(p, 24, 3, 44, 1);
  else if (id === 'tachi') drawTachi(p, 24, 44, 1);
  else if (id === 'frame') drawFrame(p, 24, 44);
  else drawWalker(p, 24, 44, 1);
}

/** 突っ張り型手すり。cx=中心, top=天井側, bottom=床側 */
export function drawBar(p: Pix, cx: number, top: number, bottom: number, s: number): void {
  const w = Math.max(3, Math.round(3 * s));
  // 天井側・床側のプレート
  p.box(cx - 5 * s, top, 10 * s + 1, 3 * s, C.metal2, C.metal4);
  p.box(cx - 6 * s, bottom - 3 * s, 12 * s + 1, 3 * s, C.metal3, C.metal4);
  // 支柱
  p.rect(cx - Math.floor(w / 2) - 1, top + 3 * s, w + 2, bottom - top - 6 * s, C.metal4);
  p.rect(cx - Math.floor(w / 2), top + 3 * s, w, bottom - top - 6 * s, C.metal1);
  p.rect(cx + Math.ceil(w / 2) - 1, top + 3 * s, 1, bottom - top - 6 * s, C.metal2);
  // 調整ネジ
  p.rect(cx - 2 * s, top + 4 * s, 4 * s + 1, 2 * s, C.metal3);
  // 握り（横バー）
  const gy = top + Math.round((bottom - top) * 0.55);
  p.rect(cx, gy - 1, 12 * s, 4 * s, C.ink);
  p.rect(cx + 1, gy, 11 * s - 1, 2 * s, C.grip);
  p.rect(cx + 1, gy, 11 * s - 1, 1, '#f5a070');
  p.rect(cx + 11 * s - 1, gy - 2 * s, 3 * s, 7 * s, C.metal4);
  // 縦の握り部分
  p.rect(cx - Math.floor(w / 2), gy - 10 * s, w, 8 * s, C.grip);
  p.rect(cx - Math.floor(w / 2), gy - 10 * s, 1, 8 * s, '#f5a070');
}

/** 据置型手すり。cx=中心, floor=床 */
export function drawTachi(p: Pix, cx: number, floor: number, s: number): void {
  const bw = 30 * s, bh = 5 * s;
  // ベース
  p.rect(cx - bw / 2, floor - bh, bw, bh, C.metal4);
  p.rect(cx - bw / 2 + 1, floor - bh + 1, bw - 2, bh - 2, C.metal3);
  p.rect(cx - bw / 2 + 2, floor - bh + 1, bw - 4, 1, C.metal2);
  for (let i = 0; i < 5; i++) p.rect(cx - bw / 2 + 4 * s + i * 5 * s, floor - 2 * s, 3 * s, 1, '#3a3e48');
  // 支柱（U字）
  const ph = 26 * s;
  const l = cx - 9 * s, r = cx + 8 * s;
  for (const x of [l, r]) {
    p.rect(x - 1, floor - bh - ph, 4 * s + 1, ph, C.metal4);
    p.rect(x, floor - bh - ph, 3 * s, ph, C.metal1);
  }
  p.rect(l - 1, floor - bh - ph - 3 * s, r - l + 4 * s + 1, 4 * s, C.ink);
  p.rect(l, floor - bh - ph - 2 * s, r - l + 3 * s - 1, 2 * s, C.grip);
  p.rect(l, floor - bh - ph - 2 * s, r - l + 3 * s - 1, 1, '#f5a070');
  // 中段の握り
  p.rect(l, floor - bh - 14 * s, r - l + 3 * s, 2 * s, C.grip);
}

/** 歩行車 */
export function drawWalker(p: Pix, cx: number, floor: number, s: number): void {
  const w = 26 * s;
  const l = cx - w / 2, r = cx + w / 2;
  // フレーム
  p.line(l + 3 * s, floor - 4 * s, l + 6 * s, floor - 34 * s, C.metal4);
  p.line(l + 4 * s, floor - 4 * s, l + 7 * s, floor - 34 * s, C.metal2);
  p.line(r - 3 * s, floor - 4 * s, r - 6 * s, floor - 34 * s, C.metal4);
  p.line(r - 4 * s, floor - 4 * s, r - 7 * s, floor - 34 * s, C.metal2);
  // 座面
  p.rect(l + 4 * s, floor - 20 * s, w - 8 * s, 4 * s, C.ink);
  p.rect(l + 5 * s, floor - 19 * s, w - 10 * s, 2 * s, C.blue2);
  p.rect(l + 5 * s, floor - 19 * s, w - 10 * s, 1, C.blue1);
  // かご
  p.rect(l + 6 * s, floor - 15 * s, w - 12 * s, 6 * s, C.metal4);
  p.dither(l + 7 * s, floor - 14 * s, w - 14 * s, 4 * s, C.metal2, C.metal4, 0.4);
  // ハンドル
  p.rect(l + 3 * s, floor - 36 * s, w - 6 * s, 3 * s, C.ink);
  p.rect(l + 2 * s, floor - 37 * s, 5 * s, 4 * s, '#3a3a40');
  p.rect(r - 7 * s, floor - 37 * s, 5 * s, 4 * s, '#3a3a40');
  p.rect(l + 7 * s, floor - 35 * s, w - 14 * s, 1, C.metal2);
  // ブレーキレバー
  p.line(l + 3 * s, floor - 33 * s, l + 6 * s, floor - 30 * s, C.red);
  p.line(r - 3 * s, floor - 33 * s, r - 6 * s, floor - 30 * s, C.red);
  // 車輪
  for (const x of [l + 3 * s, r - 3 * s]) {
    p.ellipse(x, floor - 3 * s, 3 * s, 3 * s, C.ink);
    p.ellipse(x, floor - 3 * s, 2 * s, 2 * s, '#5a5a62');
    p.px(x, floor - 3 * s, C.metal2);
  }
}

/** トイレ用据置手すり（便器をまたぐ門形のフレーム） */
export function drawFrame(p: Pix, cx: number, floor: number): void {
  // 便器
  p.ellipse(cx, floor - 10, 8, 4, C.ink);
  p.ellipse(cx, floor - 10, 7, 3, C.white);
  p.rect(cx - 5, floor - 10, 11, 9, C.ink);
  p.rect(cx - 4, floor - 10, 9, 8, '#eef2f4');
  p.rect(cx - 7, floor - 28, 15, 14, C.ink);
  p.rect(cx - 6, floor - 27, 13, 12, '#eef2f4');
  // フレーム
  for (const x of [cx - 16, cx + 14]) {
    p.rect(x - 1, floor - 26, 4, 26, C.metal4);
    p.rect(x, floor - 26, 2, 26, C.metal1);
    p.rect(x - 3, floor - 3, 8, 3, C.metal3);
  }
  for (const x of [cx - 16, cx + 9]) {
    p.rect(x, floor - 28, 8, 4, C.ink);
    p.rect(x + 1, floor - 27, 6, 2, C.grip);
  }
}

/** 間取り図用の真上から見たアイコン */
export function drawPlanIcon(p: Pix, id: ProductId, x: number, y: number): void {
  if (id === 'bar') {
    p.ellipse(x, y, 5, 5, C.ink);
    p.ellipse(x, y, 4, 4, C.metal2);
    p.ellipse(x, y, 2, 2, C.metal1);
    p.rect(x, y - 1, 9, 3, C.ink);
    p.rect(x + 1, y, 7, 1, C.grip);
  } else if (id === 'tachi') {
    p.box(x - 8, y - 6, 17, 13, C.metal3, C.ink);
    p.rect(x - 6, y - 4, 2, 9, C.grip);
    p.rect(x + 4, y - 4, 2, 9, C.grip);
    p.rect(x - 6, y - 4, 12, 2, C.grip);
  } else if (id === 'frame') {
    p.rect(x - 9, y - 6, 3, 13, C.ink);
    p.rect(x + 7, y - 6, 3, 13, C.ink);
    p.rect(x - 8, y - 5, 1, 11, C.grip);
    p.rect(x + 8, y - 5, 1, 11, C.grip);
    p.ellipse(x, y, 5, 6, C.ink);
    p.ellipse(x, y, 4, 5, C.white);
  } else {
    p.box(x - 7, y - 8, 15, 17, C.blue1, C.ink);
    p.rect(x - 5, y - 6, 11, 13, '#dfe8f4');
    p.rect(x - 8, y - 9, 3, 3, C.ink);
    p.rect(x + 6, y - 9, 3, 3, C.ink);
    p.rect(x - 8, y + 7, 3, 3, C.ink);
    p.rect(x + 6, y + 7, 3, 3, C.ink);
    p.rect(x - 6, y + 6, 13, 2, '#3a3a40');
  }
}
