// 福祉用具のドット絵（独自デザイン。実在商品の画像ではありません）

import { Pix, C } from './pixel';
import type { ProductId } from '../data/products';

/** 48x48 の商品イラスト */
export function drawProductIcon(p: Pix, id: ProductId): void {
  p.dither(0, 0, 48, 48, '#fdf3df', '#f3e2c2', 0.35);
  p.ellipse(24, 44, 16, 3, C.shadow);
  if (id === 'bar') drawBar(p, 24, 3, 44, 1);
  else drawProductAt(p, id, 24, 44, id === 'smoothOut' || id === 'smoothIn' ? 0.8 : 1);
}

/** 場面の中に用具を描く。cx=中心、floor=床のy */
export function drawProductAt(p: Pix, id: ProductId, cx: number, floor: number, s: number, top = 20): void {
  switch (id) {
    case 'bar': drawBar(p, cx, top, floor, s); break;
    case 'tachi': drawTachi(p, cx, floor, s); break;
    case 'frame': drawFrame(p, cx, floor, s); break;
    case 'walker': drawWalker(p, cx, floor, s); break;
    case 'kaijo': drawKaijo(p, cx, floor, s); break;
    case 'smoothIn': drawRail(p, cx, floor, s, false); break;
    case 'smoothOut': drawRail(p, cx, floor, s, true); break;
    case 'agari': drawAgari(p, cx, floor, s); break;
    case 'iewalk': drawIeWalk(p, cx, floor, s); break;
    case 'stick': drawStick(p, cx, floor, s); break;
    case 'chair': drawChair(p, cx, floor, s); break;
    case 'mat': drawMat(p, cx, floor, s); break;
    case 'step': drawStep(p, cx, floor, s, '#e8eef2'); break;
    case 'yokusou': drawYokusou(p, cx, floor, s); break;
    case 'fumidai': drawStep(p, cx, floor, s, '#c8b89a'); break;
  }
}

/** ベッド用手すり（介助バー） */
export function drawKaijo(p: Pix, cx: number, floor: number, s: number): void {
  const h = 30 * s, w = 18 * s;
  p.rect(cx - w / 2 - 1, floor - h - 1, 4 * s + 2, h + 1, C.ink);
  p.rect(cx - w / 2, floor - h, 3 * s, h, C.metal1);
  p.rect(cx + w / 2 - 3 * s - 1, floor - h - 1, 4 * s + 2, h * 0.6, C.ink);
  p.rect(cx + w / 2 - 3 * s, floor - h, 3 * s, h * 0.6 - 1, C.metal1);
  p.rect(cx - w / 2 - 1, floor - h - 3 * s, w + 2, 4 * s, C.ink);
  p.rect(cx - w / 2, floor - h - 2 * s, w, 2 * s, C.grip);
  p.rect(cx - w / 2, floor - h * 0.55, w, 2 * s, C.grip);
}

/** 据置型の歩行手すり（横長）。屋外用は斜め（階段用） */
export function drawRail(p: Pix, cx: number, floor: number, s: number, slope: boolean): void {
  const w = 44 * s, h = 26 * s, dy = slope ? 14 * s : 0;
  const l = cx - w / 2, r = cx + w / 2;
  for (const [x, f] of [[l, floor], [r, floor - dy]] as const) {
    p.rect(x - 6 * s, f - 3 * s, 12 * s, 3 * s, C.metal4);
    p.rect(x - 1, f - h, 4 * s, h, C.ink);
    p.rect(x, f - h, 2 * s, h - 3 * s, C.metal1);
  }
  for (let i = 0; i <= 2; i++) p.line(l, floor - h - 1 + i, r, floor - dy - h - 1 + i, i === 1 ? C.grip : C.ink);
  p.line(l, floor - h + 2, r, floor - dy - h + 2, '#f5a070');
}

/** 段差用の据置手すり */
export function drawAgari(p: Pix, cx: number, floor: number, s: number): void {
  p.rect(cx - 9 * s, floor - 3 * s, 18 * s, 3 * s, C.metal4);
  p.rect(cx - 2 * s - 1, floor - 34 * s, 4 * s + 2, 32 * s, C.ink);
  p.rect(cx - 2 * s, floor - 34 * s, 4 * s, 31 * s, C.metal1);
  p.rect(cx - 2 * s, floor - 34 * s, 14 * s, 3 * s, C.grip);
  p.rect(cx - 2 * s, floor - 20 * s, 12 * s, 3 * s, C.grip);
  p.rect(cx + 10 * s, floor - 34 * s, 2 * s, 17 * s, C.grip);
}

/** 室内用歩行器（固定型） */
export function drawIeWalk(p: Pix, cx: number, floor: number, s: number): void {
  const w = 20 * s, h = 26 * s;
  for (const x of [cx - w / 2, cx + w / 2 - 2 * s]) {
    p.rect(x - 1, floor - h, 2 * s + 2, h, C.ink);
    p.rect(x, floor - h, 2 * s, h - 1, C.metal2);
    p.rect(x - 1, floor - 2 * s, 4 * s, 2 * s, '#3a3a40');
  }
  p.rect(cx - w / 2, floor - h - 1, w, 3 * s, C.ink);
  p.rect(cx - w / 2 + 1, floor - h, w - 2, 2 * s, '#7fa8d8');
  p.rect(cx - w / 2, floor - h * 0.5, w, 2 * s, C.metal3);
}

/** 多点杖 */
export function drawStick(p: Pix, cx: number, floor: number, s: number): void {
  p.rect(cx - 1, floor - 30 * s, 2 * s + 1, 26 * s, C.ink);
  p.rect(cx, floor - 30 * s, 2 * s - 1, 26 * s, C.metal1);
  p.rect(cx - 5 * s, floor - 32 * s, 8 * s, 3 * s, '#3a3a40');
  p.rect(cx - 5 * s, floor - 5 * s, 12 * s, 2 * s, C.metal3);
  for (const x of [cx - 5 * s, cx - 2 * s, cx + 2 * s, cx + 5 * s]) p.rect(x, floor - 3 * s, 1 * s + 1, 3 * s, C.ink);
}

/** シャワーチェア */
export function drawChair(p: Pix, cx: number, floor: number, s: number): void {
  p.rect(cx - 9 * s, floor - 16 * s, 18 * s, 4 * s, C.ink);
  p.rect(cx - 8 * s, floor - 15 * s, 16 * s, 2 * s, '#9fd0e8');
  for (const x of [cx - 8 * s, cx + 6 * s]) p.rect(x, floor - 12 * s, 2 * s, 12 * s, C.metal2);
  p.rect(cx + 6 * s, floor - 30 * s, 3 * s, 15 * s, C.ink);
  p.rect(cx + 6 * s, floor - 29 * s, 2 * s, 13 * s, '#9fd0e8');
  for (const x of [cx - 10 * s, cx + 6 * s]) p.rect(x, floor - 22 * s, 4 * s, 2 * s, C.metal3);
}

/** 浴室用の滑り止めマット */
export function drawMat(p: Pix, cx: number, floor: number, s: number): void {
  p.rect(cx - 16 * s, floor - 3 * s, 32 * s, 3 * s, C.ink);
  p.rect(cx - 15 * s, floor - 2 * s, 30 * s, 2 * s, '#8ec9a8');
  for (let x = cx - 14 * s; x < cx + 14 * s; x += 4 * s) p.px(x, floor - 2 * s, '#c8ead8');
}

/** 浴槽台・踏み台 */
export function drawStep(p: Pix, cx: number, floor: number, s: number, color: string): void {
  p.rect(cx - 10 * s, floor - 10 * s, 20 * s, 10 * s, C.ink);
  p.rect(cx - 9 * s, floor - 9 * s, 18 * s, 8 * s, color);
  p.rect(cx - 9 * s, floor - 9 * s, 18 * s, 2 * s, '#ffffff');
  for (let x = cx - 8 * s; x < cx + 8 * s; x += 3 * s) p.px(x, floor - 8 * s, C.metal3);
}

/** 浴槽手すり（ふちに挟み込む） */
export function drawYokusou(p: Pix, cx: number, rimY: number, s: number): void {
  p.rect(cx - 4 * s, rimY - 2 * s, 8 * s, 8 * s, C.metal4);
  p.rect(cx - 1, rimY - 22 * s, 3 * s + 2, 20 * s, C.ink);
  p.rect(cx, rimY - 22 * s, 3 * s, 19 * s, C.metal1);
  p.rect(cx - 6 * s, rimY - 24 * s, 15 * s, 3 * s, C.grip);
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
export function drawFrame(p: Pix, cx: number, floor: number, sc = 1): void {
  if (sc !== 1) {
    const t = document.createElement('canvas');
    const tp = new Pix(t, 40, 34);
    tp.ctx.clearRect(0, 0, 40, 34);
    drawFrame(tp, 20, 32, 1);
    p.ctx.imageSmoothingEnabled = false;
    p.ctx.drawImage(t, Math.round(cx - 20 * sc), Math.round(floor - 32 * sc), Math.round(40 * sc), Math.round(34 * sc));
    return;
  }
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
