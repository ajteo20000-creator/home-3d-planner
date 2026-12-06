import { describe, expect, it } from 'vitest';
import type { PlacedItem } from '../data/design';
import { defaultFloorplan } from '../data/floorplan';
import { runChecks } from '../lib/checks';
import { distancesFor } from '../lib/distances';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { aabb, obbOverlap } from '../lib/geometry';
import { levelCtx } from '../lib/levels';
import { isPlaceable, nearestPlaceable, snapMove } from '../lib/placement';
import { mToCm } from '../lib/units';

const fp = defaultFloorplan;
const d = deriveFloorplan(fp);
const ground = levelCtx(fp, d, 'ground');
const loft = levelCtx(fp, d, 'loft');

const item = (p: Partial<PlacedItem>): PlacedItem => ({
  id: p.id ?? 'a',
  catalogId: 'x',
  name: p.name ?? '가구',
  level: 'ground',
  x: 1,
  z: 4,
  rotationDeg: 0,
  size: { w: 1, d: 0.5, h: 0.5 },
  colors: {},
  owned: false,
  ...p,
});

describe('OBB 충돌', () => {
  it('떨어진 사각형은 안 겹침, 닿기만 해도 안 겹침', () => {
    expect(obbOverlap({ x: 0, z: 0, w: 1, d: 1, rot: 0 }, { x: 2, z: 0, w: 1, d: 1, rot: 0 })).toBe(false);
    expect(obbOverlap({ x: 0, z: 0, w: 1, d: 1, rot: 0 }, { x: 1, z: 0, w: 1, d: 1, rot: 0 })).toBe(false);
  });
  it('AABB로는 겹쳐 보이지만 45° 회전하면 안 겹치는 경우', () => {
    // 정사각형 1×1을 45° 돌리면 대각선 반지름 0.707
    expect(obbOverlap({ x: 0, z: 0, w: 1, d: 1, rot: 45 }, { x: 1.15, z: 1.15, w: 1, d: 1, rot: 0 })).toBe(false);
    expect(obbOverlap({ x: 0, z: 0, w: 1, d: 1, rot: 45 }, { x: 1.15, z: 0, w: 1, d: 1, rot: 0 })).toBe(true);
  });
  it('90° 회전하면 가로세로가 바뀐다', () => {
    const r = aabb({ x: 0, z: 0, w: 2, d: 1, rot: 90 });
    expect(r.x1 - r.x0).toBeCloseTo(1);
    expect(r.z1 - r.z0).toBeCloseTo(2);
  });
});

describe('검사', () => {
  it('겹친 두 가구는 서로 빨강 경고', () => {
    const issues = runChecks([item({ id: 'a' }), item({ id: 'b', x: 1.5 })], fp);
    expect(issues.filter((i) => i.kind === 'overlap')).toHaveLength(2);
  });
  it('높이 범위가 안 겹치면(예: 다른 층) 겹침 아님', () => {
    const issues = runChecks([item({ id: 'a' }), item({ id: 'b', level: 'loft', x: 1.5, z: 1.5 })], fp);
    expect(issues.filter((i) => i.kind === 'overlap')).toHaveLength(0);
  });
  it('천장 초과: 복층 아래(2.30)에 240cm 옷장', () => {
    const issues = runChecks([item({ x: 2.2, z: 1.5, size: { w: 0.5, d: 0.5, h: 2.4 } })], fp);
    expect(issues.find((i) => i.kind === 'ceiling')?.message).toContain('10cm');
  });
  it('오픈 공간(3.60)에서는 240cm도 괜찮다', () => {
    const issues = runChecks([item({ x: 1.0, z: 4.5, size: { w: 0.5, d: 0.5, h: 2.4 } })], fp);
    expect(issues.filter((i) => i.kind === 'ceiling')).toHaveLength(0);
  });
  it('복층(천장고 1.10)에 높이 120 가구는 10cm 초과', () => {
    const issues = runChecks([item({ level: 'loft', x: 2, z: 1.5, size: { w: 0.5, d: 0.5, h: 1.2 } })], fp);
    expect(issues.find((i) => i.kind === 'ceiling')?.message).toContain('10cm');
  });
  it('주방과 겹치면 고정물 관통 경고', () => {
    const issues = runChecks([item({ x: 2.9, z: 1.5, size: { w: 0.5, d: 0.5, h: 0.5 } })], fp);
    expect(issues.some((i) => i.kind === 'fixture' && i.message.includes('주방'))).toBe(true);
  });
});

describe('스냅·놓을 수 없는 곳', () => {
  it('5cm 격자', () => {
    const { f } = snapMove({ x: 1.123, z: 4.467, w: 0.4, d: 0.4, rot: 0 }, ground, [], { grid: true });
    expect(mToCm(f.x) % 5).toBe(0);
    expect(mToCm(f.z) % 5).toBe(0);
  });
  it('벽에서 8cm 안이면 등을 붙인다', () => {
    const { f } = snapMove({ x: 0.26, z: 4, w: 0.4, d: 0.4, rot: 0 }, ground, [], { grid: false });
    expect(aabb(f).x0).toBeCloseTo(0);
  });
  it('다른 가구 모서리와 3cm 안이면 정렬 + 가이드선', () => {
    const other = { x: 1, z: 3, w: 1, d: 0.5, rot: 0 }; // x0 = 0.5
    const { f, guides } = snapMove({ x: 1.02, z: 4.5, w: 1, d: 0.5, rot: 0 }, ground, [other], { grid: false });
    expect(aabb(f).x0).toBeCloseTo(0.5);
    expect(guides.length).toBeGreaterThan(0);
  });
  it('방 밖으로는 못 나간다', () => {
    const { f } = snapMove({ x: -1, z: 9, w: 0.5, d: 0.5, rot: 0 }, ground, [], { grid: false });
    expect(aabb(f).x0).toBeGreaterThanOrEqual(-1e-9);
    expect(aabb(f).z1).toBeLessThanOrEqual(d.D + 1e-9);
  });
  it('계단 위에는 못 놓고 가장 가까운 유효 위치로', () => {
    const f = { x: 3.1, z: 3.4, w: 0.4, d: 0.4, rot: 0 };
    expect(isPlaceable(f, ground)).toBe(false);
    const g = nearestPlaceable(f, ground);
    expect(isPlaceable(g, ground)).toBe(true);
    expect(aabb(g).x1).toBeLessThanOrEqual(d.stairX0 + 1e-6);
  });
  it('복층: 수납장 안이나 허공에는 못 놓는다', () => {
    expect(isPlaceable({ x: 0.3, z: 1.5, w: 0.4, d: 0.4, rot: 0 }, loft)).toBe(false); // 왼쪽 수납
    expect(isPlaceable({ x: 1.5, z: 3.2, w: 0.4, d: 0.4, rot: 0 }, loft)).toBe(false); // 허공
    expect(isPlaceable({ x: 1.5, z: 1.5, w: 0.4, d: 0.4, rot: 0 }, loft)).toBe(true);
  });
});

describe('거리 라벨', () => {
  it('왼쪽 벽까지 거리', () => {
    const lines = distancesFor({ x: 0.7, z: 4.5, w: 0.4, d: 0.4, rot: 0 }, ground, []);
    expect(mToCm(lines.find((l) => l.dir === '-x')!.dist)).toBe(50);
  });
  it('오른쪽은 계단열·수납 앞면까지', () => {
    const lines = distancesFor({ x: 2.0, z: 4.5, w: 0.4, d: 0.4, rot: 0 }, ground, []);
    expect(mToCm(lines.find((l) => l.dir === '+x')!.dist)).toBe(42); // 262 − 220
  });
});
