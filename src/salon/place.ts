// 붙이는 방식별 위치 규칙 + 겹침 검사
import { aabb, obbOverlap, type Footprint } from '../lib/geometry';
import { isSoft, mountOf, type Item, type Shop, type Wall } from './data';

export const T = 0.15; // 벽 두께
export const GRID = 0.05;
export const glassTop = (s: Shop) => Math.min(s.h - 0.25, 2.4); // 유리 위쪽 = 간판 띠 시작
export const FASCIA_EXTRA = 0.6;
/** 앞 통유리 창틀(세로 프레임) x 위치: 문 양옆 + 큰 유리면은 1.5m 안쪽으로 나눔 */
export function mullionXs(s: Shop): number[] {
  const d0 = s.doorX - s.doorW / 2, d1 = s.doorX + s.doorW / 2;
  const xs = [0, d0, d1, s.w];
  const out: number[] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1];
    const n = Math.max(1, Math.round((b - a) / 1.5));
    for (let k = 0; k <= n; k++) out.push(a + ((b - a) * k) / n);
  }
  return [...new Set(out.map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);
}
/** 통창 한 칸씩(문 제외): 창틀 안쪽 x0~x1 */
export function glassPanes(s: Shop): { x0: number; x1: number }[] {
  const xs = mullionXs(s);
  const d0 = s.doorX - s.doorW / 2, d1 = s.doorX + s.doorW / 2;
  const out: { x0: number; x1: number }[] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1];
    if (a >= d0 - 0.001 && b <= d1 + 0.001) continue;
    out.push({ x0: a + 0.025, x1: b - 0.025 });
  }
  return out;
} // 간판 띠가 천장보다 위로 더 올라간 높이

export const fp = (it: Pick<Item, 'x' | 'z' | 'size' | 'rot'>): Footprint => ({ x: it.x, z: it.z, w: it.size.w, d: it.size.d, rot: it.rot });

const clamp = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)));
const snap = (v: number) => Math.round(v / GRID) * GRID;

/** 가장 가까운 벽에 등을 붙인다(정면 +z가 방 안쪽) */
export function snapToWall(x: number, z: number, size: { w: number; d: number }, s: Shop): { x: number; z: number; rot: number; wall: Wall } {
  const hw = size.w / 2, hd = size.d / 2;
  const cands = [
    { wall: 'front' as Wall, x: clamp(x, hw, s.w - hw), z: hd, rot: 0, dist: Math.abs(z) },
    { wall: 'back' as Wall, x: clamp(x, hw, s.w - hw), z: s.d - hd, rot: 180, dist: Math.abs(s.d - z) },
    { wall: 'left' as Wall, x: hd, z: clamp(z, hw, s.d - hw), rot: 90, dist: Math.abs(x) },
    { wall: 'right' as Wall, x: s.w - hd, z: clamp(z, hw, s.d - hw), rot: 270, dist: Math.abs(s.w - x) },
  ].sort((a, b) => a.dist - b.dist);
  const { wall, x: bx, z: bz, rot } = cands[0];
  return { wall, x: bx, z: bz, rot };
}

export const wallOf = (rot: number): Wall => (({ 0: 'front', 90: 'left', 180: 'back', 270: 'right' }) as Record<number, Wall>)[((Math.round(rot) % 360) + 360) % 360] ?? 'front';

/** 원하는 위치(x, z)를 규칙에 맞게 고친다 */
export function place(it: Item, x: number, z: number, s: Shop, grid = true): Item {
  const m = mountOf(it.kind);
  if (m === 'wall') {
    const w = snapToWall(x, z, it.size, s);
    const hw = it.size.w / 2;
    // 벽을 따라가는 방향만 격자 스냅
    if (!grid) return { ...it, x: w.x, z: w.z, rot: w.rot };
    if (w.wall === 'left' || w.wall === 'right') return { ...it, x: w.x, z: clamp(snap(w.z), hw, s.d - hw), rot: w.rot };
    return { ...it, x: clamp(snap(w.x), hw, s.w - hw), z: w.z, rot: w.rot };
  }
  if (m === 'facade') {
    // 외관: 앞벽 바깥. 전면 간판은 거리 쪽(-z)을 보고, 돌출 간판은 벽에서 튀어나온다
    const rot = it.kind === 'sign' ? 180 : 0;
    const depth = it.size.d;
    const nx = clamp(grid ? snap(x) : x, -0.3 + it.size.w / 2, s.w + 0.3 - it.size.w / 2);
    return { ...it, x: nx, z: -T - depth / 2 - 0.01, rot, y: it.y ?? glassTop(s) + 0.08 };
  }
  // 바닥·천장: 실내 안으로
  const f = { ...fp(it), x: grid ? snap(x) : x, z: grid ? snap(z) : z };
  const r = aabb(f);
  const dx = r.x0 < 0 ? -r.x0 : r.x1 > s.w ? s.w - r.x1 : 0;
  const dz = r.z0 < 0 ? -r.z0 : r.z1 > s.d ? s.d - r.z1 : 0;
  return { ...it, x: f.x + dx, z: f.z + dz };
}

/** 지정한 벽에 붙인다: along = 벽을 따라간 위치(앞·안쪽 벽은 x, 옆벽은 z), y = 바닥부터 높이 */
export function placeOnWall(it: Item, wall: Wall, along: number, y: number, s: Shop, grid = true): Item {
  const hw = it.size.w / 2, hd = it.size.d / 2;
  const a0 = grid ? snap(along) : along;
  const ny = Math.round(clamp(y, 0, s.h - it.size.h) * 100) / 100;
  if (wall === 'left' || wall === 'right') return { ...it, x: wall === 'left' ? hd : s.w - hd, z: clamp(a0, hw, s.d - hw), rot: wall === 'left' ? 90 : 270, y: ny };
  return { ...it, x: clamp(a0, hw, s.w - hw), z: wall === 'front' ? hd : s.d - hd, rot: wall === 'front' ? 0 : 180, y: ny };
}

/** 외관 높이 범위(간판 띠·기둥) */
export const facadeY = (it: Item, s: Shop, y: number) => Math.round(clamp(y, 0.3, s.h + FASCIA_EXTRA - it.size.h + 0.2) * 100) / 100;

/** 이 매장 바닥에서 물건 밑면까지 높이 */
export function baseY(it: Item, s: Shop): number {
  const m = mountOf(it.kind);
  if (m === 'ceiling') return s.h - it.size.h;
  if (m === 'wall' || m === 'facade') return it.y ?? 1.2;
  return 0;
}

export interface Issue {
  id: string;
  message: string;
}

/** 바닥 가구끼리 겹침, 천장 초과 */
export function checks(items: Item[], s: Shop): Map<string, Issue[]> {
  const out = new Map<string, Issue[]>();
  const add = (id: string, msg: string) => out.set(id, [...(out.get(id) ?? []), { id, message: msg }]);
  const floor = items.filter((i) => mountOf(i.kind) === 'floor' && !isSoft(i.kind));
  for (let a = 0; a < floor.length; a++)
    for (let b = a + 1; b < floor.length; b++)
      if (obbOverlap(fp(floor[a]), fp(floor[b]), 0.01)) {
        add(floor[a].id, `${floor[b].name}과(와) 겹쳐요`);
        add(floor[b].id, `${floor[a].name}과(와) 겹쳐요`);
      }
  for (const it of items) {
    const top = baseY(it, s) + it.size.h;
    if (mountOf(it.kind) !== 'facade' && top > s.h + 0.005) add(it.id, `천장보다 ${Math.round((top - s.h) * 100)}cm 높아요`);
  }
  return out;
}
