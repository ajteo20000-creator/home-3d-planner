// 이미지: 업로드한 사진(dataURL) 또는 기본 그래픽('preset:<id>') → 3D 텍스처
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { opaqueBounds, removeBackground } from '../lib/photo';
import { isVideo, resolveSrc } from './brand';
import { presetAspect, presetTexture } from './graphics';

const cache = new Map<string, THREE.Texture>();

export function useImageTexture(raw: string | undefined): THREE.Texture | null {
  const invalidate = useThree((s) => s.invalidate);
  return useMemo(() => {
    if (!raw) return null;
    if (raw.startsWith('preset:')) return presetTexture(raw.slice(7));
    const src = resolveSrc(raw);
    if (!src) return null;
    const hit = cache.get(src);
    if (hit) return hit;
    if (isVideo(src)) {
      // LED 영상: 소리 없이 반복 재생(자동재생은 음소거여야 브라우저가 허용)
      const v = document.createElement('video');
      v.src = src;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.crossOrigin = 'anonymous';
      v.preload = 'auto';
      v.addEventListener('loadeddata', () => window.dispatchEvent(new Event('salon:texture')), { once: true });
      void v.play().catch(() => {
        // 자동재생이 막히면 첫 클릭 때 재생
        const go = () => void v.play().catch(() => undefined);
        window.addEventListener('pointerdown', go, { once: true });
      });
      const t = new THREE.VideoTexture(v);
      t.colorSpace = THREE.SRGBColorSpace;
      cache.set(src, t);
      return t;
    }
    // 화면은 변화가 있을 때만 그리므로 사진을 다 읽으면 한 번 다시 그린다
    const t = new THREE.TextureLoader().load(src, () => {
      invalidate();
      window.dispatchEvent(new Event('salon:texture'));
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    cache.set(src, t);
    return t;
  }, [raw, invalidate]);
}

/** 영상 텍스처가 있으면 새 프레임마다 화면을 다시 그린다 */
function useVideoFrames(t: THREE.Texture | null) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const v = (t as THREE.VideoTexture | null)?.image as HTMLVideoElement | undefined;
    if (!(t instanceof THREE.VideoTexture) || !v) return;
    let stop = false;
    const rvfc = (v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback?.bind(v);
    if (rvfc) {
      const tick = () => {
        if (stop) return;
        invalidate();
        rvfc(tick);
      };
      rvfc(tick);
      return () => {
        stop = true;
      };
    }
    const id = window.setInterval(() => invalidate(), 1000 / 30);
    return () => window.clearInterval(id);
  }, [t, invalidate]);
}

/** 면 비율(가로/세로)에 맞춰 찌그러지지 않게 가운데를 잘라 채운다(cover) */
export function useCoverTexture(src: string | undefined, aspect: number): THREE.Texture | null {
  const base = useImageTexture(src);
  useVideoFrames(base);
  const [n, setN] = useState(0);
  useEffect(() => {
    const on = () => setN((v) => v + 1);
    window.addEventListener('salon:texture', on);
    return () => window.removeEventListener('salon:texture', on);
  }, []);
  const img = base?.image as { width?: number; height?: number; videoWidth?: number; videoHeight?: number } | undefined;
  const iw = img?.videoWidth || img?.width, ih = img?.videoHeight || img?.height;
  const ia = iw && ih ? iw / ih : 0;
  return useMemo(() => {
    if (!base || !ia || Math.abs(ia - aspect) < 0.02) return base;
    const t = base.clone();
    if (ia > aspect) {
      t.repeat.set(aspect / ia, 1);
      t.offset.set((1 - aspect / ia) / 2, 0);
    } else {
      t.repeat.set(1, ia / aspect);
      t.offset.set(0, (1 - ia / aspect) / 2);
    }
    t.needsUpdate = true;
    return t;
    // n: 사진이 다 읽힌 뒤 비율을 다시 계산
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, ia, aspect, n]);
}

/** 업로드 사진을 작게 줄여 dataURL로 (저장 공간 절약). 투명 배경은 유지 */
export async function readImage(file: Blob, max = 1280): Promise<{ src: string; aspect: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error('사진을 읽을 수 없어요'));
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(img, 0, 0, w, h);
    let src = c.toDataURL('image/webp', 0.85);
    if (!src.startsWith('data:image/webp')) src = c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85);
    return { src, aspect: w / h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 이미지 비율 (업로드 사진은 읽어서) */
export function imageAspect(raw: string): Promise<number> {
  if (raw.startsWith('preset:')) return Promise.resolve(presetAspect(raw.slice(7)));
  const src = resolveSrc(raw) ?? '';
  return new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i.naturalWidth / Math.max(1, i.naturalHeight));
    i.onerror = () => ok(1);
    i.src = src;
  });
}

/** 로고 파일 → 투명 배경 PNG. 이미 투명하면 그대로, 단색 배경이면 지우고, 여백은 잘라낸다 */
export async function readLogo(file: Blob, max = 640): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error('로고 파일을 읽을 수 없어요'));
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, w, h);
    const id = g.getImageData(0, 0, w, h);
    // 테두리에 투명 픽셀이 있으면 이미 배경이 없는 로고
    let clear = 0;
    for (let x = 0; x < w; x++) clear += +(id.data[x * 4 + 3] < 200) + +(id.data[((h - 1) * w + x) * 4 + 3] < 200);
    if (clear < w * 0.2) removeBackground(id.data, w, h, 40);
    g.putImageData(id, 0, 0);
    const b = opaqueBounds(id.data, w, h);
    const cw = b.x1 - b.x0 + 1, ch = b.y1 - b.y0 + 1;
    const out = document.createElement('canvas');
    out.width = cw;
    out.height = ch;
    out.getContext('2d')!.drawImage(c, b.x0, b.y0, cw, ch, 0, 0, cw, ch);
    return out.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
