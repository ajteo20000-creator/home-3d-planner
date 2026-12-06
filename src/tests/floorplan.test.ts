import { describe, expect, it } from 'vitest';
import { defaultFloorplan, getPath, setPath } from '../data/floorplan';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { mToCm } from '../lib/units';
import { wallPieces } from '../lib/walls';

const d = deriveFloorplan(defaultFloorplan);

describe('도면 파생값이 도면 숫자와 일치', () => {
  it('화장실 깊이 = 5.70 − 3.36 = 2.34', () => {
    expect(mToCm(d.bathroomDepth)).toBe(234);
  });
  it('메인 공간 2.62 × 3.36', () => {
    expect(mToCm(d.mainSpace.x1 - d.mainSpace.x0)).toBe(262);
    expect(mToCm(d.mainSpace.z1 - d.mainSpace.z0)).toBe(336);
  });
  it('현관·복도 폭 1.38, 주방 시작 x = 2.98', () => {
    expect(mToCm(d.corridor.x1 - d.corridor.x0)).toBe(138);
    expect(mToCm(d.kitchenX0)).toBe(298);
  });
  it('복층 사용 공간 2.80 × 2.28, 복층 끝 z = 2.90, 왼쪽 수납 0.78', () => {
    expect(mToCm(d.loftUsable.x1 - d.loftUsable.x0)).toBe(280);
    expect(mToCm(d.loftUsable.z1 - d.loftUsable.z0)).toBe(228);
    expect(mToCm(d.loftZ1)).toBe(290);
    expect(mToCm(d.leftStorageWidth)).toBe(78);
  });
  it('복층 바닥 높이 2.50, 복층 천장 3.60', () => {
    expect(mToCm(d.loftFloorY)).toBe(250);
    expect(mToCm(d.loftCeilingY)).toBe(360);
  });
  it('기본값에는 숫자 충돌 경고가 없다', () => {
    expect(d.issues).toEqual([]);
  });
});

describe('계단', () => {
  it('11단, 마지막 단 높이 = 복층 바닥 높이, 현관 쪽으로 올라감', () => {
    expect(d.steps).toHaveLength(11);
    const last = d.steps[d.steps.length - 1];
    expect(last.top).toBeCloseTo(2.5);
    expect(last.z0).toBeCloseTo(2.5);
    expect(d.steps[0].z1).toBeCloseTo(4.3);
    expect(d.rise).toBeCloseTo(0.227, 3);
  });
  it('계단이 복층 아래로 들어가는 부분에 개구부가 생긴다', () => {
    expect(d.stairOpening).not.toBeNull();
    expect(mToCm(d.stairOpening!.z0)).toBe(250);
    expect(mToCm(d.stairOpening!.z1)).toBe(290);
    expect(mToCm(d.stairOpening!.x0)).toBe(262);
  });
});

describe('위치별 천장고', () => {
  it('복층 아래 2.30 / 오픈 공간 3.60 / 계단 개구부 3.60', () => {
    expect(d.groundCeilingAt(1, 1)).toBeCloseTo(2.3);
    expect(d.groundCeilingAt(1, 4.5)).toBeCloseTo(3.6);
    expect(d.groundCeilingAt(3.0, 2.7)).toBeCloseTo(3.6);
  });
});

describe('도면 설정 변경', () => {
  it('setPath는 불변으로 값을 바꾸고 파생값이 다시 계산된다', () => {
    const fp2 = setPath(defaultFloorplan, 'room.width', 3.7);
    expect(defaultFloorplan.room.width).toBe(3.58);
    expect(getPath(fp2, 'room.width')).toBe(3.7);
    expect(mToCm(deriveFloorplan(fp2).leftStorageWidth)).toBe(90);
  });
  it('순서가 틀린 값은 경고로 알려 준다', () => {
    const bad = setPath(defaultFloorplan, 'rightColumn.kitchenEnd', 5.5);
    expect(deriveFloorplan(bad).issues.length).toBeGreaterThan(0);
  });
});

describe('벽 구멍 나누기', () => {
  it('구멍이 없으면 벽 한 장', () => {
    expect(wallPieces(3, 2.5, [])).toEqual([{ u0: 0, u1: 3, y0: 0, y1: 2.5 }]);
  });
  it('문 구멍: 왼쪽·오른쪽·문 위 3장', () => {
    const p = wallPieces(4, 2.5, [{ from: 1, to: 2, bottom: 0, top: 2.1 }]);
    expect(p).toHaveLength(3);
    expect(p).toContainEqual({ u0: 1, u1: 2, y0: 2.1, y1: 2.5 });
  });
  it('창 구멍: 좌·우·아래·위 4장', () => {
    expect(wallPieces(4, 3, [{ from: 1, to: 3, bottom: 0.4, top: 2.8 }])).toHaveLength(4);
  });
});

import { migrate } from '../store/persistence';
describe('저장 스키마 마이그레이션', () => {
  it('v1 데이터: 빠진 필드는 기본값으로, 가구 배치는 빈 목록으로', () => {
    const partial = { schemaVersion: 1, floorplan: { room: { width: 3.7 } }, confirmed: { 'room.width': true } };
    const m = migrate(partial)!;
    expect(m.schemaVersion).toBe(3);
    expect(m.floorplan.room.width).toBe(3.7);
    expect(m.floorplan.room.depth).toBe(5.7);
    expect(m.confirmed['room.width']).toBe(true);
    expect(m.design.items).toEqual([]);
  });
  it('v2 데이터는 가구 배치를 유지', () => {
    const items = [{ id: 'a', catalogId: 'sofa-2', name: '소파', level: 'ground', x: 1, z: 4, rotationDeg: 0, size: { w: 1.5, d: 0.85, h: 0.8 }, colors: {}, owned: true }];
    const m = migrate({ schemaVersion: 2, floorplan: {}, confirmed: {}, design: { id: 'd', name: 'A', items, createdAt: '', updatedAt: '' } })!;
    expect(m.design.items).toHaveLength(1);
    // v2 → v3: 꾸미기 기본값이 채워진다
    expect(m.design.finishes.floor.ground).toBe('naturalOak');
    expect(m.design.lighting.timeOfDay).toBe(13);
  });
  it('알 수 없는 데이터는 null', () => {
    expect(migrate({ foo: 1 })).toBeNull();
    expect(migrate(null)).toBeNull();
  });
});
