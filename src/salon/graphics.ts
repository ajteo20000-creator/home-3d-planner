// 캔버스로 만드는 기본 그래픽(업로드 전에 보이는 예시 이미지)과 글자 텍스처
import * as THREE from 'three';
import { BRAND } from './data';

const FONT = `'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;

/** 한글 폰트 조각(서브셋)을 미리 받아 둔다. 캔버스는 폰트를 스스로 내려받지 않는다 */
export function ensureFont(text: string, weight = 800): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  return document.fonts
    .load(`${weight} 64px 'Pretendard Variable'`, text || 'A가')
    .then(() => undefined)
    .catch(() => undefined);
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

/** 글자를 칸 폭에 맞춰 크기 조절해서 그린다 */
function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, weight = 800) {
  let s = size;
  do {
    g.font = `${weight} ${s}px ${FONT}`;
    if (g.measureText(text).width <= maxW) break;
    s -= 2;
  } while (s > 8);
  g.fillText(text, x, y);
}

// ── 기본 이미지(프리셋) ──
type Painter = (g: CanvasRenderingContext2D, w: number, h: number) => void;

const PRESETS: Record<string, { w: number; h: number; paint: Painter }> = {
  // 데미지닥터: 딥레드 그라데이션 + 큰 타이틀
  damageDoctor: {
    w: 1024,
    h: 900,
    paint: (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, BRAND.deep);
      bg.addColorStop(1, '#7a0020');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      // 은은한 원형 하이라이트
      const rg = g.createRadialGradient(w * 0.75, h * 0.35, 10, w * 0.75, h * 0.35, w * 0.6);
      rg.addColorStop(0, 'rgba(232,0,45,0.55)');
      rg.addColorStop(1, 'rgba(232,0,45,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = BRAND.red;
      g.fillRect(w * 0.08, h * 0.2, w * 0.12, 10);
      g.fillStyle = '#ffffff';
      g.textAlign = 'left';
      fitText(g, 'DAMAGE', w * 0.08, h * 0.38, w * 0.84, 150, 900);
      fitText(g, 'DOCTOR', w * 0.08, h * 0.54, w * 0.84, 150, 900);
      g.fillStyle = BRAND.beige;
      fitText(g, '손상모 집중 케어 존', w * 0.08, h * 0.68, w * 0.8, 58, 700);
      g.globalAlpha = 0.8;
      fitText(g, 'Rray Cosmetics', w * 0.08, h * 0.9, w * 0.5, 40, 600);
      g.globalAlpha = 1;
    },
  },
  // 신제품: 베이지 바탕 + 레드 포인트
  newProduct: {
    w: 768,
    h: 1152,
    paint: (g, w, h) => {
      g.fillStyle = '#f4f1ea';
      g.fillRect(0, 0, w, h);
      g.fillStyle = BRAND.beige;
      g.fillRect(0, h * 0.62, w, h * 0.38);
      // 제품 병 실루엣
      const bottle = (x: number, bw: number, bh: number, c: string) => {
        g.fillStyle = c;
        g.beginPath();
        g.roundRect(x - bw / 2, h * 0.62 - bh, bw, bh, 18);
        g.fill();
        g.fillRect(x - bw * 0.18, h * 0.62 - bh - 50, bw * 0.36, 52);
      };
      bottle(w * 0.36, 150, 330, '#ffffff');
      bottle(w * 0.62, 170, 400, BRAND.deep);
      g.fillStyle = BRAND.red;
      g.fillRect(w * 0.62 - 85, h * 0.62 - 250, 170, 12);
      g.fillStyle = BRAND.red;
      g.textAlign = 'center';
      fitText(g, 'NEW', w / 2, h * 0.16, w * 0.8, 150, 900);
      g.fillStyle = '#2a2b2d';
      fitText(g, '신제품 프로모션', w / 2, h * 0.24, w * 0.8, 62, 800);
      g.fillStyle = BRAND.deep;
      fitText(g, '지금 매장에서 체험하세요', w / 2, h * 0.76, w * 0.85, 46, 700);
      g.fillStyle = '#5a4a44';
      fitText(g, 'Rray Cosmetics', w / 2, h * 0.92, w * 0.6, 36, 600);
    },
  },
  // 프로모션: 어두운 바탕 LED용
  promo: {
    w: 1280,
    h: 720,
    paint: (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, w, 0);
      bg.addColorStop(0, '#120006');
      bg.addColorStop(1, BRAND.deep);
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) {
        g.strokeStyle = `rgba(232,0,45,${0.08 + (i % 3) * 0.05})`;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(w * 0.82, h * 0.5, 60 + i * 34, 0, Math.PI * 2);
        g.stroke();
      }
      g.textAlign = 'left';
      g.fillStyle = BRAND.red;
      fitText(g, 'PROMOTION', w * 0.07, h * 0.36, w * 0.6, 120, 900);
      g.fillStyle = '#ffffff';
      fitText(g, '데미지닥터 시술 체험 이벤트', w * 0.07, h * 0.56, w * 0.62, 66, 800);
      g.fillStyle = BRAND.beige;
      fitText(g, '손상모 진단 · 집중 케어 · 홈케어 키트', w * 0.07, h * 0.72, w * 0.62, 40, 600);
    },
  },
  // 자연 풍경: 큐브 LED 예시
  landscape: {
    w: 512,
    h: 512,
    paint: (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h * 0.6);
      sky.addColorStop(0, '#5ea3e0');
      sky.addColorStop(1, '#d9ecf7');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      const sun = g.createRadialGradient(w * 0.55, h * 0.5, 4, w * 0.55, h * 0.5, w * 0.35);
      sun.addColorStop(0, 'rgba(255,250,210,1)');
      sun.addColorStop(0.2, 'rgba(255,230,140,0.8)');
      sun.addColorStop(1, 'rgba(255,230,140,0)');
      g.fillStyle = sun;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#5f8f3e';
      g.beginPath();
      g.moveTo(0, h * 0.58);
      g.bezierCurveTo(w * 0.3, h * 0.5, w * 0.6, h * 0.62, w, h * 0.55);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.fill();
      const grass = g.createLinearGradient(0, h * 0.6, 0, h);
      grass.addColorStop(0, '#8fc04a');
      grass.addColorStop(1, '#3d7a22');
      g.fillStyle = grass;
      g.fillRect(0, h * 0.64, w, h * 0.36);
      let seed = 5;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 260; i++) {
        const x = rnd() * w, y = h * 0.66 + rnd() * h * 0.34;
        g.strokeStyle = `rgba(${40 + rnd() * 60},${110 + rnd() * 80},${20 + rnd() * 30},0.8)`;
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (rnd() - 0.5) * 8, y - 12 - rnd() * 22);
        g.stroke();
      }
      // 위쪽 나뭇잎
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(${50 + rnd() * 40},${110 + rnd() * 60},${30 + rnd() * 20},0.85)`;
        g.beginPath();
        g.ellipse(rnd() * w, rnd() * h * 0.18, 14 + rnd() * 18, 8 + rnd() * 10, rnd() * 3, 0, Math.PI * 2);
        g.fill();
      }
    },
  },
};

const presetCache = new Map<string, THREE.CanvasTexture>();
const presetUrlCache = new Map<string, string>();

export function presetTexture(id: string): THREE.CanvasTexture {
  const hit = presetCache.get(id);
  if (hit) return hit;
  const p = PRESETS[id] ?? PRESETS.newProduct;
  const [c, g] = canvas(p.w, p.h);
  p.paint(g, p.w, p.h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  presetCache.set(id, t);
  // 폰트가 늦게 도착하면 다시 그린다
  void ensureFont('DAMAGE DOCTOR 손상모 집중 케어 존 신제품 프로모션 지금 매장에서 체험하세요 데미지닥터 시술 체험 이벤트 진단 홈케어 키트').then(() => {
    g.clearRect(0, 0, p.w, p.h);
    p.paint(g, p.w, p.h);
    t.needsUpdate = true;
    window.dispatchEvent(new Event('salon:texture'));
  });
  return t;
}

/** UI 썸네일용 */
export function presetDataUrl(id: string): string {
  const hit = presetUrlCache.get(id);
  if (hit) return hit;
  const p = PRESETS[id] ?? PRESETS.newProduct;
  const [c, g] = canvas(p.w / 4, p.h / 4);
  g.scale(0.25, 0.25);
  p.paint(g, p.w, p.h);
  const url = c.toDataURL('image/png');
  presetUrlCache.set(id, url);
  return url;
}

/** 이미지 비율(가로/세로) */
export const presetAspect = (id: string) => {
  const p = PRESETS[id] ?? PRESETS.newProduct;
  return p.w / p.h;
};

// ── 글자 텍스처: 간판·네온·존 ──
export type TextStyle = 'sign' | 'neon' | 'zone';

export interface TextSpec {
  style: TextStyle;
  text: string;
  sub?: string;
  bg: string;
  fg: string;
  aspect: number; // 가로/세로
}

const textCache = new Map<string, THREE.CanvasTexture>();

function paintText(g: CanvasRenderingContext2D, w: number, h: number, s: TextSpec) {
  g.clearRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (s.style === 'sign') {
    g.fillStyle = s.bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = s.fg;
    if (s.sub) {
      fitText(g, s.text, w / 2, h * 0.4, w * 0.9, h * 0.5, 900);
      g.globalAlpha = 0.85;
      fitText(g, s.sub, w / 2, h * 0.78, w * 0.85, h * 0.2, 700);
      g.globalAlpha = 1;
    } else fitText(g, s.text, w / 2, h * 0.53, w * 0.9, h * 0.62, 900);
  } else if (s.style === 'neon') {
    // 빛 번짐 → 글자
    g.fillStyle = s.fg;
    g.shadowColor = s.fg;
    for (const blur of [h * 0.35, h * 0.18, h * 0.06]) {
      g.shadowBlur = blur;
      fitText(g, s.text, w / 2, h * 0.53, w * 0.86, h * 0.56, 800);
    }
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.globalAlpha = 0.7;
    fitText(g, s.text, w / 2, h * 0.53, w * 0.86, h * 0.56, 800);
    g.globalAlpha = 1;
  } else {
    // 존: 반투명 바탕 + 테두리 + 글자
    g.fillStyle = s.bg;
    g.globalAlpha = 0.16;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
    g.strokeStyle = s.bg;
    g.lineWidth = Math.min(w, h) * 0.025;
    g.setLineDash([Math.min(w, h) * 0.06, Math.min(w, h) * 0.035]);
    g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth);
    g.setLineDash([]);
    const bh = Math.min(h * 0.16, w * 0.12);
    g.fillStyle = s.bg;
    g.fillRect(w * 0.08, h - bh * 1.6, w * 0.84, bh);
    g.fillStyle = s.fg;
    fitText(g, s.text, w / 2, h - bh * 1.1, w * 0.8, bh * 0.62, 800);
  }
}

export function textTexture(s: TextSpec): THREE.CanvasTexture {
  const key = JSON.stringify(s);
  const hit = textCache.get(key);
  if (hit) return hit;
  const H = s.style === 'zone' ? 512 : 256;
  const W = Math.round(Math.min(2048, Math.max(128, H * s.aspect)));
  const [c, g] = canvas(W, H);
  paintText(g, W, H, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  textCache.set(key, t);
  void ensureFont(`${s.text}${s.sub ?? ''}`).then(() => {
    paintText(g, W, H, s);
    t.needsUpdate = true;
    window.dispatchEvent(new Event('salon:texture'));
  });
  return t;
}
