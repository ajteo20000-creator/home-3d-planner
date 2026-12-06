// 위에서 본 회전 사각형(OBB) 계산. 회전 규칙은 three.js rotation.y와 같다.
import type { Rect } from './floorplanGeometry';

export interface Footprint {
  x: number;
  z: number;
  w: number;
  d: number;
  rot: number; // 도(deg)
}

export type Pt = [number, number];

const rad = (deg: number) => (deg * Math.PI) / 180;

/** 로컬(lx, lz) → 월드 */
export function toWorld(f: Footprint, lx: number, lz: number): Pt {
  const t = rad(f.rot);
  const c = Math.cos(t), s = Math.sin(t);
  return [f.x + lx * c + lz * s, f.z - lx * s + lz * c];
}

export function corners(f: Footprint): Pt[] {
  const hw = f.w / 2, hd = f.d / 2;
  return [toWorld(f, -hw, -hd), toWorld(f, hw, -hd), toWorld(f, hw, hd), toWorld(f, -hw, hd)];
}

export function aabb(f: Footprint): Rect {
  const cs = corners(f);
  const xs = cs.map((p) => p[0]), zs = cs.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

export const rectFootprint = (r: Rect): Footprint => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, w: r.x1 - r.x0, d: r.z1 - r.z0, rot: 0 });

function axes(cs: Pt[]): Pt[] {
  return [0, 1].map((i) => {
    const [a, b] = [cs[i], cs[i + 1]];
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const len = Math.hypot(ex, ez) || 1;
    return [-ez / len, ex / len] as Pt;
  });
}

/** 분리축 정리(SAT): 닿기만 하는 것(eps 이하)은 겹침이 아님 */
export function obbOverlap(a: Footprint, b: Footprint, eps = 0.002): boolean {
  const ca = corners(a), cb = corners(b);
  for (const ax of [...axes(ca), ...axes(cb)]) {
    const pa = ca.map((p) => p[0] * ax[0] + p[1] * ax[1]);
    const pb = cb.map((p) => p[0] * ax[0] + p[1] * ax[1]);
    if (Math.max(...pa) <= Math.min(...pb) + eps || Math.max(...pb) <= Math.min(...pa) + eps) return false;
  }
  return true;
}

export const rectOverlap = (a: Footprint, r: Rect, eps = 0.002) => obbOverlap(a, rectFootprint(r), eps);

/** 겹치는 면적이 아니라 "깊이"가 필요할 때: 두 AABB 겹침 크기 */
export function rectInside(inner: Rect, outer: Rect, eps = 0.005) {
  return inner.x0 >= outer.x0 - eps && inner.x1 <= outer.x1 + eps && inner.z0 >= outer.z0 - eps && inner.z1 <= outer.z1 + eps;
}
