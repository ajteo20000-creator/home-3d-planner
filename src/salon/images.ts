// 이미지: 업로드한 사진(dataURL) 또는 기본 그래픽('preset:<id>') → 3D 텍스처
import { useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { presetAspect, presetTexture } from './graphics';

const cache = new Map<string, THREE.Texture>();

export function useImageTexture(src: string | undefined): THREE.Texture | null {
  const invalidate = useThree((s) => s.invalidate);
  return useMemo(() => {
    if (!src) return null;
    if (src.startsWith('preset:')) return presetTexture(src.slice(7));
    const hit = cache.get(src);
    if (hit) return hit;
    // 화면은 변화가 있을 때만 그리므로 사진을 다 읽으면 한 번 다시 그린다
    const t = new THREE.TextureLoader().load(src, () => invalidate());
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    cache.set(src, t);
    return t;
  }, [src, invalidate]);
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
export function imageAspect(src: string): Promise<number> {
  if (src.startsWith('preset:')) return Promise.resolve(presetAspect(src.slice(7)));
  return new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i.naturalWidth / Math.max(1, i.naturalHeight));
    i.onerror = () => ok(1);
    i.src = src;
  });
}
