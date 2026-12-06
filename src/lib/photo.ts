// 상품 사진 → 3D용 이미지: 작게 줄이고, 흰(단색) 배경을 지우고, 물건만 남게 잘라낸다. 모두 브라우저 안에서 처리(서버 없음)

export interface ProcessedPhoto {
  src: string; // dataURL
  avg: string; // 물건 부분 평균색
  aspect: number; // 가로 / 세로 (잘라낸 뒤)
  bgRemoved: boolean;
}

const MAX = 480;

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      ok(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      fail(new Error('사진을 읽을 수 없어요'));
    };
    img.src = url;
  });
}

/**
 * 테두리에서 시작해 배경색과 비슷한 픽셀을 지운다(flood fill).
 * 물건 안쪽의 흰 부분은 테두리와 이어져 있지 않으면 남는다.
 * 반환: 지운 픽셀 비율 (배경이 단색이 아니면 0에 가까움)
 */
export function removeBackground(data: Uint8ClampedArray, w: number, h: number, tol = 30): number {
  const px = (i: number) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
  // 네 모서리 평균을 배경색으로 본다
  const cs = [0, w - 1, (h - 1) * w, h * w - 1].map(px);
  const bg = [0, 1, 2].map((k) => cs.reduce((a, c) => a + c[k], 0) / 4);
  const spread = Math.max(...cs.map((c) => Math.hypot(c[0] - bg[0], c[1] - bg[1], c[2] - bg[2])));
  if (spread > 40) return 0; // 모서리 색이 제각각 = 단색 배경 아님
  const near = (i: number) => {
    const [r, g, b] = px(i);
    return Math.hypot(r - bg[0], g - bg[1], b - bg[2]) <= tol;
  };
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  let removed = 0;
  while (stack.length) {
    const i = stack.pop()!;
    if (seen[i]) continue;
    seen[i] = 1;
    if (!near(i)) continue;
    data[i * 4 + 3] = 0;
    removed++;
    const x = i % w, y = (i / w) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - w);
    if (y < h - 1) stack.push(i + w);
  }
  // 가장자리 부드럽게: 지운 픽셀 옆의 밝은 픽셀은 반투명
  for (let i = 0; i < w * h; i++) {
    if (data[i * 4 + 3] === 0) continue;
    const x = i % w, y = (i / w) | 0;
    const nb = [x > 0 && i - 1, x < w - 1 && i + 1, y > 0 && i - w, y < h - 1 && i + w].filter((v): v is number => v !== false);
    if (nb.some((j) => data[j * 4 + 3] === 0) && near(i) === false) {
      const [r, g, b] = px(i);
      const dd = Math.hypot(r - bg[0], g - bg[1], b - bg[2]);
      if (dd < tol * 2.5) data[i * 4 + 3] = Math.round(255 * Math.min(1, dd / (tol * 2.5)));
    }
  }
  return removed / (w * h);
}

/** 불투명한 픽셀이 있는 범위 */
export function opaqueBounds(data: Uint8ClampedArray, w: number, h: number) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > 20) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? { x0: 0, y0: 0, x1: w - 1, y1: h - 1 } : { x0, y0, x1, y1 };
}

export async function processPhoto(file: Blob): Promise<ProcessedPhoto> {
  const img = await loadImage(file);
  const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * k));
  const h = Math.max(1, Math.round(img.naturalHeight * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h);
  const ratio = removeBackground(id.data, w, h);
  const bgRemoved = ratio > 0.03;
  if (!bgRemoved) for (let i = 3; i < id.data.length; i += 4) id.data[i] = 255;
  const b = opaqueBounds(id.data, w, h);
  // 평균색 (불투명 부분)
  let r = 0, gg = 0, bb = 0, n = 0;
  for (let i = 0; i < id.data.length; i += 16) {
    if (id.data[i + 3] < 128) continue;
    r += id.data[i];
    gg += id.data[i + 1];
    bb += id.data[i + 2];
    n++;
  }
  const hex = (v: number) => Math.round(v / Math.max(1, n)).toString(16).padStart(2, '0');
  g.putImageData(id, 0, 0);
  // 물건 부분만 잘라낸다
  const cw = b.x1 - b.x0 + 1, ch = b.y1 - b.y0 + 1;
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  out.getContext('2d')!.drawImage(c, b.x0, b.y0, cw, ch, 0, 0, cw, ch);
  // WebP(투명 지원, 작음) → 안 되는 브라우저는 PNG
  let src = out.toDataURL('image/webp', 0.86);
  if (!src.startsWith('data:image/webp')) src = out.toDataURL(bgRemoved ? 'image/png' : 'image/jpeg', 0.86);
  return { src, avg: `#${hex(r)}${hex(gg)}${hex(bb)}`, aspect: cw / ch, bgRemoved };
}
