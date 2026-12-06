// 자주 쓰는 3D 조각: x/z 범위와 높이 범위로 박스를 만든다
import { useEffect, useMemo } from 'react';
import type * as THREE from 'three';
import type { Rect } from '../lib/floorplanGeometry';

interface BlockProps {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  color?: string;
  roughness?: number;
  metalness?: number;
  opacity?: number;
  map?: THREE.Texture;
  cast?: boolean;
  receive?: boolean;
  name?: string;
}

/** 축 정렬 박스 (min/max 좌표로 지정) */
export function Block({ x0, x1, y0, y1, z0, z1, color = '#fff', roughness = 0.85, metalness = 0, opacity, map, cast = true, receive = true, name }: BlockProps) {
  const w = Math.max(1e-4, x1 - x0);
  const h = Math.max(1e-4, y1 - y0);
  const d = Math.max(1e-4, z1 - z0);
  const transparent = opacity !== undefined && opacity < 1;
  return (
    <mesh name={name} position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} castShadow={cast && !transparent} receiveShadow={receive}>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} transparent={transparent} opacity={opacity ?? 1} map={map} depthWrite={!transparent} />
    </mesh>
  );
}

/** 평면 사각형 영역을 높이 y0~y1 박스로 */
export function RectBlock({ r, y0, y1, ...rest }: { r: Rect; y0: number; y1: number } & Omit<BlockProps, 'x0' | 'x1' | 'z0' | 'z1' | 'y0' | 'y1'>) {
  return <Block x0={r.x0} x1={r.x1} z0={r.z0} z1={r.z1} y0={y0} y1={y1} {...rest} />;
}

/** 공유 텍스처를 복제해 반복 횟수만 다르게 쓴다 */
export function useRepeatTexture(get: () => THREE.Texture, rx: number, ry: number, rotation = 0) {
  const tex = useMemo(() => {
    const t = get().clone();
    t.needsUpdate = true;
    return t;
  }, [get]);
  useMemo(() => {
    tex.repeat.set(rx, ry);
    tex.rotation = rotation;
  }, [tex, rx, ry, rotation]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** 사각형 a에서 b를 뺀 나머지를 최대 4개의 사각형으로 */
export function subtractRect(a: Rect, b: Rect | null): Rect[] {
  if (!b) return [a];
  const ix0 = Math.max(a.x0, b.x0), ix1 = Math.min(a.x1, b.x1);
  const iz0 = Math.max(a.z0, b.z0), iz1 = Math.min(a.z1, b.z1);
  if (ix1 <= ix0 || iz1 <= iz0) return [a];
  const out: Rect[] = [];
  if (iz0 > a.z0) out.push({ x0: a.x0, x1: a.x1, z0: a.z0, z1: iz0 });
  if (iz1 < a.z1) out.push({ x0: a.x0, x1: a.x1, z0: iz1, z1: a.z1 });
  if (ix0 > a.x0) out.push({ x0: a.x0, x1: ix0, z0: iz0, z1: iz1 });
  if (ix1 < a.x1) out.push({ x0: ix1, x1: a.x1, z0: iz0, z1: iz1 });
  return out;
}
