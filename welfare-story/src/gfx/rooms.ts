// 利用者さんのお宅の場面（寝室・廊下・トイレ・玄関・浴室・ベランダ）と、用具の設置表示
// すべてプログラムで描いた独自のドット絵です。

import { Pix, C } from './pixel';
import { SW, SH, planks, windowFrame, plant, drawFigureScaled } from './scenes';
import { drawProductAt } from './items';
import type { Speaker } from '../data/clients';
import type { Placement } from '../core/state';
import type { ResolvedCase, SceneId, Spot } from '../data/cases';

type Person = Exclude<Speaker, 'narration'>;

export interface SceneOpts {
  scene: SceneId;
  c: ResolvedCase;
  placements: Placement[];
  adjustments: string[];
  /** 利用者さんの表示（x を省くと場面ごとの定位置） */
  person?: { pose: 'sit' | 'stand' | 'walk'; x?: number; smile?: boolean; scale?: number } | null;
  family?: boolean;
  evening?: boolean;
  /** 重大な問題のある設置を赤で示す */
  danger?: string[];
}

const WALL = ['#f4e6cc', '#ead6b2'];

/** 場面の座標を左右反転するか（間取りパターン2） */
export function isFlipped(c: ResolvedCase, scene: SceneId): boolean {
  return !!c.layout?.flip && scene === 'bedroom';
}

export function mirrorX(c: ResolvedCase, scene: SceneId, x: number): number {
  return isFlipped(c, scene) ? SW - x : x;
}

export function paintCaseScene(p: Pix, o: SceneOpts): void {
  const flip = isFlipped(o.c, o.scene);
  const target = flip ? new Pix(document.createElement('canvas'), SW, SH) : p;
  const c = o.c;
  const lay = c.layout;
  const has = (a: string) => o.adjustments.includes(a);
  switch (o.scene) {
    case 'bedroom': bgBedroom(target, { beamFoot: !!lay?.beamFoot, careBed: c.id === 'matsui', rug: c.id === 'sato' && !has('removeRug'), clothesCase: c.id === 'sato' && !has('moveCase'), sliding: !!lay?.slidingDoor, evening: !!o.evening }); break;
    case 'hall': bgHall(target, { long: !!lay?.longHall || c.id === 'okada', restChair: has('restChair') }); break;
    case 'toilet': bgToilet(target, { careSpace: c.id === 'fujii' }); break;
    case 'entrance': bgEntrance(target, { tape: has('tape') }); break;
    case 'genkan': bgGenkan(target, { bench: has('bench') }); break;
    case 'bath': bgBath(target); break;
    case 'veranda': bgVeranda(target); break;
  }
  // 用具（奥→手前の順）
  const spots = c.spots.filter((s) => s.scene === o.scene);
  for (const sp of spots) {
    for (const pl of o.placements.filter((x) => x.spot === sp.id)) drawPlaced(target, sp, pl, o.scene, o.danger?.includes(sp.id));
  }
  // 人物
  if (o.person) {
    const def = PERSON_POS[o.scene];
    const x = o.person.x ?? def.x;
    const floor = o.person.pose === 'sit' ? def.sitFloor : def.floor;
    drawFigureScaled(target, c.speaker as Person, x, floor, o.person.scale ?? 2, o.person.pose === 'walk' ? 'walk' : o.person.pose, !!o.person.smile);
  }
  if (o.family) drawFigureScaled(target, c.familySpeaker as Person, PERSON_POS[o.scene].familyX, 172, 2, 'stand', !!o.person?.smile);
  if (o.evening) {
    target.ctx.fillStyle = 'rgba(30,30,80,0.22)';
    target.ctx.fillRect(0, 0, SW, SH);
  }
  if (flip) {
    p.ctx.save();
    p.ctx.translate(SW, 0);
    p.ctx.scale(-1, 1);
    p.ctx.drawImage(target.canvas, 0, 0);
    p.ctx.restore();
  }
}

/** 場面ごとの人物の定位置 */
export const PERSON_POS: Record<SceneId, { x: number; floor: number; sitFloor: number; familyX: number }> = {
  bedroom: { x: 106, floor: 156, sitFloor: 142, familyX: 214 },
  hall: { x: 120, floor: 160, sitFloor: 156, familyX: 250 },
  toilet: { x: 60, floor: 164, sitFloor: 150, familyX: 270 },
  entrance: { x: 272, floor: 160, sitFloor: 160, familyX: 40 },
  genkan: { x: 250, floor: 146, sitFloor: 146, familyX: 290 },
  bath: { x: 40, floor: 164, sitFloor: 158, familyX: 290 },
  veranda: { x: 70, floor: 160, sitFloor: 160, familyX: 30 },
};

function drawPlaced(p: Pix, sp: Spot, pl: Placement, scene: SceneId, danger?: boolean): void {
  const sc = sp.scale ?? (scene === 'entrance' ? 1.2 : 1.3);
  if (pl.product === 'frame' && scene === 'toilet') drawProductAt(p, 'frame', 160, 156, 1.6);
  else if (pl.product === 'bar') drawProductAt(p, 'bar', sp.x, sp.floor, 1.4, scene === 'bedroom' ? 21 : 26);
  else if (pl.product === 'yokusou') drawProductAt(p, 'yokusou', sp.x, sp.floor, 1.2);
  else drawProductAt(p, pl.product, sp.x, sp.floor, sc);
  if (pl.option) {
    // 付属手すりの目印
    p.rect(sp.x + 4, sp.floor - 70, 14, 4, C.ink);
    p.rect(sp.x + 5, sp.floor - 69, 12, 2, pl.option === 'hane' ? '#7fa8d8' : pl.option === 'ren' ? '#8ec9a8' : C.grip);
  }
  if (danger) {
    for (const yy of [40, 70]) {
      p.line(sp.x - 12, yy, sp.x - 7, yy + 5, C.red);
      p.line(sp.x + 12, yy, sp.x + 7, yy + 5, C.red);
    }
  }
}

// ------------------------------------------------------------ 寝室

function bgBedroom(p: Pix, o: { beamFoot: boolean; careBed: boolean; rug: boolean; clothesCase: boolean; sliding: boolean; evening: boolean }): void {
  p.vgrad(0, 0, SW, 30, ['#e6d6b8', '#f2e6cc']);
  p.rect(0, 28, SW, 3, C.wood3);
  const bx = o.beamFoot ? 140 : 36;
  p.rect(bx, 0, 96, 21, C.ink);
  p.rect(bx + 1, 0, 94, 20, C.wood2);
  p.rect(bx + 1, 0, 94, 3, C.wood1);
  p.rect(bx + 1, 17, 94, 3, C.wood3);
  for (let x = bx + 6; x < bx + 92; x += 13) p.hline(x, 9, 6, C.wood3);
  const lx = o.beamFoot ? 75 : 191;
  p.rect(lx - 1, 0, 2, 8, C.inkSoft);
  p.ellipse(lx, 12, 13, 5, C.ink);
  p.ellipse(lx, 11, 12, 4, o.evening ? '#fff2b8' : '#f8f4ea');
  p.vgrad(0, 31, SW, 111, WALL);
  for (let y = 36; y < 140; y += 10) for (let x = (y / 10) % 2 ? 4 : 10; x < SW; x += 12) p.px(x, y, '#e2caa2');
  p.rect(0, 128, SW, 12, '#d8bc90');
  p.hline(0, 128, SW, C.wood2);
  windowFrame(p, 54, 34, 66, 44, o.evening ? ['#2f3a6a', '#5a5a8a'] : [C.sky1, C.sky2], o.evening);
  p.rect(46, 30, 12, 56, '#9fc0a0');
  p.rect(116, 30, 12, 56, '#9fc0a0');
  for (const x of [48, 52, 118, 122]) p.vline(x, 30, 56, '#7fa080');
  p.rect(44, 28, 86, 3, C.wood3);
  // タンス
  p.rect(2, 56, 36, 86, C.ink);
  p.rect(3, 57, 34, 84, C.wood2);
  for (let i = 0; i < 5; i++) {
    p.box(5, 62 + i * 15, 30, 13, C.wood1, C.wood4);
    p.rect(17, 67 + i * 15, 6, 2, C.wood4);
  }
  planks(p, 140, 40, C.floorA, C.floorB, C.floorC);
  // 出入口
  p.rect(252, 34, 52, 108, C.ink);
  if (o.sliding) {
    p.rect(256, 38, 44, 102, '#e8dcc0');
    p.rect(256, 38, 22, 102, '#d8c8a0');
    p.vline(278, 38, 102, C.wood3);
    p.rect(272, 84, 3, 12, C.wood4);
  } else {
    p.rect(256, 38, 44, 102, C.wood3);
    p.vgrad(258, 40, 40, 100, ['#5a4a42', '#6a584c', '#7a6656']);
    p.rect(298, 40, 6, 100, '#b98a5c');
  }
  p.rect(252, 140, 52, 3, C.wood4);
  if (o.clothesCase) {
    p.rect(222, 106, 30, 36, C.ink);
    for (let i = 0; i < 3; i++) {
      p.rect(223, 107 + i * 11, 28, 10, '#dfe8ee');
      p.rect(224, 108 + i * 11, 26, 3, '#f6fafc');
      p.rect(226, 112 + i * 11, 4, 3, ['#e98fa6', '#a8d0b0', '#f7d774'][i]);
    }
  }
  // ベッド（介護ベッドは高めで、柵つき）
  const top = o.careBed ? 96 : 110;
  p.rect(40, top - 24, 8, 142 - top + 24, C.ink);
  p.rect(41, top - 23, 6, 142 - top + 22, o.careBed ? '#c8ccd4' : C.wood2);
  p.rect(48, top, 150, 6, C.ink);
  p.rect(48, top + 6, 150, 24, C.ink);
  p.rect(49, top + 6, 148, 23, o.careBed ? '#b8c0cc' : C.wood2);
  p.rect(50, top + 30, 6, 142 - top - 30, C.wood4);
  p.rect(188, top + 30, 6, 142 - top - 30, C.wood4);
  p.rect(48, top - 8, 150, 10, C.ink);
  p.rect(49, top - 7, 148, 9, '#f4f2ee');
  p.rect(84, top - 12, 112, 14, C.ink);
  p.rect(85, top - 11, 110, 12, o.careBed ? '#a8c8e8' : '#f0c0a8');
  p.ellipse(64, top - 11, 14, 6, C.ink);
  p.ellipse(64, top - 11, 13, 5, C.white);
  if (o.careBed) {
    p.rect(150, top + 12, 30, 8, '#8a909c');
    p.rect(60, top + 36, 120, 4, C.metal3);
  }
  if (o.rug) {
    p.rect(148, 146, 76, 20, C.ink);
    p.dither(149, 147, 74, 18, '#c8604a', '#e08a5a', 0.4);
    for (let x = 152; x < 222; x += 8) p.rect(x, 150, 4, 10, '#f0b070');
    p.rect(214, 146, 10, 4, '#a04a3a');
  }
}

// ------------------------------------------------------------ 廊下

function bgHall(p: Pix, o: { long: boolean; restChair: boolean }): void {
  p.vgrad(0, 0, SW, 26, ['#e6d6b8', '#f2e6cc']);
  p.rect(0, 24, SW, 3, C.wood3);
  p.vgrad(0, 27, SW, 113, WALL);
  p.rect(0, 120, SW, 20, '#d8bc90');
  p.hline(0, 120, SW, C.wood2);
  // 寝室側の扉（左）とトイレの扉（右）
  const dl = o.long ? 4 : 12, dr = o.long ? 280 : 262;
  for (const [x, c] of [[dl, C.wood3], [dr, '#d8c8b0']] as const) {
    p.rect(x, 40, 38, 100, C.ink);
    p.rect(x + 3, 43, 32, 97, c);
    p.rect(x + 28, 88, 3, 8, C.wood4);
  }
  // 途中の収納（壁のない所）
  if (o.long) {
    p.rect(120, 44, 70, 96, C.ink);
    p.rect(122, 46, 33, 94, '#e8d8b8');
    p.rect(156, 46, 32, 94, '#e8d8b8');
    p.rect(150, 90, 3, 8, C.wood4);
    p.rect(158, 90, 3, 8, C.wood4);
  } else {
    p.box(130, 50, 50, 36, '#fff8e8', C.wood3);
    p.ellipse(155, 68, 10, 8, '#c8d8b8');
  }
  planks(p, 140, 40, C.floorA, C.floorB, C.floorC);
  p.vgrad(0, 140, SW, 40, ['#d8b07a', '#c49660']);
  for (let x = 0; x < SW; x += 24) p.vline(x, 140, 40, '#b0844e');
  if (o.restChair) {
    p.box(96, 128, 22, 6, '#c89a6a', C.ink);
    p.rect(98, 134, 3, 14, C.wood4);
    p.rect(113, 134, 3, 14, C.wood4);
    p.box(96, 112, 4, 18, '#c89a6a', C.ink);
  }
  if (o.long) {
    p.box(132, 150, 56, 12, '#fff8e8', C.ink);
  }
}

// ------------------------------------------------------------ トイレ

function bgToilet(p: Pix, o: { careSpace: boolean }): void {
  p.vgrad(0, 0, SW, 140, ['#eef2f0', '#dfe6e2']);
  for (let x = 0; x < SW; x += 20) p.vline(x, 0, 140, '#d6dedb');
  p.rect(0, 136, SW, 44, '#c8d0d4');
  for (let x = 0; x < SW; x += 16) p.vline(x, 136, 44, '#b8c0c4');
  for (let y = 144; y < 180; y += 12) p.hline(0, y, SW, '#b8c0c4');
  windowFrame(p, 232, 20, 48, 30, [C.sky1, C.sky2]);
  // 便器
  p.box(136, 60, 48, 40, '#fbfcfc', C.ink);
  p.rect(140, 64, 40, 4, '#e6ecee');
  p.ellipse(160, 126, 24, 12, C.ink);
  p.ellipse(160, 125, 23, 11, '#fbfcfc');
  p.ellipse(160, 123, 16, 7, '#d8e2e6');
  p.rect(144, 126, 32, 28, C.ink);
  p.rect(145, 126, 30, 27, '#fbfcfc');
  p.rect(150, 154, 20, 2, '#a8b0b4');
  // 紙巻器
  p.box(224, 96, 16, 10, '#d8dcdf', C.ink);
  p.ellipse(232, 104, 5, 4, C.white);
  // ドア（左）
  p.rect(0, 30, 40, 110, C.ink);
  p.rect(2, 32, 36, 106, '#d8c8b0');
  if (o.careSpace) {
    p.dashed(84, 170, 56, '#4f9e86', 3, 2);
    p.dashed(84, 140, 56, '#4f9e86', 3, 2);
  }
}

// ------------------------------------------------------------ 玄関の外（階段）

function bgEntrance(p: Pix, o: { tape: boolean }): void {
  p.vgrad(0, 0, SW, 90, [C.sky1, C.sky2, '#e9f5f0']);
  p.ellipse(60, 20, 16, 5, C.white);
  // 家の外壁
  p.rect(60, 10, 200, 100, C.ink);
  p.rect(62, 12, 196, 98, '#efe2c8');
  for (let y = 18; y < 108; y += 8) p.hline(62, y, 196, '#e2d2b2');
  p.rect(54, 4, 212, 8, '#a05a4a');
  // 玄関ドアとポーチ
  p.box(136, 34, 48, 62, '#8a5a3a', C.ink);
  p.rect(140, 38, 18, 54, '#a06a44');
  p.rect(162, 38, 18, 54, '#a06a44');
  p.rect(156, 62, 3, 10, C.yellow);
  p.rect(126, 96, 68, 6, '#c8c0b0');
  p.box(82, 40, 30, 24, '#cfe9f2', C.wood4);
  p.box(208, 40, 30, 24, '#cfe9f2', C.wood4);
  // 3段の階段
  for (let i = 0; i < 3; i++) {
    const y = 102 + i * 18, w = 80 + i * 20, x = 160 - w / 2;
    p.rect(x, y, w, 18, C.ink);
    p.rect(x + 1, y + 1, w - 2, 16, '#cfc8bc');
    p.rect(x + 1, y + 1, w - 2, 3, '#e2dcd2');
    if (o.tape) p.rect(x + 1, y + 1, w - 2, 2, '#f0b94a');
  }
  // アプローチと花壇
  p.rect(0, 156, SW, 24, '#d8d2c6');
  for (let x = 0; x < SW; x += 14) p.vline(x, 156, 24, '#c6c0b4');
  p.rect(214, 128, 40, 28, '#8a6a4a');
  for (let x = 218; x < 252; x += 7) p.ellipse(x, 126, 3, 3, ['#e98fa6', '#f7d774', '#e07a4a'][(x >> 3) % 3]);
  plant(p, 40, 156);
}

// ------------------------------------------------------------ 玄関の中（上がりかまち）

function bgGenkan(p: Pix, o: { bench: boolean }): void {
  p.vgrad(0, 0, SW, 120, WALL);
  // 玄関ドア（左）
  p.rect(10, 30, 50, 120, C.ink);
  p.rect(13, 33, 44, 117, '#8a5a3a');
  p.rect(44, 88, 4, 12, C.yellow);
  // 土間
  p.rect(0, 140, 150, 40, '#b8b0a4');
  for (let x = 0; x < 150; x += 12) p.vline(x, 140, 40, '#a8a094');
  // 上がりかまちと廊下
  p.rect(150, 116, 170, 64, C.ink);
  p.rect(151, 117, 169, 26, C.wood1);
  p.rect(151, 143, 169, 37, C.wood3);
  p.hline(151, 117, 169, '#e0a870');
  planks(p, 118, 0, C.floorA, C.floorB, C.floorC);
  // 下駄箱
  p.box(70, 60, 60, 80, C.wood2, C.ink);
  p.hline(72, 100, 56, C.wood4);
  p.rect(98, 70, 4, 6, C.wood4);
  p.rect(98, 108, 4, 6, C.wood4);
  // 靴
  p.rect(96, 152, 14, 6, '#4a3a3a');
  p.rect(112, 154, 14, 6, '#4a3a3a');
  if (o.bench) {
    p.box(30, 136, 30, 8, '#c89a6a', C.ink);
    p.rect(32, 144, 3, 14, C.wood4);
    p.rect(55, 144, 3, 14, C.wood4);
  }
  plant(p, 300, 116);
}

// ------------------------------------------------------------ 浴室

function bgBath(p: Pix): void {
  p.vgrad(0, 0, SW, 140, ['#e8f0f4', '#d8e6ee']);
  for (let x = 0; x < SW; x += 14) p.vline(x, 0, 140, '#cddce6');
  for (let y = 0; y < 140; y += 14) p.hline(0, y, SW, '#cddce6');
  // 洗い場の床（タイル）
  p.rect(0, 140, 176, 40, '#b8ccd8');
  for (let x = 0; x < 176; x += 10) p.vline(x, 140, 40, '#a4bccb');
  for (let y = 146; y < 180; y += 10) p.hline(0, y, 176, '#a4bccb');
  // 浴槽（高い）
  p.rect(176, 100, 144, 80, C.ink);
  p.rect(178, 102, 140, 78, '#f4f8fa');
  p.rect(178, 102, 140, 6, '#ffffff');
  p.rect(184, 110, 128, 60, '#9fd0e8');
  p.dither(184, 110, 128, 60, '#9fd0e8', '#bfe3f0', 0.3);
  // 蛇口・シャワー
  p.rect(80, 70, 30, 8, C.metal3);
  p.rect(92, 30, 3, 40, C.metal2);
  p.ellipse(94, 30, 6, 3, C.metal3);
  p.box(70, 90, 40, 8, '#d8dcdf', C.ink);
  // ドア（左）
  p.rect(0, 30, 24, 110, C.ink);
  p.rect(2, 32, 20, 106, '#cfdbe2');
  // 低い風呂椅子と洗面器
  p.box(92, 146, 18, 8, '#e8c86a', C.ink);
  p.ellipse(130, 150, 9, 4, '#f08a6a');
  windowFrame(p, 220, 20, 60, 36, ['#dfeef4', '#cfe6ee']);
}

// ------------------------------------------------------------ ベランダ

function bgVeranda(p: Pix): void {
  p.vgrad(0, 0, SW, 140, WALL);
  // 掃き出し窓
  p.rect(150, 30, 120, 110, C.ink);
  p.vgrad(153, 33, 114, 70, [C.sky1, C.sky2]);
  p.rect(153, 103, 114, 37, '#b8c0c8');
  p.vline(210, 33, 107, C.metal3);
  p.rect(153, 98, 114, 5, '#a8b0b8');
  // 物干し
  p.hline(160, 50, 100, C.metal3);
  for (let x = 170; x < 250; x += 20) p.box(x, 52, 14, 18, ['#f0c0a8', '#cfe2d8', '#f4d6de', '#d8e4f2'][(x / 20) % 4 | 0], C.inkSoft);
  // 室内の床と段差（サッシの下が高い）
  planks(p, 140, 40, C.floorA, C.floorB, C.floorC);
  p.rect(150, 136, 120, 6, '#8a909c');
  p.rect(186, 152, 60, 28, '#9aa4ae');
  p.hline(186, 152, 60, C.ink);
  p.box(20, 90, 50, 50, C.wood2, C.ink);
  plant(p, 300, 170);
}
