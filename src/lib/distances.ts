// 선택한 가구에서 가장 가까운 벽·고정물·가구까지의 거리 (4방향)
import type { Rect } from './floorplanGeometry';
import { aabb, type Footprint } from './geometry';
import type { LevelCtx } from './levels';

export interface DistLine {
  dir: '+x' | '-x' | '+z' | '-z';
  from: [number, number];
  to: [number, number];
  dist: number;
}

export function distancesFor(f: Footprint, ctx: LevelCtx, others: Footprint[], max = 3): DistLine[] {
  const r = aabb(f);
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  const obstacles: Rect[] = [...ctx.solids.filter((s) => s.id !== 'bathroom').map((s) => s.rect), ...others.map(aabb)];
  const b = ctx.bounds;
  const ovZ = (o: Rect) => o.z0 < r.z1 - 0.005 && o.z1 > r.z0 + 0.005;
  const ovX = (o: Rect) => o.x0 < r.x1 - 0.005 && o.x1 > r.x0 + 0.005;
  const eps = 0.003;

  let px = b.x1, nx = b.x0, pz = b.z1, nz = b.z0;
  for (const o of obstacles) {
    if (ovZ(o)) {
      if (o.x0 >= r.x1 - eps) px = Math.min(px, o.x0);
      if (o.x1 <= r.x0 + eps) nx = Math.max(nx, o.x1);
    }
    if (ovX(o)) {
      if (o.z0 >= r.z1 - eps) pz = Math.min(pz, o.z0);
      if (o.z1 <= r.z0 + eps) nz = Math.max(nz, o.z1);
    }
  }
  const lines: DistLine[] = [
    { dir: '+x', from: [r.x1, cz], to: [px, cz], dist: px - r.x1 },
    { dir: '-x', from: [r.x0, cz], to: [nx, cz], dist: r.x0 - nx },
    { dir: '+z', from: [cx, r.z1], to: [cx, pz], dist: pz - r.z1 },
    { dir: '-z', from: [cx, r.z0], to: [cx, nz], dist: r.z0 - nz },
  ];
  return lines.filter((l) => l.dist > 0.004 && l.dist <= max);
}
