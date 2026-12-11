// 캔버스로 만드는 기본 그래픽(업로드 전에 보이는 예시 이미지)과 글자 텍스처
import * as THREE from 'three';
import { resolveSrc } from './brand';
import { BRAND as RRAY } from './data';
import { rgbOf, type Mood } from './mood';

/** 기본 그래픽의 포인트 색(브랜드 톤에 따라 바뀜) */
const BRAND = { ...RRAY };
let GLOW = '232,0,45';
let toneId = 'rray';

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

/** 필기체(힐링헤드스파 같은 감성 문구). 기기에 있는 필기체 → 없으면 기울인 세리프 */
const SCRIPT = `'Snell Roundhand', 'Apple Chancery', 'Segoe Script', 'Brush Script MT', 'URW Chancery L', 'Times New Roman', serif`;
let family = FONT;
let styleWord = '';

/** 글자를 칸 폭에 맞춰 크기 조절해서 그린다 */
function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, weight = 800) {
  let s = size;
  do {
    g.font = `${styleWord}${family === SCRIPT ? 400 : weight} ${s}px ${family}`;
    if (g.measureText(text).width <= maxW) break;
    s -= 2;
  } while (s > 8);
  g.fillText(text, x, y);
}

// ── 카운터 뒤 복구 안내 포스터 ──
type RepairCopy = { no: string; lead: string; body: string; close: string; points: [string, string][]; flow?: boolean };
const REPAIR: Record<'A' | 'B', RepairCopy> = {
  A: {
    no: '01',
    lead: '매직도 펌도 거절당한 극손상모, 복구 특화매장에서 해답을 찾으세요.',
    body: '본 매장은 사단법인 한국모발전문가협회의 표준 복구 프로토콜과 알레이(RRAY)의 25년 임상 기술력을 결합해, 녹고 탄 모발의 속 구조부터 단단히 재건합니다.',
    close: '겉만 감추는 임시방편이 아닌 본질적인 복구, 자르기 전에 먼저 1:1 정밀 진단으로 건강한 탄력과 윤기를 되찾아보세요.',
    points: [['표준 복구 프로토콜', '한국모발전문가협회'], ['25년 임상 기술력', '알레이(RRAY)'], ['1:1 정밀 진단', '속 구조부터 재건']],
  },
  B: {
    no: '02',
    lead: '빗질조차 안 되는 녹은 머리·탄 머리, 아직 자르지 마세요.',
    body: '겉보기엔 포기해야 할 것 같아도, 모발 속 잔존 탄력과 손상 깊이를 정확히 진단해 보면 복구 가능한 경우가 많습니다. 복구 특화매장에서는 전문가의 정밀 진단과 객관적인 소견을 바탕으로, 무리한 시술 대신 내 모발에 꼭 맞는 최적의 복구 방향을 제시합니다.',
    close: '가위를 들기 전, 먼저 전문가와 상담해 보세요.',
    points: [['정밀 진단', '잔존 탄력·손상 깊이'], ['객관적 소견', '전문가 판단'], ['맞춤 복구', '최적의 복구 방향']],
    flow: true,
  },
};
function repairText(k: 'A' | 'B') {
  const c = REPAIR[k];
  return `녹은머리, 탄머리 복구전문 RRAY HAIR 알레이 극손상모 복구 특화매장 ${c.no}${c.lead}${c.body}${c.close}${c.points.flat().join('')}→`;
}

/** 글자 단위 줄바꿈(가능하면 띄어쓰기에서 끊는다) */
function wrapLines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const t = cur ? `${cur} ${word}` : word;
    if (g.measureText(t).width <= maxW) {
      cur = t;
      continue;
    }
    if (cur) lines.push(cur);
    cur = word;
    // 한 단어가 너무 길면 글자로 쪼갠다
    while (g.measureText(cur).width > maxW) {
      let i = cur.length;
      while (i > 1 && g.measureText(cur.slice(0, i)).width > maxW) i--;
      lines.push(cur.slice(0, i));
      cur = cur.slice(i);
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
function paragraph(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, weight: number, lh: number) {
  g.font = `${weight} ${size}px ${FONT}`;
  const lines = wrapLines(g, text, maxW);
  lines.forEach((l, i) => g.fillText(l, x, y + i * size * lh));
  return y + lines.length * size * lh;
}
function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** 매장 안내 포스터: 라벨 → 큰 제목 → 리드 → 본문 → 핵심 3칸 → 맺음 문장 → 하단 서명 */
function paintRepairPoster(g: CanvasRenderingContext2D, w: number, h: number, c: RepairCopy) {
  const ch = toneId === 'charlang';
  const C = ch
    ? { bg0: '#f7f1e6', bg1: '#ece0cb', title: '#1b3a2f', accent: '#a8895c', text: '#3e4a43', muted: '#7d847d', card: 'rgba(255,255,255,0.55)', line: 'rgba(168,137,92,0.6)', band: '#1b3a2f', bandFg: '#f4ecdf' }
    : { bg0: '#ffffff', bg1: '#f3f1ec', title: '#1d1e20', accent: '#E8002D', text: '#3a3b3e', muted: '#8a8b8e', card: 'rgba(232,0,45,0.05)', line: 'rgba(232,0,45,0.45)', band: '#3D0010', bandFg: '#ffffff' };
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, C.bg0);
  bg.addColorStop(1, C.bg1);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  // 얇은 안쪽 테두리
  g.strokeStyle = C.line;
  g.lineWidth = 3;
  g.strokeRect(44, 44, w - 88, h - 88);

  const L = 120, R = w - 120, W = R - L;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  // 라벨 + 번호
  g.fillStyle = C.accent;
  g.fillRect(L, 158, 64, 5);
  g.font = `700 34px ${FONT}`;
  g.fillText('극손상모 복구 특화매장', L + 88, 172);
  g.textAlign = 'right';
  g.font = `300 34px ${FONT}`;
  g.fillStyle = C.muted;
  g.fillText(`${c.no} / 02`, R, 172);
  g.textAlign = 'left';

  // 큰 제목
  g.fillStyle = C.title;
  fitText(g, '녹은머리, 탄머리', L - 4, 360, W, 124, 900);
  g.fillStyle = C.accent;
  fitText(g, '복구전문', L - 8, 548, W, 178, 900);

  // 구분선
  g.fillStyle = C.title;
  g.fillRect(L, 592, 90, 6);

  // 리드
  g.fillStyle = C.title;
  let y = paragraph(g, c.lead, L, 688, W, 54, 800, 1.4);
  // 본문
  g.fillStyle = C.text;
  y = paragraph(g, c.body, L, y + 30, W, 38, 500, 1.7);

  // 아래(맺음 띠·핵심 3칸)는 바닥 기준으로 맞춘다 → 두 장의 높이가 같다
  g.font = `700 40px ${FONT}`;
  const lines = wrapLines(g, c.close, W - 80);
  const bandH = 64 + lines.length * 58;
  const by = h - 205 - bandH;
  // 핵심 3칸(B는 화살표로 잇는 흐름)
  const bh = 180, top = Math.min(by - 40 - bh, Math.max(y + 20, by - 48 - bh)), gap = c.flow ? 56 : 24;
  const bw = (W - gap * 2) / 3;
  c.points.forEach(([a, b], i) => {
    const x = L + i * (bw + gap);
    g.fillStyle = C.card;
    roundRect(g, x, top, bw, bh, 20);
    g.fill();
    g.strokeStyle = C.line;
    g.lineWidth = 2;
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = C.accent;
    g.font = `800 26px ${FONT}`;
    g.fillText(c.flow ? `STEP ${i + 1}` : `0${i + 1}`, x + bw / 2, top + 48);
    g.fillStyle = C.title;
    fitText(g, a, x + bw / 2, top + 106, bw - 30, 38, 800);
    g.fillStyle = C.muted;
    fitText(g, b, x + bw / 2, top + 150, bw - 30, 26, 500);
    if (c.flow && i < 2) {
      g.fillStyle = C.accent;
      g.font = `700 40px ${FONT}`;
      g.fillText('→', x + bw + gap / 2, top + bh / 2 + 14);
    }
    g.textAlign = 'left';
  });

  // 맺음 문장 띠
  g.fillStyle = C.band;
  roundRect(g, L, by, W, bandH, 16);
  g.fill();
  g.fillStyle = C.bandFg;
  g.font = `700 40px ${FONT}`;
  lines.forEach((l, i) => g.fillText(l, L + 40, by + 76 + i * 58));

  // 하단 물결 + 서명
  g.lineWidth = 2.5;
  for (let i = 0; i < 2; i++) {
    g.strokeStyle = i ? C.line : 'rgba(0,0,0,0.08)';
    g.beginPath();
    const y0 = h - 176 + i * 20;
    g.moveTo(44, y0);
    g.bezierCurveTo(w * 0.3, y0 - 40, w * 0.62, y0 + 34, w - 44, y0 - 18);
    g.stroke();
  }
  g.fillStyle = C.title;
  g.font = `900 40px ${FONT}`;
  g.fillText('Rray HAIR', L, h - 96);
  const mw = g.measureText('Rray HAIR').width;
  g.font = `600 24px ${FONT}`;
  g.fillStyle = C.muted;
  g.fillText('알레이', L + mw + 14, h - 98);
  g.textAlign = 'right';
  g.fillText('극손상모 복구 특화매장', R, h - 98);
  g.textAlign = 'center';
}

// ── 기본 이미지(프리셋) ──
type Painter = (g: CanvasRenderingContext2D, w: number, h: number) => void;

const PRESETS: Record<string, { w: number; h: number; paint: Painter; text?: string }> = {
  // 카운터 뒤 복구 안내 포스터 2종(문구는 사용자 원문 그대로)
  repairA: { w: 1200, h: 1800, paint: (g, w, h) => paintRepairPoster(g, w, h, REPAIR.A), text: repairText('A') },
  repairB: { w: 1200, h: 1800, paint: (g, w, h) => paintRepairPoster(g, w, h, REPAIR.B), text: repairText('B') },
  // 데미지닥터: 딥레드 그라데이션 + 큰 타이틀
  damageDoctor: {
    w: 1024,
    h: 900,
    paint: (g, w, h) => {
      if (toneId === 'charlang') return paintDamageCharlang(g, w, h);
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, BRAND.deep);
      bg.addColorStop(1, '#7a0020');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      // 은은한 원형 하이라이트
      const rg = g.createRadialGradient(w * 0.75, h * 0.35, 10, w * 0.75, h * 0.35, w * 0.6);
      rg.addColorStop(0, `rgba(${GLOW},0.55)`);
      rg.addColorStop(1, `rgba(${GLOW},0)`);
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
        g.strokeStyle = `rgba(${GLOW},${0.08 + (i % 3) * 0.05})`;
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
  // 힐링헤드스파: 베이지 + 금색 얇은 테두리 + 필기체 (보내 주신 포스터 톤)
  healingSpa: {
    w: 800,
    h: 1100,
    paint: (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#f3ece2');
      bg.addColorStop(1, '#e8dccb');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      // 위쪽 사진 자리: 부드러운 김(스팀) 느낌의 빛
      const rg = g.createRadialGradient(w * 0.62, h * 0.24, 10, w * 0.62, h * 0.24, w * 0.6);
      rg.addColorStop(0, 'rgba(255,255,255,0.95)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, w, h * 0.5);
      g.strokeStyle = '#a98a63';
      g.lineWidth = 2;
      g.strokeRect(w * 0.04, h * 0.03, w * 0.92, h * 0.94);
      g.fillStyle = '#7a5b3c';
      g.textAlign = 'center';
      family = SCRIPT;
      styleWord = 'italic ';
      fitText(g, 'Healing Head Spa', w / 2, h * 0.2, w * 0.8, 110);
      family = FONT;
      styleWord = '';
      g.fillStyle = '#a98a63';
      g.fillRect(w * 0.3, h * 0.47, w * 0.4, 2);
      g.fillStyle = '#4a3a2c';
      fitText(g, '한 사람의 고유의 아름다움을 위해', w / 2, h * 0.56, w * 0.8, 40, 700);
      g.fillStyle = '#6b5a48';
      for (const [i, t] of ['두피를 이해하고', '모발을 연구하고', '세분화된 단백질로'].entries()) fitText(g, t, w / 2, h * (0.64 + i * 0.055), w * 0.7, 32, 500);
      g.fillStyle = '#4a3a2c';
      fitText(g, '과학과 정성이 깃드는 곳', w / 2, h * 0.84, w * 0.8, 40, 700);
      g.fillStyle = '#7a5b3c';
      fitText(g, 'Rray 연구소', w / 2, h * 0.92, w * 0.6, 34, 800);
    },
  },
  // BACKBONE(시술 기법): 연한 블루그레이 + 큰 헤드라인 + 빨강 시술명
  backbone: {
    w: 800,
    h: 1100,
    paint: (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#c9d1da');
      bg.addColorStop(1, '#f2f4f6');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.textAlign = 'center';
      g.fillStyle = '#2a2b2d';
      fitText(g, 'Rray', w / 2, h * 0.08, w * 0.3, 44, 800);
      fitText(g, '윤기와 탄력을 더하다', w / 2, h * 0.2, w * 0.86, 84, 800);
      g.fillStyle = '#4b5057';
      fitText(g, '어떤 명작도 흉내 낼 수 없는 당신만의 품격', w / 2, h * 0.27, w * 0.8, 30, 500);
      // 실루엣 자리
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.ellipse(w / 2, h * 0.55, w * 0.22, h * 0.17, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = BRAND.red;
      fitText(g, 'BACKBONE', w / 2, h * 0.82, w * 0.7, 78, 800);
      g.fillStyle = '#2a2b2d';
      fitText(g, '손상으로 흐트러진 모발의 기본 기둥을 복원합니다', w / 2, h * 0.9, w * 0.84, 28, 500);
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

/** 데미지닥터 벽 그래픽 — 찰랑 톤: 아이보리 바탕 · 물결선 · 포레스트 타이틀 · 샌드 골드 포인트 */
function paintDamageCharlang(g: CanvasRenderingContext2D, w: number, h: number) {
  const C = { ivory: '#f6efe3', sand: '#e6d6bd', gold: '#a8895c', forest: '#1b3a2f', muted: '#5f6b63' };
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, C.ivory);
  bg.addColorStop(1, C.sand);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  // 회복의 물결선(더찰랑 홈페이지 모티프)
  g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    g.strokeStyle = i === 1 ? 'rgba(168,137,92,0.55)' : 'rgba(27,58,47,0.18)';
    g.beginPath();
    const y0 = h * (0.78 + i * 0.05);
    g.moveTo(0, y0);
    g.bezierCurveTo(w * 0.3, y0 - h * 0.12, w * 0.6, y0 + h * 0.1, w, y0 - h * 0.06);
    g.stroke();
  }
  g.textAlign = 'left';
  // 위 작은 라벨: ── THE CHARLANG · 손상모 집중 케어
  g.fillStyle = C.forest;
  g.fillRect(w * 0.08, h * 0.16 - 3, w * 0.07, 4);
  g.fillStyle = C.muted;
  fitText(g, 'DAMAGE CARE · 손상모 복구 전문', w * 0.17, h * 0.17, w * 0.75, 30, 600);
  g.fillStyle = C.forest;
  fitText(g, 'DAMAGE', w * 0.08, h * 0.37, w * 0.84, 150, 900);
  fitText(g, 'DOCTOR', w * 0.08, h * 0.53, w * 0.84, 150, 900);
  g.fillStyle = C.gold;
  fitText(g, '손상모 집중 케어 존', w * 0.08, h * 0.66, w * 0.8, 58, 800);
  g.fillStyle = C.muted;
  fitText(g, '진단 → 채움 → 열로 닫아 잠그기', w * 0.08, h * 0.74, w * 0.8, 34, 500);
  g.fillStyle = C.forest;
  fitText(g, 'Rray Cosmetics', w * 0.08, h * 0.93, w * 0.5, 36, 700);
}


const presetCache = new Map<string, THREE.CanvasTexture>();
const painted: { t: THREE.CanvasTexture; g: CanvasRenderingContext2D; p: (typeof PRESETS)[string] }[] = [];

/** 브랜드 톤 바꾸기: 이미 만든 기본 그래픽도 새 색으로 다시 그린다 */
export function setGraphicsTone(m: Mood) {
  if (m.id === toneId) return;
  toneId = m.id;
  Object.assign(BRAND, { red: m.accent, deep: m.deep, beige: m.beige });
  GLOW = rgbOf(m.accent);
  presetUrlCache.clear();
  for (const { t, g, p } of painted) {
    g.clearRect(0, 0, p.w, p.h);
    p.paint(g, p.w, p.h);
    t.needsUpdate = true;
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('salon:texture'));
}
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
  painted.push({ t, g, p });
  // 폰트가 늦게 도착하면 다시 그린다
  void Promise.all([300, 500, 600, 700, 800, 900].map((wt) => ensureFont(`DAMAGE DOCTOR 손상모 집중 케어 존 신제품 프로모션 지금 매장에서 체험하세요 데미지닥터 시술 체험 이벤트 진단 홈케어 키트${p.text ?? ''}`, wt))).then(() => {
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
  /** 매장명 바로 옆 작은 글자 */
  small?: string;
  bg: string;
  fg: string;
  aspect: number; // 가로/세로
  logo?: string; // 간판 로고 dataURL
  logoScale?: number; // 로고+글자 묶음 크기(1 = 꽉 차게, 실내 로고월·파티션은 작게)
  font?: 'sans' | 'script';
}

// ── 간판 로고: 읽어 두고, 어두운 바탕이면 로고의 검정 부분을 글자색으로 바꾼다 ──
const logoImgs = new Map<string, HTMLImageElement>();
const logoTinted = new Map<string, HTMLCanvasElement>();
function logoImage(src: string): HTMLImageElement | null {
  let img = logoImgs.get(src);
  if (!img) {
    img = new Image();
    img.src = resolveSrc(src) ?? '';
    logoImgs.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
const luminance = (hex: string) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  if (!m) return 1;
  const [r, g, b] = m.slice(1).map((v) => parseInt(v, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
function logoFor(src: string, bg: string, fg: string): HTMLCanvasElement | HTMLImageElement | null {
  const img = logoImage(src);
  if (!img || luminance(bg) > 0.45) return img;
  const key = `${fg}|${src.length}|${src.slice(-64)}`;
  const hit = logoTinted.get(key);
  if (hit) return hit;
  const [c, g] = canvas(img.naturalWidth, img.naturalHeight);
  g.drawImage(img, 0, 0);
  const id = g.getImageData(0, 0, c.width, c.height);
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(fg) ?? ['', 'ff', 'ff', 'ff'];
  const [fr, fgc, fb] = m.slice(1).map((v) => parseInt(v, 16));
  for (let i = 0; i < id.data.length; i += 4) {
    const r = id.data[i], gg = id.data[i + 1], b = id.data[i + 2];
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    // 채도가 낮고 어두운(검정·진회색) 부분만 글자색으로. 빨간 R 같은 색은 그대로
    if (mx - mn < 40 && mx < 110) {
      id.data[i] = fr;
      id.data[i + 1] = fgc;
      id.data[i + 2] = fb;
    }
  }
  g.putImageData(id, 0, 0);
  logoTinted.set(key, c);
  return c;
}

const textCache = new Map<string, THREE.CanvasTexture>();

function paintText(g: CanvasRenderingContext2D, w: number, h: number, s: TextSpec) {
  family = s.font === 'script' ? SCRIPT : FONT;
  styleWord = s.font === 'script' ? 'italic ' : '';
  try {
    paintTextInner(g, w, h, s);
  } finally {
    family = FONT;
    styleWord = '';
  }
}

function paintTextInner(g: CanvasRenderingContext2D, w: number, h: number, s: TextSpec) {
  g.clearRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (s.style === 'sign') {
    g.fillStyle = s.bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = s.fg;
    const logo = s.logo ? logoFor(s.logo, s.bg, s.fg) : null;
    if (logo && w / h < 1.4) {
      // 정사각에 가까운 면(돌출 간판): 로고 위, 글자 아래
      const text = s.text.trim();
      const lh0 = logo.height, lw0 = logo.width;
      const sc = s.logoScale ?? 1;
      const boxH = h * (text ? 0.5 : 0.72) * sc, boxW = w * 0.8 * sc;
      const k = Math.min(boxW / lw0, boxH / lh0);
      const lw = lw0 * k, lh = lh0 * k;
      const ly = text ? h * 0.1 + (boxH - lh) / 2 : (h - lh) / 2;
      g.drawImage(logo, (w - lw) / 2, ly, lw, lh);
      if (text) fitText(g, text, w / 2, h * 0.8, w * 0.86, h * 0.22, 800);
    } else if (logo && !s.text.trim() && (s.sub || s.small)) {
      // 워드마크(로고 이미지 = 매장명) + 옆 작은 글자 + 아래 서브 문구
      const sc = s.logoScale ?? 1;
      const small = s.small?.trim();
      let lh = h * (s.sub ? 0.66 : 0.76) * sc;
      let lw = (logo.width / logo.height) * lh;
      const smallSize = lh * 0.17;
      g.font = `600 ${smallSize}px ${FONT}`;
      const smW = small ? g.measureText(small).width + smallSize * 0.6 : 0;
      const k = Math.min(1, (w * 0.84) / (lw + smW));
      lh *= k;
      lw *= k;
      const top = s.sub ? h * 0.04 : (h - lh) / 2;
      const x0 = (w - lw - smW * k) / 2;
      g.drawImage(logo, x0, top, lw, lh);
      g.textAlign = 'left';
      if (small) {
        g.font = `600 ${smallSize * k}px ${FONT}`;
        g.globalAlpha = 0.85;
        const bl = g.textBaseline;
        g.textBaseline = 'alphabetic';
        g.fillText(small, x0 + lw + smallSize * 0.6 * k, top + lh * 0.82);
        g.textBaseline = bl;
        g.globalAlpha = 1;
      }
      g.textAlign = 'center';
      if (s.sub) {
        g.globalAlpha = 0.85;
        fitText(g, s.sub, w / 2, h * 0.9, w * 0.8, h * 0.15, 600);
        g.globalAlpha = 1;
      }
    } else if (logo) {
      // [로고] | 매장명  (보내 주신 포스터처럼)
      const lw0 = logo.width, lh0 = logo.height;
      const sc = s.logoScale ?? 1;
      const lh = h * 0.62 * sc, lw = Math.min(w * 0.34, (lw0 / lh0) * lh);
      const lhh = lw * (lh0 / lw0);
      const text = s.text.trim();
      const pad = h * 0.18;
      g.font = `${styleWord}700 ${h * 0.42}px ${family}`;
      let size = h * (s.sub ? 0.36 : 0.42) * sc;
      const room = w * 0.9 - lw - pad * 2;
      g.font = `${styleWord}700 ${size}px ${family}`;
      const small = s.small?.trim();
      // 매장명 폭 + 옆 작은 글자 폭(매장명의 38% 크기)
      const nameW = () => {
        g.font = `${styleWord}700 ${size}px ${family}`;
        const a = g.measureText(text).width;
        if (!small) return a;
        g.font = `600 ${size * 0.38}px ${FONT}`;
        const b = g.measureText(small).width + size * 0.22;
        g.font = `${styleWord}700 ${size}px ${family}`;
        return a + b;
      };
      while (size > 8 && Math.max(nameW(), s.sub ? g.measureText(s.sub).width * 0.55 : 0) > room) {
        size -= 2;
        g.font = `${styleWord}700 ${size}px ${family}`;
      }
      const tw = text ? nameW() : 0;
      const total = lw + (text ? pad * 2 + tw : 0);
      const x0 = (w - total) / 2;
      g.drawImage(logo, x0, (h - lhh) / 2, lw, lhh);
      if (text) {
        g.globalAlpha = 0.45;
        g.fillRect(x0 + lw + pad - 1, h * 0.28, 2, h * 0.44);
        g.globalAlpha = 1;
        g.textAlign = 'left';
        const ty = s.sub ? h * 0.44 : h * 0.53;
        g.font = `${styleWord}700 ${size}px ${family}`;
        g.fillText(text, x0 + lw + pad * 2, ty);
        if (small) {
          const mw = g.measureText(text).width;
          g.font = `600 ${size * 0.38}px ${FONT}`;
          g.globalAlpha = 0.85;
          g.fillText(small, x0 + lw + pad * 2 + mw + size * 0.22, ty + size * 0.2);
          g.globalAlpha = 1;
        }
        if (s.sub) {
          g.globalAlpha = 0.8;
          g.font = `${styleWord}600 ${size * 0.5}px ${FONT}`;
          g.fillText(s.sub, x0 + lw + pad * 2, h * 0.74);
          g.globalAlpha = 1;
        }
        g.textAlign = 'center';
      }
    } else if (s.sub) {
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
  const key = JSON.stringify({ ...s, logo: s.logo ? `${s.logo.length}:${s.logo.slice(-80)}` : undefined });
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
  const logoReady = s.logo
    ? new Promise<void>((ok) => {
        const img = logoImgs.get(s.logo!);
        if (!img || img.complete) return ok();
        img.addEventListener('load', () => ok(), { once: true });
        img.addEventListener('error', () => ok(), { once: true });
      })
    : Promise.resolve();
  void Promise.all([ensureFont(`${s.text}${s.sub ?? ''}`), logoReady]).then(() => {
    paintText(g, W, H, s);
    t.needsUpdate = true;
    window.dispatchEvent(new Event('salon:texture'));
  });
  return t;
}
