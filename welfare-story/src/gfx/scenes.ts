// 背景シーンのドット絵（320x180、プログラム描画）

import { Pix, C } from './pixel';
import { drawFigure } from './characters';
import { drawBar, drawTachi, drawWalker } from './items';
import type { Speaker } from '../data/clients';
import { CMS, OFFICES, type CmId } from '../data/offices';
import { STAFF, STAFF_ORDER, type StaffId } from '../data/staff';

export const SW = 320;
export const SH = 180;

type Person = Exclude<Speaker, 'narration'>;

/** 人物を整数倍に拡大して描く（ドットを崩さない） */
export function drawFigureScaled(p: Pix, who: Person, cx: number, footY: number, scale: number, pose: 'stand' | 'sit' | 'walk' = 'stand', smile = false): void {
  const tmp = document.createElement('canvas');
  const tp = new Pix(tmp, 28, 50);
  tp.ctx.clearRect(0, 0, 28, 50);
  drawFigure(tp, who, 14, 48, pose, smile);
  p.ctx.imageSmoothingEnabled = false;
  p.ctx.drawImage(tmp, Math.round(cx - 14 * scale), Math.round(footY - 48 * scale), 28 * scale, 50 * scale);
}

export function planks(p: Pix, y: number, h: number, a: string, b: string, line: string): void {
  p.vgrad(0, y, SW, h, [b, a]);
  for (let i = 0; i < 6; i++) {
    const yy = y + Math.round((i * i * h) / 36) + 2;
    p.hline(0, yy, SW, line);
  }
  for (let x = -200; x < SW + 200; x += 36) {
    p.line(SW / 2 + (x - SW / 2) * 0.35, y, x, y + h, line);
  }
}

export function plant(p: Pix, x: number, y: number): void {
  p.box(x - 7, y - 12, 14, 12, '#c0683e', C.ink);
  p.hline(x - 6, y - 10, 12, '#d98a5a');
  const leaves: [number, number, number, number][] = [[0, -22, 6, 9], [-6, -18, 5, 6], [6, -18, 5, 6], [-3, -28, 4, 6], [4, -27, 4, 5]];
  for (const [dx, dy, rx, ry] of leaves) {
    p.ellipse(x + dx, y + dy, rx + 1, ry + 1, C.ink);
  }
  for (const [dx, dy, rx, ry] of leaves) {
    p.ellipse(x + dx, y + dy, rx, ry, C.green2);
    p.ellipse(x + dx - 1, y + dy - 2, rx - 2, ry - 3, C.green1);
  }
}

export function windowFrame(p: Pix, x: number, y: number, w: number, h: number, sky: string[], night = false): void {
  p.rect(x - 3, y - 3, w + 6, h + 6, C.wood4);
  p.rect(x - 2, y - 2, w + 4, h + 4, C.wood2);
  p.vgrad(x, y, w, h, sky);
  if (!night) {
    p.ellipse(x + w * 0.3, y + h * 0.3, 8, 3, C.white);
    p.ellipse(x + w * 0.3 + 6, y + h * 0.3 - 2, 6, 3, C.white);
  } else {
    p.px(x + 6, y + 6, C.yellow);
    p.px(x + w - 8, y + 10, C.white);
    p.ellipse(x + w - 12, y + 8, 3, 3, '#fff2b0');
  }
  p.rect(x + w / 2 - 1, y, 2, h, C.wood2);
  p.rect(x, y + h / 2 - 1, w, 2, C.wood2);
  p.rect(x - 4, y + h + 2, w + 8, 3, C.wood3);
}

// ---------------------------------------------------------------- タイトル

export function paintTitle(p: Pix, variant: 'dusk' | 'day' = 'dusk'): void {
  const sky = variant === 'dusk'
    ? ['#2f2c5e', '#5c4785', '#b66a8c', '#f09a70', '#fbd08a']
    : ['#6cb4e6', '#93cdee', '#bfe3f2', '#e9f5f0', '#fff4d8'];
  p.vgrad(0, 0, SW, 130, sky);
  if (variant === 'dusk') {
    p.dither(0, 0, SW, 30, '#2f2c5e', '#3b3a6e', 0.3);
    for (const [x, y] of [[20, 8], [64, 18], [110, 6], [290, 12], [250, 22], [170, 10]]) p.px(x, y, '#fff6d0');
  }
  // 太陽
  const sunC = variant === 'dusk' ? '#ffe3a0' : '#fff8d8';
  p.ellipse(240, 88, 22, 22, variant === 'dusk' ? '#f7b878' : '#fff0c0');
  p.ellipse(240, 88, 16, 16, sunC);
  // 山並み
  p.ellipse(60, 128, 90, 28, variant === 'dusk' ? '#7a5a8e' : '#8fb7c9');
  p.ellipse(240, 132, 110, 26, variant === 'dusk' ? '#6a4f80' : '#7fa9bd');
  // 町並み（奥）
  const farHouse = variant === 'dusk' ? '#5a4670' : '#a7b6c2';
  for (let i = 0; i < 12; i++) {
    const x = i * 28 - 6, h = 18 + ((i * 7) % 12);
    p.rect(x, 128 - h, 24, h, farHouse);
    p.rect(x - 2, 128 - h - 4, 28, 5, variant === 'dusk' ? '#4a3a60' : '#93a3b0');
    if (variant === 'dusk' && i % 2 === 0) p.rect(x + 8, 128 - h + 6, 4, 4, '#ffd88a');
  }
  // 地面
  p.vgrad(0, 128, SW, 52, variant === 'dusk' ? ['#a8785a', '#8a5e46', '#6a4636'] : ['#e0c79a', '#d0b384', '#bf9e70']);
  p.rect(0, 150, SW, 3, variant === 'dusk' ? '#c49a74' : '#efe0c0');
  for (let x = 0; x < SW; x += 22) p.rect(x, 162, 12, 2, variant === 'dusk' ? '#b48a66' : '#f6ecd4');
  // 左右の家
  house(p, 8, 84, 70, 44, '#e9c79a', '#b0503f', variant);
  house(p, 236, 90, 78, 38, '#f0dcb8', '#4f7aa8', variant);
  // 店舗（パナ・ビー・エム）— 写真を参考にした独自デザイン
  const sx = 96, sw = 136;
  // 2階：ピンクのサイディング
  p.rect(sx - 2, 18, sw + 4, 134, C.ink);
  p.rect(sx, 20, sw, 40, '#e8b8c4');
  for (let y = 24; y < 60; y += 4) p.hline(sx, y, sw, '#d49aa8');
  p.box(sx + 30, 26, 76, 18, variant === 'dusk' ? '#ffe2a2' : '#cfe9f2', C.white);
  p.vline(sx + 68, 27, 16, C.white);
  // 看板（緑地＋右端にピンクの曲線）
  p.rect(sx - 2, 58, sw + 4, 20, C.ink);
  p.rect(sx, 60, sw, 16, '#4caf5a');
  // 右端のピンクの曲線（看板の中だけに描く）
  p.rect(sx + sw - 24, 60, 24, 16, '#f2a6bc');
  p.rect(sx + sw - 16, 60, 16, 16, '#e87fa0');
  p.ellipse(sx + sw - 26, 68, 6, 9, '#4caf5a');
  p.ellipse(sx + sw - 17, 68, 4, 9, '#f2a6bc');
  p.rect(sx + sw - 24, 60, 1, 16, '#4caf5a');
  p.hline(sx, 60, sw, '#6cc87a');
  // ロゴの代わりのシンプルな円マーク（独自）
  p.ellipse(sx + 12, 68, 6, 6, C.white);
  p.ellipse(sx + 12, 68, 4, 4, '#4caf5a');
  p.rect(sx + 11, 64, 2, 8, C.white);
  p.rect(sx + 8, 67, 8, 2, C.white);
  // ルーバー（白い横格子）
  p.rect(sx, 78, sw, 14, '#f2f2ee');
  for (let y = 80; y < 92; y += 2) p.hline(sx, y, sw, '#cfd2d4');
  for (let x = sx; x < sx + sw; x += 34) p.vline(x, 78, 14, '#a8acb0');
  // 1階：ガラス張り
  const glass = variant === 'dusk' ? ['#5a5a6a', '#3e3e4c'] : ['#5e6e7e', '#45525e'];
  p.rect(sx, 92, sw, 58, '#f4f4f0');
  p.vgrad(sx + 3, 94, 40, 52, glass);
  p.vgrad(sx + sw - 43, 94, 40, 52, glass);
  p.box(sx + 50, 92, 36, 58, glass[1], '#c8ccd0');
  p.vgrad(sx + 52, 96, 15, 52, glass);
  p.vgrad(sx + 69, 96, 15, 52, glass);
  p.vline(sx + 59, 118, 10, C.metal2);
  p.vline(sx + 76, 118, 10, C.metal2);
  // ひさし
  p.rect(sx + 44, 90, 48, 4, '#d8dcdf');
  p.hline(sx + 44, 93, 48, '#9aa0a6');
  // 窓の緑の帯
  for (const x of [sx + 3, sx + sw - 43]) {
    p.rect(x, 122, 40, 5, '#4caf5a');
    p.rect(x + 34, 122, 6, 5, '#f2a6bc');
    for (let i = 0; i < 3; i++) p.ellipse(x + 6 + i * 11, 124, 2, 2, C.white);
  }
  // 展示：車いす・ポータブルトイレ風の椅子
  wheelchair(p, sx + 14, 146, '#c84a5a');
  wheelchair(p, sx + 32, 146, '#3e5a9a');
  p.box(sx + sw - 38, 132, 12, 12, '#e8e8ec', C.ink);
  p.rect(sx + sw - 37, 130, 10, 3, '#b89ac8');
  p.box(sx + sw - 22, 132, 12, 12, '#d8c8a0', C.ink);
  // 観葉植物
  p.ellipse(sx + 4, 138, 5, 7, C.green2);
  p.rect(sx + 2, 144, 5, 5, '#e87fa0');
  // 歩道（タイル）
  p.rect(0, 152, SW, 28, variant === 'dusk' ? '#b8a89a' : '#e4e0d8');
  for (let x = 0; x < SW; x += 10) p.vline(x, 152, 28, variant === 'dusk' ? '#a8988a' : '#cfcac2');
  for (let y = 158; y < 180; y += 7) p.hline(0, y, SW, variant === 'dusk' ? '#a8988a' : '#cfcac2');
  // 桜の木
  sakuraTree(p, 70, 150, variant);
  // 主人公
  drawFigureScaled(p, 'player', 164, 170, 1, 'stand', true);
}

function wheelchair(p: Pix, x: number, floor: number, color: string): void {
  p.ellipse(x, floor - 6, 6, 6, C.ink);
  p.ellipse(x, floor - 6, 4, 4, '#5a5a62');
  p.rect(x - 2, floor - 18, 8, 3, color);
  p.rect(x - 3, floor - 26, 3, 10, color);
  p.rect(x + 4, floor - 12, 4, 2, C.metal3);
  p.ellipse(x + 8, floor - 2, 2, 2, C.ink);
}

function house(p: Pix, x: number, y: number, w: number, h: number, wall: string, roof: string, variant: 'dusk' | 'day'): void {
  p.rect(x, y, w, h, C.ink);
  p.rect(x + 1, y + 1, w - 2, h - 1, wall);
  for (let i = 0; i < 10; i++) p.rect(x - 6 + i, y - 10 + i, w + 12 - i * 2, 1, i === 0 ? C.ink : roof);
  p.rect(x - 6, y - 1, w + 12, 2, C.ink);
  const lit = variant === 'dusk' ? '#ffd88a' : '#bfe0ee';
  p.box(x + 8, y + 10, 14, 12, lit, C.wood4);
  p.box(x + w - 22, y + 10, 14, 12, lit, C.wood4);
}

function sakuraTree(p: Pix, x: number, base: number, variant: 'dusk' | 'day'): void {
  p.rect(x - 3, base - 40, 7, 40, C.ink);
  p.rect(x - 2, base - 40, 5, 40, '#6a4232');
  p.line(x, base - 30, x - 14, base - 46, '#6a4232');
  p.line(x + 1, base - 32, x + 16, base - 48, '#6a4232');
  const pk = variant === 'dusk' ? ['#d88aa8', '#f2b4c6', '#fbd6e0'] : ['#ee9ab4', '#f8c2d2', '#ffe4ec'];
  const blobs: [number, number, number][] = [[0, -58, 18], [-18, -50, 13], [18, -50, 13], [-8, -68, 11], [10, -66, 11], [-24, -40, 8], [24, -40, 8]];
  for (const [dx, dy, r] of blobs) p.ellipse(x + dx, base + dy, r + 1, r, C.ink);
  for (const [dx, dy, r] of blobs) p.ellipse(x + dx, base + dy, r, r - 1, pk[0]);
  for (const [dx, dy, r] of blobs) p.ellipse(x + dx - 2, base + dy - 2, r - 3, r - 4, pk[1]);
  for (const [dx, dy, r] of blobs) p.ellipse(x + dx - 3, base + dy - 4, r - 7, r - 8, pk[2]);
}

/** タイトル用の花びら（毎フレーム重ね描き） */
export function paintPetals(p: Pix, t: number): void {
  for (let i = 0; i < 18; i++) {
    const sp = 0.012 + (i % 5) * 0.003;
    const x = ((i * 53 + t * sp * 900) % (SW + 40)) - 20;
    const y = ((i * 37 + t * sp * 500) % (SH + 20)) - 10;
    const sway = Math.sin(t / 600 + i) * 4;
    p.rect(x + sway, y, 2, 1, '#fbd6e0');
    p.px(x + sway + 1, y + 1, '#f2a4ba');
  }
}

// ---------------------------------------------------------------- 店舗

export function paintStore(p: Pix, hour: number, selected?: StaffId): void {
  p.vgrad(0, 0, SW, 110, [C.wallA, C.wallB]);
  for (let x = 0; x < SW; x += 16) p.dither(x, 0, 1, 110, C.wallA, C.wallC, 0.5);
  // 腰板
  p.rect(0, 98, SW, 22, C.wood3);
  p.rect(0, 98, SW, 2, C.wood1);
  for (let x = 6; x < SW; x += 20) p.vline(x, 100, 20, C.wood4);
  // 窓（時間帯で外の色が変わる）
  const sky = hour >= 17 ? ['#f2a072', '#f9d38a'] : hour >= 15 ? ['#9fcbe6', '#f6dcae'] : [C.sky1, C.sky2];
  windowFrame(p, 18, 18, 70, 52, sky);
  p.rect(18, 58, 70, 12, '#9ab07a');
  p.rect(26, 50, 10, 14, '#c9a07a');
  p.rect(62, 46, 14, 18, '#d8b48a');
  // ホワイトボード（予定）
  p.box(110, 16, 92, 54, '#fbfcf8', C.metal4);
  p.rect(110, 70, 92, 3, C.metal3);
  const marks = ['#4f9e86', '#e98fa6', '#3f5f96', '#e07a4a'];
  for (let i = 0; i < 4; i++) {
    p.rect(116, 24 + i * 11, 6, 5, marks[i]);
    p.dashed(126, 26 + i * 11, 40 + (i * 13) % 30, C.metal3, 3, 2);
  }
  p.rect(186, 60, 10, 3, C.red);
  // 時計
  p.ellipse(222, 28, 9, 9, C.ink);
  p.ellipse(222, 28, 8, 8, C.white);
  const ang = ((hour % 12) / 12) * Math.PI * 2 - Math.PI / 2;
  p.line(222, 28, 222 + Math.cos(ang) * 4, 28 + Math.sin(ang) * 4, C.ink);
  p.line(222, 28, 222, 22, C.inkSoft);
  // 棚
  p.rect(236, 14, 80, 92, C.wood4);
  p.rect(238, 16, 76, 88, '#e9d2a8');
  for (const y of [44, 74, 102]) p.rect(236, y, 80, 4, C.wood2);
  drawWalker(p, 256, 74, 0.7);
  drawTachi(p, 294, 74, 0.6);
  for (let i = 0; i < 5; i++) p.box(242 + i * 14, 28, 12, 16, ['#f0c9a0', '#cfe2d8', '#f4d6de', '#d8e4f2', '#f5e2a8'][i], C.inkSoft);
  drawBar(p, 300, 16, 44, 0.5);
  for (let i = 0; i < 6; i++) p.box(242 + i * 12, 88, 10, 14, ['#fff', '#f0e0c0'][i % 2], C.inkSoft);
  // 床
  planks(p, 120, 60, C.floorA, C.floorB, C.floorC);
  // 店のスタッフ（部長・店長・先輩・西野さん）
  for (const id of STAFF_ORDER) {
    const st = STAFF[id];
    drawFigureScaled(p, st.speaker as Person, st.x, id === 'kikuchi' || id === 'nishino' ? 150 : 136, 2, 'stand', id !== 'kikuchi');
    if (id === selected) {
      const x = st.x;
      p.rect(x - 4, 4, 9, 3, C.ink);
      p.rect(x - 3, 7, 7, 2, C.ink);
      p.rect(x - 2, 9, 5, 2, C.ink);
      p.rect(x - 1, 11, 3, 2, C.ink);
      p.rect(x - 3, 5, 7, 1, C.yellow);
      p.rect(x - 2, 7, 5, 2, C.yellow);
      p.rect(x - 1, 9, 3, 2, C.yellow);
    }
  }
  // カウンター
  p.rect(84, 120, 152, 34, C.ink);
  p.rect(85, 121, 150, 32, C.wood2);
  p.rect(82, 116, 156, 6, C.ink);
  p.rect(83, 117, 154, 4, C.wood1);
  p.hline(83, 117, 154, '#e0a870');
  for (let x = 92; x < 230; x += 24) p.box(x, 126, 20, 22, C.wood2, C.wood4);
  // カウンター上の小物
  p.box(100, 108, 18, 9, '#5a6070', C.ink);
  p.rect(102, 109, 14, 5, '#9fd0e8');
  p.box(196, 110, 16, 7, '#f6eedc', C.inkSoft);
  p.box(200, 106, 14, 6, '#fff', C.inkSoft);
  plant(p, 22, 160);
  plant(p, 300, 170);
}

// ---------------------------------------------------------------- 居宅事業所

export function paintOffice(p: Pix, office: 'sakura' | 'aozora', hour: number, selected?: CmId): void {
  const sak = office === 'sakura';
  const wall = sak ? ['#fbe8e4', '#f2d2cc'] : ['#e6eef8', '#ccdcee'];
  p.vgrad(0, 0, SW, 112, wall);
  for (let y = 8; y < 100; y += 12) p.dither(0, y, SW, 1, wall[0], sak ? '#ecc4bc' : '#bccde4', 0.5);
  p.rect(0, 104, SW, 8, sak ? '#d89a90' : '#8aa4c8');
  // 窓
  const sky = hour >= 17 ? ['#f2a072', '#f9d38a'] : [C.sky1, C.sky2];
  windowFrame(p, 230, 16, 74, 50, sky);
  if (sak) {
    p.ellipse(244, 60, 12, 8, '#f2b4c6');
    p.ellipse(290, 58, 12, 8, '#f8c2d2');
  } else {
    p.ellipse(270, 34, 14, 5, C.white);
  }
  // ポスター
  p.box(20, 18, 40, 52, C.white, C.inkSoft);
  if (sak) {
    for (const [x, y] of [[32, 34], [46, 40], [36, 50]]) {
      p.ellipse(x, y, 5, 5, C.pink1);
      p.px(x, y, C.yellow);
    }
  } else {
    p.vgrad(22, 20, 36, 30, [C.sky1, C.sky2]);
    p.ellipse(36, 34, 8, 4, C.white);
    p.ellipse(44, 32, 6, 4, C.white);
  }
  p.dashed(26, 58, 28, C.metal3, 3, 1);
  p.dashed(26, 63, 20, C.metal3, 3, 1);
  // 棚とファイル
  p.rect(74, 26, 70, 84, C.wood4);
  p.rect(76, 28, 66, 80, sak ? '#efd8c4' : '#dfe4ea');
  for (const y of [52, 80, 106]) p.rect(74, y, 70, 3, C.wood2);
  const spines = sak ? ['#e98fa6', '#f0c0a0', '#c8a0c0', '#f7d774', '#a8d0b0'] : ['#4e78b8', '#7fa8d8', '#a0b8d0', '#f0c070', '#90c0a8'];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) {
      const h = 18 + ((i + row) % 3) * 2;
      p.box(78 + i * 7, [52, 80, 106][row] - h, 6, h, spines[(i + row) % spines.length], C.ink);
      p.rect(79 + i * 7, [52, 80, 106][row] - h + 4, 4, 2, C.white);
    }
  }
  // 時計
  p.ellipse(186, 30, 10, 10, C.ink);
  p.ellipse(186, 30, 9, 9, C.white);
  const ang = ((hour % 12) / 12) * Math.PI * 2 - Math.PI / 2;
  p.line(186, 30, 186 + Math.cos(ang) * 5, 30 + Math.sin(ang) * 5, C.ink);
  p.line(186, 30, 186, 23, C.inkSoft);
  // 床
  planks(p, 112, 68, sak ? '#d8b49a' : '#c8b8a0', sak ? '#c49a80' : '#b0a088', sak ? '#a8806a' : '#988870');
  // ケアマネ（デスク奥に並んで座る）
  for (const id of OFFICES[office].cms) {
    const cm = CMS[id];
    drawFigureScaled(p, cm.speaker as Person, cm.seatX, 140, 2, 'stand', false);
    if (id === selected) {
      // 話しかけている相手のしるし
      const x = cm.seatX;
      p.rect(x - 4, 6, 9, 3, C.ink);
      p.rect(x - 3, 9, 7, 2, C.ink);
      p.rect(x - 2, 11, 5, 2, C.ink);
      p.rect(x - 1, 13, 3, 2, C.ink);
      p.rect(x - 3, 7, 7, 1, C.yellow);
      p.rect(x - 2, 9, 5, 2, C.yellow);
      p.rect(x - 1, 11, 3, 2, C.yellow);
    }
  }
  // 長いデスク
  p.rect(40, 124, 270, 8, C.ink);
  p.rect(41, 125, 268, 6, '#e8e0d0');
  p.rect(46, 131, 258, 34, C.ink);
  p.rect(47, 132, 256, 32, sak ? '#c89a84' : '#8a96a8');
  p.rect(47, 132, 256, 2, sak ? '#dcb09a' : '#a4b0c0');
  for (let x = 60; x < 300; x += 64) p.box(x, 138, 44, 22, sak ? '#c89a84' : '#8a96a8', sak ? '#a8806a' : '#6a7688');
  // 机の上の小物（席ごと）
  for (const id of OFFICES[office].cms) {
    const x = CMS[id].seatX;
    p.box(x - 30, 112, 22, 12, '#40444e', C.ink);
    p.rect(x - 28, 114, 18, 7, sak ? '#ffe4ea' : '#d6e8fa');
    p.box(x + 12, 118, 16, 6, C.white, C.inkSoft);
  }
  plant(p, 300, 170);
}

// ---------------------------------------------------------------- 田中様宅（居間）

export interface LivingOpts {
  who: 'tanaka' | 'suzuki';
  walker: boolean;
  adjusted: boolean;
  smile: boolean;
}

export function paintLivingRoom(p: Pix, o: LivingOpts): void {
  p.vgrad(0, 0, SW, 120, ['#efe0c0', '#e2cfa8']);
  // 鴨居と柱
  p.rect(0, 14, SW, 6, C.wood3);
  for (const x of [0, 96, 210, 314]) p.rect(x, 14, 6, 110, C.wood3);
  // ふすま
  for (let i = 0; i < 2; i++) {
    const fx = 102 + i * 52;
    p.box(fx, 22, 52, 100, '#f4ecd8', C.wood4);
    p.dither(fx + 3, 26, 46, 92, '#f4ecd8', '#e4d4b4', 0.25);
    p.ellipse(fx + (i ? 8 : 44), 72, 2, 4, C.wood4);
    p.ellipse(fx + 26, 50, 10, 6, '#c8d8b8');
  }
  // 掛け軸の代わりのカレンダー
  p.box(20, 30, 50, 60, C.white, C.inkSoft);
  p.rect(20, 30, 50, 12, C.red);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) p.rect(25 + c * 7, 47 + r * 9, 4, 4, '#c8c0b0');
  p.box(43, 74, 6, 6, '#fff0f0', C.red);
  // 窓（右の廊下）
  windowFrame(p, 226, 30, 76, 48, [C.sky1, C.sky2]);
  // 畳／廊下の床
  p.vgrad(0, 120, 210, 60, ['#c8c890', '#b8b87e']);
  for (let y = 124; y < 180; y += 18) p.hline(0, y, 210, '#9a9a66');
  for (let x = 0; x < 210; x += 60) p.vline(x, 120, 60, '#9a9a66');
  planks(p, 120, 60, C.floorA, C.floorB, C.floorC);
  p.vgrad(0, 120, 210, 60, ['#cfcf96', '#bdbd82']);
  for (let y = 138; y < 180; y += 20) p.hline(0, y, 210, '#a2a26c');
  for (const x of [70, 140]) p.vline(x, 120, 60, '#a2a26c');
  p.rect(0, 120, 210, 2, '#6a5a3a');
  // ちゃぶ台
  p.ellipse(50, 150, 34, 8, C.ink);
  p.ellipse(50, 149, 33, 7, C.wood1);
  p.rect(30, 152, 4, 14, C.wood4);
  p.rect(66, 152, 4, 14, C.wood4);
  p.box(42, 140, 10, 7, C.white, C.inkSoft);
  // 歩行車
  if (o.walker) drawWalker(p, 124, 152, 1.6);
  if (o.walker && o.adjusted) {
    p.rect(98, 92, 4, 4, C.yellow);
    p.rect(148, 92, 4, 4, C.yellow);
  }
  if (o.who === 'suzuki' && !o.walker) {
    // 杖
    p.line(204, 118, 208, 158, C.wood4);
    p.line(205, 118, 209, 158, C.wood3);
  }
  drawFigureScaled(p, o.who, 186, 158, 2, 'stand', o.smile);
}

