// 가구 이동 규칙: 범위 안으로 가두기, 격자·벽·정렬 스냅, 놓을 수 없는 곳이면 가장 가까운 유효 위치
import type { PlacedItem } from '../data/design';
import type { Rect } from './floorplanGeometry';
import { aabb, obbOverlap, rectOverlap, type Footprint } from './geometry';
import type { LevelCtx } from './levels';

export const GRID = 0.05;
export const WALL_SNAP = 0.08; // 벽에서 8cm 안이면 등을 붙인다
export const ALIGN_SNAP = 0.03; // 다른 가구 모서리와 3cm 안이면 맞춘다

export const footprintOf = (it: Pick<PlacedItem, 'x' | 'z' | 'size' | 'rotationDeg'>): Footprint => ({
  x: it.x,
  z: it.z,
  w: it.size.w,
  d: it.size.d,
  rot: it.rotationDeg,
});

export interface Guide {
  axis: 'x' | 'z'; // x = 세로선(x 고정), z = 가로선
  at: number;
  from: number;
  to: number;
}

/** AABB가 범위 안에 들어오도록 중심을 옮긴다 */
export function clampInto(f: Footprint, b: Rect): Footprint {
  const r = aabb(f);
  let dx = 0, dz = 0;
  if (r.x1 - r.x0 > b.x1 - b.x0) dx = (b.x0 + b.x1) / 2 - f.x;
  else if (r.x0 < b.x0) dx = b.x0 - r.x0;
  else if (r.x1 > b.x1) dx = b.x1 - r.x1;
  if (r.z1 - r.z0 > b.z1 - b.z0) dz = (b.z0 + b.z1) / 2 - f.z;
  else if (r.z0 < b.z0) dz = b.z0 - r.z0;
  else if (r.z1 > b.z1) dz = b.z1 - r.z1;
  return { ...f, x: f.x + dx, z: f.z + dz };
}

const snap = (v: number, g: number) => Math.round(v / g) * g;

/**
 * 드래그 중 위치 계산.
 * 순서: 격자 → 벽 등 붙이기 → 다른 가구 모서리 정렬 → 범위 안으로
 */
export function snapMove(f: Footprint, ctx: LevelCtx, others: Footprint[], opts: { grid: boolean }): { f: Footprint; guides: Guide[] } {
  let g: Footprint = { ...f };
  if (opts.grid) g = { ...g, x: snap(g.x, GRID), z: snap(g.z, GRID) };
  g = clampInto(g, ctx.bounds);
  const guides: Guide[] = [];
  const r = aabb(g);
  const b = ctx.bounds;

  // 벽(+ 고정물 앞면)에 등 붙이기
  // 고정물 앞면은 옆으로 나란히 있을 때만 스냅 대상
  const nearZ = ctx.solids.filter((s) => s.id !== 'bathroom' && s.rect.z0 < r.z1 + WALL_SNAP && s.rect.z1 > r.z0 - WALL_SNAP);
  const nearX = ctx.solids.filter((s) => s.id !== 'bathroom' && s.rect.x0 < r.x1 + WALL_SNAP && s.rect.x1 > r.x0 - WALL_SNAP);
  const wallsX = [b.x0, b.x1, ...nearZ.flatMap((s) => [s.rect.x0, s.rect.x1])];
  const wallsZ = [b.z0, b.z1, ...nearX.flatMap((s) => [s.rect.z0, s.rect.z1])];
  let dx = bestDelta([r.x0, r.x1], wallsX, WALL_SNAP);
  let dz = bestDelta([r.z0, r.z1], wallsZ, WALL_SNAP);

  // 다른 가구 모서리 정렬 (벽 스냅이 없을 때)
  const ors = others.map(aabb);
  if (dx === null) {
    const tx = ors.flatMap((o) => [o.x0, o.x1, (o.x0 + o.x1) / 2]);
    dx = bestDelta([r.x0, r.x1, (r.x0 + r.x1) / 2], tx, ALIGN_SNAP);
    if (dx !== null) {
      const at = pickHit([r.x0, r.x1, (r.x0 + r.x1) / 2], tx, dx);
      const o = ors.find((o) => [o.x0, o.x1, (o.x0 + o.x1) / 2].some((v) => Math.abs(v - at) < 1e-6));
      if (o) guides.push({ axis: 'x', at, from: Math.min(o.z0, r.z0), to: Math.max(o.z1, r.z1) });
    }
  }
  if (dz === null) {
    const tz = ors.flatMap((o) => [o.z0, o.z1, (o.z0 + o.z1) / 2]);
    dz = bestDelta([r.z0, r.z1, (r.z0 + r.z1) / 2], tz, ALIGN_SNAP);
    if (dz !== null) {
      const at = pickHit([r.z0, r.z1, (r.z0 + r.z1) / 2], tz, dz);
      const o = ors.find((o) => [o.z0, o.z1, (o.z0 + o.z1) / 2].some((v) => Math.abs(v - at) < 1e-6));
      if (o) guides.push({ axis: 'z', at, from: Math.min(o.x0, r.x0), to: Math.max(o.x1, r.x1) });
    }
  }
  g = { ...g, x: g.x + (dx ?? 0), z: g.z + (dz ?? 0) };
  g = clampInto(g, ctx.bounds);
  return { f: g, guides };
}

function bestDelta(edges: number[], targets: number[], tol: number): number | null {
  let best: number | null = null;
  for (const e of edges)
    for (const t of targets) {
      const dlt = t - e;
      if (Math.abs(dlt) <= tol && (best === null || Math.abs(dlt) < Math.abs(best))) best = dlt;
    }
  return best;
}
function pickHit(edges: number[], targets: number[], dlt: number): number {
  for (const e of edges) for (const t of targets) if (Math.abs(t - e - dlt) < 1e-9) return t;
  return edges[0] + dlt;
}

/** 놓을 수 있는가: 범위 안 + 놓을 수 없는 곳(계단·수납장·허공)과 안 겹침 */
export function isPlaceable(f: Footprint, ctx: LevelCtx, avoid: Footprint[] = []): boolean {
  const r = aabb(f);
  const b = ctx.bounds;
  if (r.x0 < b.x0 - 0.005 || r.x1 > b.x1 + 0.005 || r.z0 < b.z0 - 0.005 || r.z1 > b.z1 + 0.005) return false;
  if (ctx.solids.some((s) => s.hard && rectOverlap(f, s.rect))) return false;
  return !avoid.some((o) => obbOverlap(f, o));
}

/** 가장 가까운 유효 위치 (5cm 격자 나선 탐색, 최대 4m) */
export function nearestPlaceable(f: Footprint, ctx: LevelCtx, avoid: Footprint[] = []): Footprint {
  const start = clampInto(f, ctx.bounds);
  if (isPlaceable(start, ctx, avoid)) return start;
  let best: Footprint | null = null;
  let bestD = Infinity;
  const step = GRID;
  for (let ring = 1; ring <= 80; ring++) {
    for (let i = -ring; i <= ring; i++) {
      for (const [ix, iz] of [[i, -ring], [i, ring], [-ring, i], [ring, i]] as const) {
        const cand = clampInto({ ...start, x: start.x + ix * step, z: start.z + iz * step }, ctx.bounds);
        if (!isPlaceable(cand, ctx, avoid)) continue;
        const dd = Math.hypot(cand.x - f.x, cand.z - f.z);
        if (dd < bestD) {
          bestD = dd;
          best = cand;
        }
      }
    }
    if (best && bestD < ring * step) break;
  }
  // 빈 자리가 없으면 고정물 규칙만 지킨다
  if (!best && avoid.length) return nearestPlaceable(f, ctx);
  return best ?? start;
}
