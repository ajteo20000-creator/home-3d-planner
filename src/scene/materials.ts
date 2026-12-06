// 공용 색·재질. 무거운 텍스처 파일 대신 캔버스로 나뭇결·타일을 생성한다(오프라인·배포 안정성).
import * as THREE from 'three';
import { FLOOR_FINISHES } from '../data/presets';

export const COLORS = {
  wall: '#eeebe6',
  wallCut: '#d9d4cc',
  interiorWall: '#efece8',
  cabinet: '#f7f6f4',
  cabinetGap: '#d8d5d0',
  counter: '#e9e6e1',
  stairWood: '#c9a77c',
  stairRiser: '#e4ded5',
  bathTile: '#dfe2e3',
  entranceTile: '#9c968d',
  ceramic: '#fbfbfa',
  metal: '#b9bcbf',
  dark: '#2b2b2c',
  glass: '#cfe3ea',
  boiler: '#eceae6',
  doorEntrance: '#5d5a56',
  doorInner: '#f5f3f0',
};

const woodCache = new Map<string, THREE.CanvasTexture>();

const finishTex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** 판재 하나에 나뭇결 그리기 */
function plank(g: CanvasRenderingContext2D, x: number, y: number, w: number, len: number, hsl: { h: number; s: number; l: number }, rnd: () => number, vertical = true) {
  const l = hsl.l + (rnd() - 0.5) * 9;
  g.fillStyle = `hsl(${hsl.h + rnd() * 5}, ${hsl.s + (rnd() - 0.5) * 10}%, ${l}%)`;
  g.fillRect(x, y, vertical ? w : len, vertical ? len : w);
  const dark = hsl.l < 45;
  for (let k = 0; k < (vertical ? 26 : 10); k++) {
    g.strokeStyle = dark ? `rgba(20, 10, 5, ${0.08 + rnd() * 0.1})` : `rgba(110, 75, 40, ${0.04 + rnd() * 0.07})`;
    g.lineWidth = 0.6 + rnd() * 1.6;
    g.beginPath();
    if (vertical) {
      const gx = x + rnd() * w;
      g.moveTo(gx, y);
      g.bezierCurveTo(gx + (rnd() - 0.5) * 10, y + len * 0.33, gx + (rnd() - 0.5) * 10, y + len * 0.66, gx + (rnd() - 0.5) * 6, y + len);
    } else {
      const gy = y + rnd() * w;
      g.moveTo(x, gy);
      g.bezierCurveTo(x + len * 0.33, gy + (rnd() - 0.5) * 6, x + len * 0.66, gy + (rnd() - 0.5) * 6, x + len, gy + (rnd() - 0.5) * 4);
    }
    g.stroke();
  }
  g.strokeStyle = dark ? 'rgba(10,5,0,0.45)' : 'rgba(80,55,30,0.32)';
  g.lineWidth = 2;
  g.strokeRect(x, y, vertical ? w : len, vertical ? len : w);
}

/** 마루 나뭇결 텍스처 (판재 4장 = 0.72m 폭). HSL 기준값으로 오크·월넛·티크 등을 만든다 */
export function getWoodTexture(hsl = { h: 32, s: 42, l: 68 }): THREE.CanvasTexture {
  const key = `w${hsl.h}-${hsl.s}-${hsl.l}`;
  const hit = woodCache.get(key);
  if (hit) return hit;
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const planks = 4;
  const pw = size / planks;
  for (let i = 0; i < planks; i++) {
    let y = -rnd() * size;
    while (y < size) {
      const len = size * (0.55 + rnd() * 0.5);
      plank(g, i * pw, y, pw, len, hsl, rnd);
      y += len;
    }
  }
  const t = finishTex(c);
  woodCache.set(key, t);
  return t;
}

/** 헤링본. 판재 폭 w, 길이 L=4w. 45° 돌린 좌표계의 격자 u=(w,-w), v=(L,L)이 화면에선 가로 w√2, 세로 L√2가 되어 이음매 없이 반복된다 */
export function getHerringboneTexture(hsl = { h: 32, s: 40, l: 66 }): THREE.CanvasTexture {
  const key = `h${hsl.h}-${hsl.s}-${hsl.l}`;
  const hit = woodCache.get(key);
  if (hit) return hit;
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const w = size / 8 / Math.SQRT2;
  const L = 4 * w;
  g.save();
  g.rotate(Math.PI / 4);
  for (let i = -12; i <= 12; i++) {
    for (let j = -4; j <= 6; j++) {
      const ox = i * w + j * L;
      const oy = -i * w + j * L;
      plank(g, ox, oy, w, L, hsl, rnd, true);
      plank(g, ox + w, oy + L - w, w, L, hsl, rnd, false);
    }
  }
  g.restore();
  const t = finishTex(c);
  woodCache.set(key, t);
  return t;
}

const tileCache = new Map<string, THREE.CanvasTexture>();
/** 정사각 타일 텍스처 (줄눈 포함) */
export function getTileTexture(base: string, grout = 'rgba(255,255,255,0.55)'): THREE.CanvasTexture {
  const key = base + grout;
  const hit = tileCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = grout;
  g.fillRect(0, 0, 256, 4);
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  tileCache.set(key, t);
  return t;
}

/** 마감재 id → 텍스처와 반복 단위(m) */
export function getFloorTexture(id: import('../data/presets').FloorFinishId): { get: () => THREE.CanvasTexture; unit: [number, number] } {
  const f = FLOOR_FINISHES[id] ?? FLOOR_FINISHES.naturalOak;
  if (f.kind === 'tile') return { get: () => getTileTexture(f.color!, 'rgba(255,255,255,0.45)'), unit: [0.6, 0.6] };
  const hsl = { h: f.h!, s: f.s!, l: f.l! };
  if (f.kind === 'herringbone') return { get: () => getHerringboneTexture(hsl), unit: [1.0, 1.0] };
  return { get: () => getWoodTexture(hsl), unit: [0.72, 1.6] };
}
