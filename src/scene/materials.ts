// 공용 색·재질. 무거운 텍스처 파일 대신 캔버스로 나뭇결·타일을 생성한다(오프라인·배포 안정성).
import * as THREE from 'three';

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

let woodTex: THREE.CanvasTexture | null = null;

/** 마루 나뭇결 텍스처 (판재 4장 = 0.72m 폭) */
export function getWoodTexture(): THREE.CanvasTexture {
  if (woodTex) return woodTex;
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const planks = 4;
  const pw = size / planks;
  for (let i = 0; i < planks; i++) {
    // 판재마다 길이 방향 이음매 위치를 다르게
    let y = -rnd() * size;
    while (y < size) {
      const len = size * (0.55 + rnd() * 0.5);
      const l = 64 + rnd() * 10;
      g.fillStyle = `hsl(${30 + rnd() * 6}, ${38 + rnd() * 10}%, ${l}%)`;
      g.fillRect(i * pw, y, pw, len);
      // 나뭇결
      for (let k = 0; k < 26; k++) {
        const x = i * pw + rnd() * pw;
        g.strokeStyle = `rgba(110, 75, 40, ${0.04 + rnd() * 0.07})`;
        g.lineWidth = 0.6 + rnd() * 1.6;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + (rnd() - 0.5) * 10, y + len * 0.33, x + (rnd() - 0.5) * 10, y + len * 0.66, x + (rnd() - 0.5) * 6, y + len);
        g.stroke();
      }
      g.fillStyle = 'rgba(80,55,30,0.35)';
      g.fillRect(i * pw, y, pw, 2);
      y += len;
    }
    g.fillStyle = 'rgba(80,55,30,0.28)';
    g.fillRect(i * pw, 0, 2, size);
  }
  woodTex = new THREE.CanvasTexture(c);
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.anisotropy = 8;
  return woodTex;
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
