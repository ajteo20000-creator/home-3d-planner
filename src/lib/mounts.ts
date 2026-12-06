// 붙이는 방식별 높이·위치: 바닥 / 올려놓기(가구 윗면) / 벽 부착 / 천장
import { catalogById, isSoft } from '../data/catalog';
import type { LevelId, PlacedItem } from '../data/design';
import type { Footprint } from './geometry';
import type { LevelCtx } from './levels';
import { footprintOf } from './placement';

/** 점이 회전 사각형 안에 있는가 */
export function pointInFootprint(x: number, z: number, f: Footprint, eps = 0.001): boolean {
  // 월드 → 로컬: toWorld의 역회전
  const t = (f.rot * Math.PI) / 180;
  const c = Math.cos(t), s = Math.sin(t);
  const dx = x - f.x, dz = z - f.z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) <= f.w / 2 + eps && Math.abs(lz) <= f.d / 2 + eps;
}

/** 올려놓기: 중심 아래에 있는 가장 높은 가구 윗면(바닥 기준). 없으면 0 */
export function supportTop(it: PlacedItem, items: PlacedItem[]): number {
  let top = 0;
  for (const o of items) {
    if (o.id === it.id || o.level !== it.level) continue;
    const oc = catalogById(o.catalogId);
    if (oc.mount !== 'floor' || isSoft(oc)) continue;
    if (pointInFootprint(it.x, it.z, footprintOf(o))) top = Math.max(top, o.size.h);
  }
  return top;
}

/** 이 층 바닥에서 가구 밑면까지 높이(m) */
export function baseY(it: PlacedItem, items: PlacedItem[], ctx: LevelCtx): number {
  const cat = catalogById(it.catalogId);
  switch (cat.mount) {
    case 'surface':
      return supportTop(it, items);
    case 'ceiling':
      return Math.max(0, ctx.ceilingAt(it.x, it.z) - ctx.floorY - it.size.h);
    case 'wall':
      return it.y ?? cat.defaultY ?? 1.2;
    default:
      return 0;
  }
}

export interface WallSlot {
  wall: 'front' | 'back' | 'left' | 'right';
  x: number;
  z: number;
  rot: number;
}

/** 벽 부착형: (x, z)에서 가장 가까운 벽에 등을 붙인다. 정면(+z 로컬)은 방 안쪽을 본다 */
export function snapToWall(x: number, z: number, size: { w: number; d: number }, level: LevelId, ctx: LevelCtx): WallSlot {
  const b = ctx.bounds;
  const hw = size.w / 2, hd = size.d / 2;
  const clampX = (v: number) => Math.min(b.x1 - hw, Math.max(b.x0 + hw, v));
  const clampZ = (v: number) => Math.min(b.z1 - hw, Math.max(b.z0 + hw, v));
  const cands: (WallSlot & { dist: number })[] = [
    { wall: 'front', x: clampX(x), z: b.z0 + hd, rot: 0, dist: Math.abs(z - b.z0) },
    { wall: 'left', x: b.x0 + hd, z: clampZ(z), rot: 90, dist: Math.abs(x - b.x0) },
    { wall: 'right', x: b.x1 - hd, z: clampZ(z), rot: 270, dist: Math.abs(x - b.x1) },
  ];
  // 복층의 안쪽 가장자리는 난간(벽 아님)
  if (level === 'ground') cands.push({ wall: 'back', x: clampX(x), z: b.z1 - hd, rot: 180, dist: Math.abs(z - b.z1) });
  cands.sort((a, c) => a.dist - c.dist);
  const { wall, x: bx, z: bz, rot } = cands[0];
  return { wall, x: bx, z: bz, rot };
}
