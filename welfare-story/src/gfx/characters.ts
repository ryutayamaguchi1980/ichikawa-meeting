// 登場人物のドット絵（プログラム描画）
// 顔グラフィック（48x48）と、シーン用の立ち絵・座り絵を、見た目パラメータから生成する。

import { Pix, C } from './pixel';
import type { Speaker } from '../data/clients';

type HairStyle = 'short' | 'bob' | 'bun' | 'pony' | 'bald' | 'shoulder' | 'side';

export interface Look {
  skin: string;
  skinShade: string;
  hair: string;
  hairShade: string;
  style: HairStyle;
  cloth: string;
  clothShade: string;
  pants: string;
  bg: string;
  glasses?: boolean;
  elder?: boolean;
  uniform?: boolean;
  mustache?: boolean;
  /** 襟付きシャツ＋緑のネックストラップ（店舗スタッフ共通） */
  lanyard?: boolean;
  /** 黒のスーツ（部長） */
  suit?: boolean;
}

const SKIN = { skin: '#f6cfae', skinShade: '#e0a985' };
const PINK = { cloth: '#f4bcc8', clothShade: '#dc9cab', pants: '#26242a', lanyard: true };

export const LOOKS: Record<Exclude<Speaker, 'narration'>, Look> = {
  player: { ...SKIN, ...PINK, hair: '#2e2420', hairShade: '#1c1512', style: 'short', bg: '#cfe8dc' },
  senior: { ...SKIN, ...PINK, hair: '#4a2c20', hairShade: '#2e1a12', style: 'bob', bg: '#f3dcc0' },
  kikuchi: { ...SKIN, hair: '#3a3a3a', hairShade: '#222', style: 'side', cloth: '#26262c', clothShade: '#16161a', pants: '#1e1e24', bg: '#e2e2e6', suit: true },
  yamaguchi: { ...SKIN, ...PINK, hair: '#241a16', hairShade: '#140e0b', style: 'short', bg: '#e6f0d8', glasses: true },
  nishino: { ...SKIN, ...PINK, hair: '#5a3a26', hairShade: '#3d261a', style: 'short', bg: '#dceaf4', glasses: true },
  takahashi: { ...SKIN, hair: '#6b3f2a', hairShade: '#4a2a1b', style: 'bob', cloth: '#e98fa6', clothShade: '#c96e86', pants: '#5c4a60', bg: '#fbe0e6', glasses: true },
  sasaki: { ...SKIN, hair: '#8a5a3a', hairShade: '#6a4028', style: 'shoulder', cloth: '#f2c48a', clothShade: '#d8a468', pants: '#6a5a4a', bg: '#fdeedd' },
  yamamoto: { ...SKIN, hair: '#c9c3bd', hairShade: '#9e9790', style: 'bob', cloth: '#7a9a6a', clothShade: '#5e7c50', pants: '#4a4a4a', bg: '#e4eed8', glasses: true },
  kobayashi: { ...SKIN, hair: '#4a2e22', hairShade: '#2e1c14', style: 'pony', cloth: '#f7e08a', clothShade: '#dcc068', pants: '#3e4a6a', bg: '#fdf6d8' },
  suzuki: { skin: '#f3cdb0', skinShade: '#d9a888', hair: '#cfcac4', hairShade: '#a8a29c', style: 'bob', cloth: '#7fb0c8', clothShade: '#5e90a8', pants: '#5a5a6a', bg: '#e2eff4', elder: true, glasses: true },
  takagi: { skin: '#efc6a2', skinShade: '#d39f7a', hair: '#bdb8b2', hairShade: '#96908a', style: 'short', cloth: '#7a8a5a', clothShade: '#5e6c44', pants: '#4b4a52', bg: '#e6ecd8', elder: true },
  matsui: { skin: '#f3cdb0', skinShade: '#d9a888', hair: '#cbc4bc', hairShade: '#a39c94', style: 'shoulder', cloth: '#e3a4a4', clothShade: '#c48484', pants: '#6a5a6a', bg: '#f6e4e4', elder: true },
  okada: { skin: '#efc6a2', skinShade: '#d39f7a', hair: '#e4e2de', hairShade: '#b9b4ae', style: 'bald', cloth: '#5a7aa0', clothShade: '#405c80', pants: '#4b4a52', bg: '#dde6f0', elder: true },
  fujii: { skin: '#f3cdb0', skinShade: '#d9a888', hair: '#8a7a70', hairShade: '#6a5a50', style: 'bun', cloth: '#d8c070', clothShade: '#b8a050', pants: '#5a5060', bg: '#f6f0d8', elder: true },
  oonishi: { skin: '#efc6a2', skinShade: '#d39f7a', hair: '#4a4a4a', hairShade: '#2e2e2e', style: 'side', cloth: '#9a6a8a', clothShade: '#7a4e6c', pants: '#3e3e48', bg: '#ecdde8', elder: true, glasses: true },
  kazoku: { ...SKIN, hair: '#6a5a50', hairShade: '#4a3c34', style: 'bob', cloth: '#9ab89a', clothShade: '#7a987a', pants: '#5a5a5a', bg: '#e8f0e4' },
  ito: { ...SKIN, hair: '#2a2430', hairShade: '#17131c', style: 'side', cloth: '#3f5f96', clothShade: '#2c4573', pants: '#2c3346', bg: '#d8e6f6' },
  sato: { skin: '#f3cdb0', skinShade: '#d9a888', hair: '#dcdad6', hairShade: '#b3aeaa', style: 'bun', cloth: '#a98cc6', clothShade: '#8669a6', pants: '#6b5a72', bg: '#efe2f4', elder: true },
  daughter: { ...SKIN, hair: '#4a3024', hairShade: '#32201a', style: 'shoulder', cloth: '#d8b58a', clothShade: '#b8936a', pants: '#5a5060', bg: '#f4ead8' },
  tanaka: { skin: '#efc6a2', skinShade: '#d39f7a', hair: '#e4e2de', hairShade: '#b9b4ae', style: 'bald', cloth: '#8a6a4a', clothShade: '#6b4f35', pants: '#4b4a52', bg: '#e8dcc6', elder: true, mustache: true, glasses: true },
};

export const SPEAKER_NAMES: Record<Speaker, string> = {
  player: 'あなた',
  senior: '中村先輩',
  kikuchi: '菊池部長',
  yamaguchi: '山口店長',
  nishino: '西野さん',
  takahashi: '高橋ケアマネ',
  sasaki: '佐々木ケアマネ',
  yamamoto: '山本ケアマネ',
  kobayashi: '小林ケアマネ',
  suzuki: '鈴木和子さん',
  takagi: '高木勇さん',
  matsui: '松井久子さん',
  okada: '岡田茂さん',
  fujii: '藤井文子さん',
  oonishi: '大西誠さん',
  kazoku: 'ご家族',
  ito: '伊藤ケアマネ',
  sato: '佐藤花子さん',
  daughter: '娘さん',
  tanaka: '田中正雄さん',
  narration: '',
};

export type Face = 'normal' | 'smile' | 'worry';

/** 48x48 の顔グラフィック */
export function drawPortrait(p: Pix, who: Exclude<Speaker, 'narration'>, face: Face = 'normal'): void {
  const L = LOOKS[who];
  p.dither(0, 0, 48, 48, L.bg, C.white, 0.25);
  p.dither(0, 34, 48, 14, L.bg, C.ink, 0.12);
  // 体
  p.ellipse(24, 50, 18, 13, C.ink);
  p.ellipse(24, 50, 17, 12, L.cloth);
  p.ellipse(31, 52, 9, 10, L.clothShade);
  if (L.uniform) {
    // ポロシャツの襟と名札
    p.rect(17, 38, 14, 3, C.white);
    p.rect(19, 41, 10, 1, C.white);
    p.box(30, 42, 7, 4, C.white, C.inkSoft);
    p.hline(31, 43, 4, L.clothShade);
  } else if (L.suit) {
    // 白シャツとネクタイ
    p.line(18, 37, 24, 47, C.white);
    p.line(30, 37, 24, 47, C.white);
    p.rect(21, 38, 7, 8, C.white);
    p.rect(23, 39, 3, 2, '#8a2a3a');
    p.rect(23, 41, 3, 7, '#a8344a');
    p.line(18, 38, 22, 47, L.clothShade);
    p.line(30, 38, 26, 47, L.clothShade);
  } else if (L.lanyard) {
    // 襟付きシャツ、ボタン、緑のネックストラップと名札
    p.line(18, 37, 23, 42, L.clothShade);
    p.line(30, 37, 25, 42, L.clothShade);
    p.rect(17, 37, 5, 2, '#fbd8e0');
    p.rect(27, 37, 5, 2, '#fbd8e0');
    p.vline(24, 42, 6, L.clothShade);
    p.line(16, 38, 20, 47, '#3f9a5a');
    p.line(32, 38, 28, 47, '#3f9a5a');
    p.box(23, 44, 9, 4, C.white, '#3f9a5a');
  } else if (L.elder) {
    // カーディガン／ベストの合わせ
    p.rect(20, 38, 8, 10, L.style === 'bald' ? '#efe7d6' : '#f6eee0');
    p.vline(24, 40, 8, L.clothShade);
    p.px(23, 43, C.inkSoft);
    p.px(23, 46, C.inkSoft);
  } else {
    p.rect(20, 38, 8, 3, C.white);
    p.px(24, 41, C.white);
  }
  // 首
  p.rect(20, 31, 8, 7, L.skinShade);
  // 後ろ髪（ボブ・肩まで）
  if (L.style === 'bob' || L.style === 'shoulder') {
    const bottom = L.style === 'bob' ? 32 : 38;
    p.rect(11, 16, 26, bottom - 16, C.ink);
    p.rect(12, 16, 24, bottom - 17, L.hair);
    p.rect(30, 18, 6, bottom - 19, L.hairShade);
  }
  if (L.style === 'pony') {
    p.ellipse(37, 20, 4, 7, C.ink);
    p.ellipse(37, 20, 3, 6, L.hairShade);
  }
  // 頭
  p.ellipse(24, 21, 12, 13, C.ink);
  p.ellipse(24, 21, 11, 12, L.skin);
  p.ellipse(30, 24, 5, 8, L.skinShade);
  p.ellipse(27, 21, 8, 10, L.skin);
  // 耳
  p.rect(11, 21, 2, 5, C.ink);
  p.rect(12, 22, 2, 3, L.skinShade);
  p.rect(35, 21, 2, 5, C.ink);
  p.rect(34, 22, 2, 3, L.skinShade);
  // 前髪
  drawHairFront(p, L);
  // 眉
  const by = 18;
  if (face === 'worry') {
    p.line(17, by + 1, 20, by, L.hairShade === C.white ? C.inkSoft : L.hairShade);
    p.line(27, by, 30, by + 1, L.hairShade === C.white ? C.inkSoft : L.hairShade);
  } else {
    p.hline(17, by, 4, L.elder ? '#9a928c' : L.hairShade);
    p.hline(27, by, 4, L.elder ? '#9a928c' : L.hairShade);
  }
  // 目
  if (face === 'smile') {
    for (const ex of [18, 28]) {
      p.px(ex - 1, 23, C.ink);
      p.hline(ex, 22, 2, C.ink);
      p.px(ex + 2, 23, C.ink);
    }
  } else if (L.elder) {
    for (const ex of [18, 28]) {
      p.hline(ex - 1, 22, 4, C.ink);
      p.rect(ex, 23, 2, 1, C.ink);
    }
  } else {
    for (const ex of [18, 28]) {
      p.rect(ex, 21, 2, 4, C.ink);
      p.px(ex, 21, C.white);
    }
  }
  if (L.elder) {
    // しわ
    p.px(15, 22, L.skinShade);
    p.px(15, 24, L.skinShade);
    p.px(32, 22, L.skinShade);
    p.px(32, 24, L.skinShade);
    p.line(19, 27, 18, 29, L.skinShade);
    p.line(29, 27, 30, 29, L.skinShade);
  }
  // 頬
  p.rect(15, 26, 3, 1, C.pink1);
  p.rect(30, 26, 3, 1, C.pink1);
  // 鼻
  p.px(24, 25, L.skinShade);
  p.px(24, 26, L.skinShade);
  // 口
  if (L.mustache) {
    p.rect(20, 28, 9, 2, L.hair);
    p.hline(21, 30, 7, L.hairShade);
  }
  if (face === 'smile') {
    p.hline(22, 30, 5, C.ink);
    p.px(21, 29, C.ink);
    p.px(27, 29, C.ink);
    p.hline(23, 31, 3, '#c9605a');
  } else if (face === 'worry') {
    p.hline(22, 31, 2, C.ink);
    p.hline(24, 30, 2, C.ink);
    p.px(26, 31, C.ink);
  } else {
    p.hline(22, 30, 4, C.ink);
  }
  // 眼鏡
  if (L.glasses) {
    const g = L.elder ? '#8a6a4a' : '#5a4a6a';
    for (const ex of [16, 26]) {
      p.rect(ex, 20, 6, 1, g);
      p.rect(ex, 25, 6, 1, g);
      p.rect(ex, 20, 1, 6, g);
      p.rect(ex + 5, 20, 1, 6, g);
    }
    p.hline(22, 21, 4, g);
    p.px(17, 21, 'rgba(255,255,255,0.7)');
    p.px(27, 21, 'rgba(255,255,255,0.7)');
  }
}

function drawHairFront(p: Pix, L: Look): void {
  const h = L.hair, s = L.hairShade;
  switch (L.style) {
    case 'bald':
      p.ellipse(24, 11, 9, 3, 'rgba(255,255,255,0.35)');
      p.rect(11, 16, 4, 9, C.ink);
      p.rect(12, 16, 3, 8, h);
      p.rect(33, 16, 4, 9, C.ink);
      p.rect(33, 16, 3, 8, s);
      break;
    case 'bun':
      p.ellipse(24, 5, 6, 5, C.ink);
      p.ellipse(24, 5, 5, 4, h);
      p.px(22, 3, C.white);
      p.ellipse(24, 12, 12, 6, C.ink);
      p.ellipse(24, 12, 11, 5, h);
      p.rect(12, 12, 4, 8, h);
      p.rect(32, 12, 4, 8, s);
      p.hline(16, 15, 16, s);
      p.line(18, 9, 22, 14, s);
      p.line(26, 9, 30, 14, s);
      break;
    case 'side':
      p.ellipse(24, 12, 13, 7, C.ink);
      p.ellipse(24, 12, 12, 6, h);
      p.rect(12, 12, 5, 9, h);
      p.rect(31, 12, 5, 7, s);
      // 七三の分け目
      p.line(20, 8, 34, 17, s);
      p.rect(17, 14, 6, 3, h);
      p.px(21, 9, '#5a5070');
      break;
    default: {
      // short / bob / pony / shoulder 共通の前髪
      p.ellipse(24, 12, 13, 7, C.ink);
      p.ellipse(24, 12, 12, 6, h);
      p.rect(12, 12, 4, 10, h);
      p.rect(32, 12, 4, 10, s);
      // ぎざぎざの前髪
      for (let x = 14; x < 34; x += 4) {
        p.rect(x, 15, 3, 2, h);
        p.px(x + 1, 17, h);
      }
      p.hline(14, 17, 1, s);
      p.px(19, 9, 'rgba(255,255,255,0.5)');
      p.px(20, 9, 'rgba(255,255,255,0.5)');
      if (L.style === 'pony') p.rect(31, 6, 4, 3, '#e07a4a');
    }
  }
}

/** シーン用の立ち絵（約 20x44）。x は中心、y は足元 */
export function drawFigure(p: Pix, who: Exclude<Speaker, 'narration'>, cx: number, footY: number, pose: 'stand' | 'sit' | 'walk' = 'stand', smile = false): void {
  const L = LOOKS[who];
  const top = pose === 'sit' ? footY - 34 : footY - 44;
  const hx = cx, hy = top + 8;
  // 影
  p.ellipse(cx, footY, 9, 2, C.shadow);
  // 脚
  if (pose === 'sit') {
    p.rect(cx - 6, footY - 12, 12, 5, C.ink);
    p.rect(cx - 5, footY - 12, 10, 4, L.pants);
    p.rect(cx - 5, footY - 8, 4, 7, C.ink);
    p.rect(cx + 1, footY - 8, 4, 7, C.ink);
    p.rect(cx - 4, footY - 8, 2, 6, L.pants);
    p.rect(cx + 2, footY - 8, 2, 6, L.pants);
    p.rect(cx - 5, footY - 2, 4, 2, '#6a4a3a');
    p.rect(cx + 1, footY - 2, 4, 2, '#6a4a3a');
  } else {
    const off = pose === 'walk' ? 2 : 0;
    p.rect(cx - 5, footY - 16, 4, 15, C.ink);
    p.rect(cx + 1, footY - 16 + off, 4, 15 - off, C.ink);
    p.rect(cx - 4, footY - 16, 2, 14, L.pants);
    p.rect(cx + 2, footY - 16 + off, 2, 13 - off, L.pants);
    p.rect(cx - 6, footY - 2, 5, 2, '#5a3a2a');
    p.rect(cx + 1, footY - 2, 5, 2, '#5a3a2a');
  }
  // 胴体
  const bodyTop = top + 15;
  const bodyH = pose === 'sit' ? 12 : 15;
  p.rect(cx - 7, bodyTop, 14, bodyH, C.ink);
  p.rect(cx - 6, bodyTop + 1, 12, bodyH - 1, L.cloth);
  p.rect(cx + 2, bodyTop + 1, 4, bodyH - 1, L.clothShade);
  if (L.uniform) {
    p.rect(cx - 3, bodyTop + 1, 6, 1, C.white);
    p.rect(cx + 1, bodyTop + 4, 3, 2, C.white);
  }
  if (L.elder) p.vline(cx, bodyTop + 2, bodyH - 2, L.clothShade);
  if (L.suit) {
    p.rect(cx - 2, bodyTop + 1, 5, 6, C.white);
    p.rect(cx, bodyTop + 2, 1, 6, '#a8344a');
  }
  if (L.lanyard) {
    p.line(cx - 3, bodyTop + 1, cx - 1, bodyTop + 6, '#3f9a5a');
    p.line(cx + 3, bodyTop + 1, cx + 1, bodyTop + 6, '#3f9a5a');
    p.rect(cx - 1, bodyTop + 6, 3, 3, C.white);
    p.rect(cx - 6, bodyTop + bodyH - 2, 12, 2, '#5a3a2a');
  }
  // 腕
  p.rect(cx - 9, bodyTop + 1, 3, bodyH - 2, C.ink);
  p.rect(cx + 6, bodyTop + 1, 3, bodyH - 2, C.ink);
  p.rect(cx - 8, bodyTop + 2, 2, bodyH - 4, L.cloth);
  p.rect(cx + 6, bodyTop + 2, 2, bodyH - 4, L.clothShade);
  p.rect(cx - 8, bodyTop + bodyH - 2, 2, 2, L.skin);
  p.rect(cx + 6, bodyTop + bodyH - 2, 2, 2, L.skin);
  // 頭
  if (L.style === 'bob' || L.style === 'shoulder') p.rect(hx - 7, hy - 3, 14, L.style === 'bob' ? 11 : 14, L.hairShade);
  if (L.style === 'pony') p.rect(hx + 6, hy - 2, 3, 7, L.hairShade);
  p.ellipse(hx, hy, 7, 8, C.ink);
  p.ellipse(hx, hy, 6, 7, L.skin);
  p.rect(hx + 3, hy - 1, 3, 6, L.skinShade);
  // 髪
  if (L.style === 'bald') {
    p.rect(hx - 7, hy - 2, 2, 5, L.hair);
    p.rect(hx + 5, hy - 2, 2, 5, L.hairShade);
  } else {
    p.ellipse(hx, hy - 4, 7, 4, C.ink);
    p.ellipse(hx, hy - 4, 6, 3, L.hair);
    p.rect(hx - 6, hy - 4, 2, 5, L.hair);
    p.rect(hx + 4, hy - 4, 2, 4, L.hairShade);
    if (L.style === 'bun') {
      p.ellipse(hx, hy - 9, 3, 2, C.ink);
      p.ellipse(hx, hy - 9, 2, 1, L.hair);
    }
  }
  // 目
  if (smile) {
    p.hline(hx - 3, hy + 1, 2, C.ink);
    p.hline(hx + 1, hy + 1, 2, C.ink);
  } else {
    p.rect(hx - 3, hy, 1, 2, C.ink);
    p.rect(hx + 2, hy, 1, 2, C.ink);
  }
  if (L.glasses) {
    p.hline(hx - 4, hy - 1, 3, '#6a5a6a');
    p.hline(hx + 1, hy - 1, 3, '#6a5a6a');
  }
  p.px(hx - 4, hy + 3, C.pink1);
  p.px(hx + 4, hy + 3, C.pink1);
  if (L.mustache) p.hline(hx - 2, hy + 4, 5, L.hair);
  else p.hline(hx - 1, hy + 4, smile ? 3 : 2, smile ? '#c9605a' : C.inkSoft);
}
