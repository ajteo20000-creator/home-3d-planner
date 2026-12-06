// 꾸미기 데이터: 바닥 마감재, 벽 팔레트, 재질 프리셋, 스타일 프리셋 5종 (SPEC 5-4)

export type FloorFinishId = 'whiteOak' | 'naturalOak' | 'walnut' | 'teak' | 'darkWood' | 'herringbone' | 'lightTile' | 'greyTile' | 'darkTile';

export interface FloorFinish {
  name: string;
  kind: 'wood' | 'herringbone' | 'tile';
  /** 나뭇결: HSL 기준값 */
  h?: number;
  s?: number;
  l?: number;
  /** 타일 색 */
  color?: string;
  swatch: string;
}

export const FLOOR_FINISHES: Record<FloorFinishId, FloorFinish> = {
  whiteOak: { name: '화이트오크', kind: 'wood', h: 36, s: 24, l: 80, swatch: '#e2d5c2' },
  naturalOak: { name: '내추럴오크', kind: 'wood', h: 32, s: 42, l: 68, swatch: '#cfae86' },
  walnut: { name: '월넛', kind: 'wood', h: 24, s: 30, l: 37, swatch: '#6d4c37' },
  teak: { name: '티크', kind: 'wood', h: 26, s: 46, l: 50, swatch: '#a9743f' },
  darkWood: { name: '다크 우드', kind: 'wood', h: 22, s: 24, l: 27, swatch: '#4c3628' },
  herringbone: { name: '헤링본', kind: 'herringbone', h: 32, s: 40, l: 66, swatch: '#c9a77f' },
  lightTile: { name: '라이트 타일', kind: 'tile', color: '#dcdad5', swatch: '#dcdad5' },
  greyTile: { name: '그레이 타일', kind: 'tile', color: '#a3a19c', swatch: '#a3a19c' },
  darkTile: { name: '다크 타일', kind: 'tile', color: '#5f5d5a', swatch: '#5f5d5a' },
};

export const WALL_PALETTE: { name: string; hex: string }[] = [
  { name: '퓨어화이트', hex: '#fafafa' },
  { name: '웜화이트', hex: '#f3efe8' },
  { name: '라이트그레이', hex: '#e4e5e4' },
  { name: '그레이지', hex: '#cdc6bb' },
  { name: '베이지', hex: '#e6dccb' },
  { name: '세이지', hex: '#b9c4b1' },
  { name: '더스티블루', hex: '#b4c2cc' },
  { name: '테라코타', hex: '#c98b6b' },
  { name: '올리브', hex: '#8f9468' },
  { name: '차콜', hex: '#4a4c4f' },
];

/** 가구 재질 프리셋 (SPEC: 우드·패브릭·메탈·화이트 무광·블랙 무광) */
export const MATERIAL_PRESETS: { name: string; hex: string }[] = [
  { name: '내추럴 우드', hex: '#c8a27a' },
  { name: '월넛 우드', hex: '#6d4c37' },
  { name: '베이지 패브릭', hex: '#d6cab6' },
  { name: '그레이 패브릭', hex: '#9b9c9c' },
  { name: '메탈', hex: '#a7abaf' },
  { name: '화이트 무광', hex: '#f2f0ec' },
  { name: '블랙 무광', hex: '#2c2d2f' },
];

export type WallId = 'front' | 'back' | 'left' | 'right';
export const WALL_NAME: Record<WallId, string> = { front: '현관 쪽 벽', back: '창 쪽 벽', left: '왼쪽 벽', right: '오른쪽 벽(주방·계단)' };

export type ColorTemp = 2700 | 3000 | 4000 | 6500;
export const COLOR_TEMPS: ColorTemp[] = [2700, 3000, 4000, 6500];

export interface StylePreset {
  id: string;
  name: string;
  desc: string;
  floor: { ground: FloorFinishId; loft: FloorFinishId; entrance: FloorFinishId };
  walls: string;
  ceiling: string;
  accentWall?: { wallId: WallId; color: string };
  colorTempK: ColorTemp;
  /** 간접조명 강조: 천장등을 끄고 스탠드·간접등만 */
  indirect?: boolean;
  /** 가구 색 매핑 */
  palette: { wood: string; white: string; fabric: string; bedding: string; metal: string; accent: string; rug: string; curtain: string };
  /** 60-30-10 비율 막대 (베이스 / 서브 / 포인트) */
  ratio: [string, string, string];
}

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'natural',
    name: '내추럴 우드',
    desc: '오크 바닥 · 웜화이트 · 베이지 패브릭',
    floor: { ground: 'naturalOak', loft: 'naturalOak', entrance: 'greyTile' },
    walls: '#f3efe8',
    ceiling: '#f8f5f0',
    colorTempK: 3000,
    palette: { wood: '#c79f74', white: '#f1ede6', fabric: '#d9ccb6', bedding: '#efe7da', metal: '#8f8a83', accent: '#8f9c74', rug: '#d8cbb5', curtain: '#ece4d7' },
    ratio: ['#f3efe8', '#c79f74', '#8f9c74'],
  },
  {
    id: 'minimal',
    name: '화이트 미니멀',
    desc: '화이트오크 · 퓨어화이트 · 라이트그레이',
    floor: { ground: 'whiteOak', loft: 'whiteOak', entrance: 'lightTile' },
    walls: '#fafafa',
    ceiling: '#ffffff',
    colorTempK: 4000,
    palette: { wood: '#e2d2bb', white: '#f7f7f5', fabric: '#e4e4e1', bedding: '#ffffff', metal: '#c9cbcd', accent: '#7d8b99', rug: '#e3e3df', curtain: '#f4f4f2' },
    ratio: ['#fafafa', '#e2d2bb', '#7d8b99'],
  },
  {
    id: 'modernDark',
    name: '모던 다크',
    desc: '월넛 · 그레이지 벽 · 차콜 · 블랙 메탈',
    floor: { ground: 'walnut', loft: 'walnut', entrance: 'darkTile' },
    walls: '#cbc4ba',
    ceiling: '#e8e4de',
    accentWall: { wallId: 'left', color: '#55575a' },
    colorTempK: 2700,
    palette: { wood: '#5d4232', white: '#3d3e40', fabric: '#4c4d4f', bedding: '#8e9092', metal: '#1f2022', accent: '#b08d57', rug: '#57585b', curtain: '#6d6c69' },
    ratio: ['#cbc4ba', '#4c4d4f', '#b08d57'],
  },
  {
    id: 'hotel',
    name: '호텔 라운지',
    desc: '다크 우드 · 그레이지 · 간접조명',
    floor: { ground: 'darkWood', loft: 'darkWood', entrance: 'darkTile' },
    walls: '#d3ccc1',
    ceiling: '#e7e2da',
    colorTempK: 2700,
    indirect: true,
    palette: { wood: '#4a3426', white: '#5b4a3e', fabric: '#8c7b6b', bedding: '#f2eee8', metal: '#a88a5a', accent: '#2f4a45', rug: '#9d8f7f', curtain: '#bcae9a' },
    ratio: ['#d3ccc1', '#4a3426', '#2f4a45'],
  },
  {
    id: 'midCentury',
    name: '미드센추리',
    desc: '티크 · 올리브 · 머스터드 포인트',
    floor: { ground: 'teak', loft: 'teak', entrance: 'greyTile' },
    walls: '#efe9de',
    ceiling: '#f6f2eb',
    accentWall: { wallId: 'left', color: '#8f9468' },
    colorTempK: 3000,
    palette: { wood: '#a8673a', white: '#efe6d4', fabric: '#6f7a4a', bedding: '#efe6d4', metal: '#2c2d2f', accent: '#d7a637', rug: '#cfa04a', curtain: '#e3d7c0' },
    ratio: ['#efe9de', '#a8673a', '#d7a637'],
  },
];

/** 색온도(K) → RGB hex (Tanner Helland 근사) */
export function kelvinToHex(k: number): string {
  const t = k / 100;
  let r: number, g: number, b: number;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  const h = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** 시간대(6~22시) → 햇빛·하늘 */
export interface DaylightState {
  day: number; // 0(밤) ~ 1(한낮)
  sunDir: [number, number, number]; // 방 중심에서 해 쪽 방향(정규화 전)
  sunColor: string;
  sunIntensity: number;
  hemiIntensity: number;
  envIntensity: number;
  sky: string;
}

const mix = (a: string, b: string, t: number) => {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * Math.min(1, Math.max(0, t))).toString(16).padStart(2, '0')).join('');
};

export function daylight(hour: number): DaylightState {
  const a = ((hour - 6) / 12) * Math.PI; // 6시=0, 12시=π/2, 18시=π
  const elev = Math.sin(a); // 18시 이후 음수
  const day = Math.min(1, Math.max(0, elev / 0.6));
  const low = 1 - Math.min(1, Math.max(0, elev / 0.6)); // 해가 낮을수록 1
  const sky = elev < -0.05 ? mix('#2a3346', '#141a26', Math.min(1, (-elev - 0.05) * 4)) : mix('#bcdcf3', '#f0b88e', low * 0.85);
  return {
    day,
    sunDir: [Math.cos(a) * 7, Math.max(1.2, elev * 10), 6],
    sunColor: mix('#fff3e4', '#ff9f5a', low),
    sunIntensity: 2.8 * day,
    hemiIntensity: 0.06 + 0.3 * day,
    envIntensity: 0.18 + 0.82 * day,
    sky,
  };
}

export const hourLabel = (h: number) => {
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  const tag = h < 11 ? '아침' : h < 16 ? '낮' : h < 19 ? '저녁' : '밤';
  return `${tag} ${hh}:${String(mm).padStart(2, '0')}`;
};
