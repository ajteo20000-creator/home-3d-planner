// 도면 config에서 실제 배치 좌표(파생값)를 계산한다.
// 좌표: 원점 = 1층 바닥, 현관 벽(위)과 왼쪽 벽이 만나는 실내 모서리. +X 오른쪽, +Z 안쪽(창 방향), +Y 위.
import type { Floorplan } from '../data/floorplan';

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface StairStep extends Rect {
  top: number; // 디딤판 윗면 높이
}

export const rectW = (r: Rect) => r.x1 - r.x0;
export const rectD = (r: Rect) => r.z1 - r.z0;

export function intersect(a: Rect, b: Rect): Rect | null {
  const r = { x0: Math.max(a.x0, b.x0), x1: Math.min(a.x1, b.x1), z0: Math.max(a.z0, b.z0), z1: Math.min(a.z1, b.z1) };
  return r.x1 - r.x0 > 1e-6 && r.z1 - r.z0 > 1e-6 ? r : null;
}

export const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

export function deriveFloorplan(fp: Floorplan) {
  const W = fp.room.width;
  const D = fp.room.depth;
  const rc = fp.rightColumn;

  const bathroomDepth = D - fp.mainSpace.depth;
  const kitchenX0 = fp.bathroom.width + fp.corridorWidth;
  const stairX0 = fp.mainSpace.width;
  const loftFloorY = fp.heights.underLoftCeiling + fp.heights.loftSlab;
  const loftZ1 = fp.loft.frontStorageDepth + fp.loft.usable.depth;
  const leftStorageWidth = W - fp.loft.usable.width;

  const bathroom: Rect = { x0: 0, x1: fp.bathroom.width, z0: 0, z1: bathroomDepth };
  const corridor: Rect = { x0: fp.bathroom.width, x1: kitchenX0, z0: 0, z1: rc.kitchenEnd };
  const entranceTile: Rect = { x0: fp.bathroom.width, x1: kitchenX0, z0: 0, z1: fp.entranceTile.depth };
  const fridge: Rect = { x0: kitchenX0, x1: W, z0: 0, z1: rc.fridgeEnd };
  const kitchen: Rect = { x0: kitchenX0, x1: W, z0: rc.fridgeEnd, z1: rc.kitchenEnd };
  const stairs: Rect = { x0: stairX0, x1: W, z0: rc.kitchenEnd, z1: rc.stairsEnd };
  const storage: Rect = { x0: stairX0, x1: W, z0: rc.stairsEnd, z1: rc.storageEnd };
  const boiler: Rect = { x0: stairX0, x1: W, z0: rc.storageEnd, z1: D };
  const mainSpace: Rect = { x0: 0, x1: stairX0, z0: bathroomDepth, z1: D };

  const loftArea: Rect = { x0: 0, x1: W, z0: 0, z1: loftZ1 };
  const loftFrontStorage: Rect = { x0: 0, x1: W, z0: 0, z1: fp.loft.frontStorageDepth };
  const loftLeftStorage: Rect = { x0: 0, x1: leftStorageWidth, z0: fp.loft.frontStorageDepth, z1: loftZ1 };
  const loftUsable: Rect = { x0: leftStorageWidth, x1: W, z0: fp.loft.frontStorageDepth, z1: loftZ1 };

  // 계단 꼭대기가 복층 바닥 아래로 들어가면 복층 바닥에 계단 개구부를 자동으로 뚫는다
  const stairOpening = intersect(stairs, loftArea);

  // 계단 디딤판: 첫 단(바닥에서 한 단 위)부터 마지막 단(복층 바닥 높이)까지
  const n = Math.max(1, Math.round(rc.stairSteps));
  const rise = loftFloorY / n;
  const tread = rectD(stairs) / n;
  const steps: StairStep[] = [];
  for (let i = 1; i <= n; i++) {
    const z0 = rc.stairAscend === 'toFront' ? stairs.z1 - i * tread : stairs.z0 + (i - 1) * tread;
    steps.push({ x0: stairs.x0, x1: stairs.x1, z0, z1: z0 + tread, top: i * rise });
  }

  /** 1층 바닥 기준 위치별 천장고 (복층 아래 / 오픈 공간) */
  const groundCeilingAt = (x: number, z: number): number => {
    const underLoft = inRect(loftArea, x, z) && !(stairOpening && inRect(stairOpening, x, z));
    return underLoft ? fp.heights.underLoftCeiling : fp.heights.openCeiling;
  };

  // 숫자끼리 안 맞는 곳을 알려 주는 경고(도면 설정 패널에 표시)
  const issues: string[] = [];
  if (kitchenX0 >= W) issues.push('화장실 폭 + 복도 폭이 실내 전체 폭보다 큽니다.');
  if (stairX0 >= W) issues.push('메인 공간 폭이 실내 전체 폭보다 큽니다.');
  if (bathroomDepth <= 0) issues.push('메인 공간 길이가 실내 전체 길이보다 깁니다.');
  if (leftStorageWidth < 0) issues.push('복층 사용 공간 폭이 실내 전체 폭보다 큽니다.');
  if (loftZ1 > D) issues.push('복층 깊이가 실내 전체 길이보다 깁니다.');
  if (!(rc.fridgeEnd < rc.kitchenEnd && rc.kitchenEnd < rc.stairsEnd && rc.stairsEnd < rc.storageEnd && rc.storageEnd < D))
    issues.push('오른쪽 열 순서(냉장고 < 주방 < 계단 < 수납 < 안쪽 벽)가 맞지 않습니다.');
  if (fp.heights.openCeiling < loftFloorY) issues.push('오픈 공간 천장고가 복층 바닥보다 낮습니다.');

  return {
    W,
    D,
    bathroomDepth,
    kitchenX0,
    stairX0,
    loftFloorY,
    loftZ1,
    leftStorageWidth,
    loftCeilingY: loftFloorY + fp.heights.loftHeadroom,
    bathroom,
    corridor,
    entranceTile,
    fridge,
    kitchen,
    stairs,
    storage,
    boiler,
    mainSpace,
    loftArea,
    loftFrontStorage,
    loftLeftStorage,
    loftUsable,
    stairOpening,
    steps,
    rise,
    tread,
    groundCeilingAt,
    issues,
  };
}

export type DerivedFloorplan = ReturnType<typeof deriveFloorplan>;
