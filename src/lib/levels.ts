// 층별 배치 규칙: 바닥 범위, 바닥 높이, 천장고, 고정물(관통 경고 / 놓을 수 없는 곳)
import type { Floorplan } from '../data/floorplan';
import type { LevelId } from '../data/design';
import { inRect, type DerivedFloorplan, type Rect } from './floorplanGeometry';

export interface Solid {
  id: string;
  name: string;
  rect: Rect;
  /** true = 놓을 수 없는 곳(계단·수납장 내부·허공) → 가장 가까운 유효 위치로 스냅 */
  hard: boolean;
  /** 선택 가능한 고정물이면 높이 정보 */
  y0?: number;
  y1?: number;
  selectable?: boolean;
}

export interface LevelCtx {
  level: LevelId;
  bounds: Rect; // 이 층 바닥이 있는 범위(벽 안쪽)
  floorY: number;
  /** 위치별 천장 높이(절대 y) */
  ceilingAt: (x: number, z: number) => number;
  solids: Solid[];
}

export function fixturesFor(fp: Floorplan, d: DerivedFloorplan): Solid[] {
  const ti = fp.wallThickness.interior;
  const bd = fp.openings.bathDoor;
  const H = fp.heights.openCeiling;
  const bx = d.bathroom.x1;
  return [
    { id: 'fridge', name: '냉장고', rect: d.fridge, hard: false, y0: 0, y1: fp.rightColumn.fridgeHeight, selectable: true },
    { id: 'kitchen', name: '주방', rect: d.kitchen, hard: false, y0: 0, y1: fp.heights.underLoftCeiling - 0.05, selectable: true },
    { id: 'stairs', name: '계단', rect: d.stairs, hard: true, y0: 0, y1: d.loftFloorY, selectable: true },
    { id: 'storage', name: '수납장', rect: d.storage, hard: true, y0: 0, y1: H, selectable: true },
    { id: 'boiler', name: '보일러장', rect: d.boiler, hard: true, y0: 0, y1: H, selectable: true },
    { id: 'bathroom', name: '화장실', rect: d.bathroom, hard: false, y0: 0, y1: fp.heights.underLoftCeiling, selectable: true },
    // 화장실 벽(문 구멍 제외)
    { id: 'bathWallR1', name: '화장실 벽', rect: { x0: bx - ti, x1: bx, z0: 0, z1: bd.from }, hard: false },
    { id: 'bathWallR2', name: '화장실 벽', rect: { x0: bx - ti, x1: bx, z0: bd.from + bd.width, z1: d.bathroomDepth }, hard: false },
    { id: 'bathWallB', name: '화장실 벽', rect: { x0: 0, x1: bx, z0: d.bathroomDepth - ti, z1: d.bathroomDepth }, hard: false },
  ];
}

export function loftFixtures(fp: Floorplan, d: DerivedFloorplan): Solid[] {
  const y0 = d.loftFloorY;
  const y1 = y0 + fp.loft.storageHeight;
  const out: Solid[] = [
    { id: 'loftFront', name: '복층 앞쪽 수납', rect: d.loftFrontStorage, hard: true, y0, y1, selectable: true },
    { id: 'loftLeft', name: '복층 왼쪽 수납', rect: d.loftLeftStorage, hard: true, y0, y1, selectable: true },
  ];
  if (d.stairOpening) out.push({ id: 'stairOpening', name: '계단 개구부', rect: d.stairOpening, hard: true });
  return out.filter((s) => s.rect.x1 - s.rect.x0 > 0.005 && s.rect.z1 - s.rect.z0 > 0.005);
}

export function levelCtx(fp: Floorplan, d: DerivedFloorplan, level: LevelId): LevelCtx {
  if (level === 'loft') {
    return {
      level,
      bounds: d.loftArea,
      floorY: d.loftFloorY,
      ceilingAt: () => d.loftCeilingY,
      solids: loftFixtures(fp, d),
    };
  }
  return {
    level,
    bounds: { x0: 0, x1: d.W, z0: 0, z1: d.D },
    floorY: 0,
    ceilingAt: (x, z) => d.groundCeilingAt(x, z),
    solids: fixturesFor(fp, d),
  };
}

export const LEVEL_NAME: Record<LevelId, string> = { ground: '1층', loft: '복층' };

export { inRect };
