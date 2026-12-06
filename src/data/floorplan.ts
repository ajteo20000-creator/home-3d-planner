// 우리집 도면 데이터 — 모든 값은 m.
// ASSUMED = 실측 전 가정값 → 앱의 "도면 설정"에서 수정 가능 (FLOORPLAN_FIELDS의 assumed: true)
// 도면 사진(docs/floorplan.jpg)에 숫자로 적힌 값만 '도면'으로 본다.
// 파생값(화장실 깊이, 복층 끝 위치 등)은 여기 적지 않고 lib/floorplanGeometry.ts에서 계산한다.

export interface Floorplan {
  version: number;
  name: string;
  room: { width: number; depth: number };
  heights: {
    underLoftCeiling: number; // 1층 바닥 → 복층 슬래브 밑면
    loftSlab: number; // 복층 슬래브 두께
    loftHeadroom: number; // 복층 바닥 → 천장
    openCeiling: number; // 오픈 공간 바닥 → 천장(평천장)
  };
  wallThickness: { exterior: number; interior: number };
  bathroom: { width: number };
  corridorWidth: number; // 화장실 벽 ~ 주방 앞면
  mainSpace: { width: number; depth: number }; // 왼쪽 벽 ~ 계단열, 화장실 아래 ~ 안쪽 벽
  entranceTile: { depth: number; step: number };
  rightColumn: {
    fridgeEnd: number; // 냉장고 끝 z
    kitchenEnd: number; // 주방 끝 z = 계단 시작
    stairsEnd: number; // 계단 끝 z = 수납 시작
    storageEnd: number; // 수납 끝 z = 보일러 시작 (보일러는 안쪽 벽까지)
    fridgeHeight: number;
    counterHeight: number;
    stairSteps: number;
    stairAscend: 'toFront' | 'toBack';
  };
  loft: {
    frontStorageDepth: number;
    usable: { width: number; depth: number };
    storageHeight: number;
    railingHeight: number;
  };
  openings: {
    entranceDoor: { center: number; width: number; height: number };
    bathDoor: { from: number; width: number; height: number };
    mainWindow: { center: number; width: number; height: number; sill: number };
  };
}

export const defaultFloorplan: Floorplan = {
  version: 1,
  name: '우리집 (복층 원룸)',
  room: { width: 3.58 /* ASSUMED: 1.60 + 1.38 + 0.60 */, depth: 5.7 /* 도면 */ },
  heights: {
    underLoftCeiling: 2.3, // ASSUMED
    loftSlab: 0.2, // ASSUMED
    loftHeadroom: 1.1, // 도면 ("높이 1.1")
    openCeiling: 3.6, // ASSUMED (평천장 = 2.30 + 0.20 + 1.10)
  },
  wallThickness: { exterior: 0.2, interior: 0.12 },
  bathroom: { width: 1.6 /* 도면 */ },
  corridorWidth: 1.38, // 도면
  mainSpace: { width: 2.62, depth: 3.36 }, // 도면
  entranceTile: { depth: 1.0, step: 0 }, // ASSUMED
  rightColumn: {
    fridgeEnd: 0.7, // ASSUMED (도면 '?')
    kitchenEnd: 2.5, // ASSUMED (도면 비례)
    stairsEnd: 4.3, // ASSUMED (도면 비례)
    storageEnd: 5.0, // ASSUMED (도면 비례)
    fridgeHeight: 1.8, // ASSUMED
    counterHeight: 0.85, // ASSUMED
    stairSteps: 11, // ASSUMED
    stairAscend: 'toFront', // ASSUMED: 안쪽에서 현관 쪽으로 올라감
  },
  loft: {
    frontStorageDepth: 0.62, // ASSUMED (도면 비례)
    usable: { width: 2.8, depth: 2.28 }, // 도면
    storageHeight: 1.1, // ASSUMED (천장까지)
    railingHeight: 0.9, // ASSUMED
  },
  openings: {
    entranceDoor: { center: 2.29, width: 0.9, height: 2.1 }, // ASSUMED
    bathDoor: { from: 1.5, width: 0.7, height: 2.0 }, // ASSUMED (문 호 표시 기준 추정)
    mainWindow: { center: 1.31, width: 2.2, height: 2.4, sill: 0.4 }, // ASSUMED (도면에 없음)
  },
};

/** 도면 설정 패널에 노출할 입력칸 정의 */
export interface FloorplanField {
  path: string; // 'room.width' 같은 점 경로
  label: string;
  group: '공간' | '높이' | '1층 오른쪽 열' | '복층' | '문·창';
  assumed: boolean; // true면 "추정값" 배지
  min: number; // m
  max: number; // m
  unit?: 'cm' | '단';
  hint?: string;
}

export const FLOORPLAN_FIELDS: FloorplanField[] = [
  { path: 'room.width', label: '실내 전체 폭', group: '공간', assumed: true, min: 2, max: 8, hint: 'TODO(확인) Q2: 실측 필요' },
  { path: 'room.depth', label: '실내 전체 길이', group: '공간', assumed: false, min: 3, max: 12 },
  { path: 'bathroom.width', label: '화장실 폭', group: '공간', assumed: false, min: 0.8, max: 4 },
  { path: 'corridorWidth', label: '현관·복도 폭', group: '공간', assumed: false, min: 0.6, max: 4 },
  { path: 'mainSpace.width', label: '메인 공간 폭 (왼쪽 벽~계단열)', group: '공간', assumed: false, min: 1, max: 8 },
  { path: 'mainSpace.depth', label: '메인 공간 길이 (화장실 아래~안쪽 벽)', group: '공간', assumed: false, min: 1, max: 12 },
  { path: 'entranceTile.depth', label: '현관 타일 깊이', group: '공간', assumed: true, min: 0.3, max: 3 },

  { path: 'heights.underLoftCeiling', label: '복층 아래 천장고', group: '높이', assumed: true, min: 1.8, max: 3.5, hint: 'TODO(확인) Q3' },
  { path: 'heights.loftSlab', label: '복층 바닥 두께', group: '높이', assumed: true, min: 0.05, max: 0.5 },
  { path: 'heights.loftHeadroom', label: '복층 천장고', group: '높이', assumed: false, min: 0.6, max: 2.5 },
  { path: 'heights.openCeiling', label: '오픈 공간 천장고', group: '높이', assumed: true, min: 2.2, max: 6, hint: 'TODO(확인) Q3' },

  { path: 'rightColumn.fridgeEnd', label: '냉장고 끝 위치 (현관 벽부터)', group: '1층 오른쪽 열', assumed: true, min: 0.3, max: 3, hint: 'TODO(확인) Q5' },
  { path: 'rightColumn.kitchenEnd', label: '주방 끝 = 계단 시작', group: '1층 오른쪽 열', assumed: true, min: 0.5, max: 6 },
  { path: 'rightColumn.stairsEnd', label: '계단 끝 = 수납 시작', group: '1층 오른쪽 열', assumed: true, min: 1, max: 10 },
  { path: 'rightColumn.storageEnd', label: '수납 끝 = 보일러 시작', group: '1층 오른쪽 열', assumed: true, min: 1, max: 12 },
  { path: 'rightColumn.fridgeHeight', label: '냉장고 높이', group: '1층 오른쪽 열', assumed: true, min: 0.8, max: 2.3 },
  { path: 'rightColumn.counterHeight', label: '주방 상판 높이', group: '1층 오른쪽 열', assumed: true, min: 0.7, max: 1.0 },
  { path: 'rightColumn.stairSteps', label: '계단 단수', group: '1층 오른쪽 열', assumed: true, min: 4, max: 20, unit: '단' },

  { path: 'loft.frontStorageDepth', label: '복층 앞쪽 수납 깊이', group: '복층', assumed: true, min: 0, max: 1.5, hint: 'TODO(확인) Q6' },
  { path: 'loft.usable.width', label: '복층 사용 공간 폭', group: '복층', assumed: false, min: 1, max: 8 },
  { path: 'loft.usable.depth', label: '복층 사용 공간 깊이', group: '복층', assumed: false, min: 1, max: 8 },
  { path: 'loft.storageHeight', label: '복층 수납 높이', group: '복층', assumed: true, min: 0.3, max: 2.5 },
  { path: 'loft.railingHeight', label: '난간 높이', group: '복층', assumed: true, min: 0.3, max: 1.5 },

  { path: 'openings.entranceDoor.center', label: '현관문 중심 (왼쪽 벽부터)', group: '문·창', assumed: true, min: 0.3, max: 8 },
  { path: 'openings.entranceDoor.width', label: '현관문 폭', group: '문·창', assumed: true, min: 0.6, max: 1.5 },
  { path: 'openings.bathDoor.from', label: '화장실 문 시작 (현관 벽부터)', group: '문·창', assumed: true, min: 0, max: 4 },
  { path: 'openings.bathDoor.width', label: '화장실 문 폭', group: '문·창', assumed: true, min: 0.5, max: 1.2 },
  { path: 'openings.mainWindow.center', label: '창문 중심 (왼쪽 벽부터)', group: '문·창', assumed: true, min: 0.3, max: 8, hint: 'TODO(확인) Q4' },
  { path: 'openings.mainWindow.width', label: '창문 폭', group: '문·창', assumed: true, min: 0.3, max: 6 },
  { path: 'openings.mainWindow.height', label: '창문 높이', group: '문·창', assumed: true, min: 0.3, max: 3.5 },
  { path: 'openings.mainWindow.sill', label: '창문 아래 높이 (바닥부터)', group: '문·창', assumed: true, min: 0, max: 2 },
];

/** 점 경로로 값 읽기 */
export function getPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], obj);
}

/** 점 경로로 값 바꾼 새 객체 반환(불변) */
export function setPath<T>(obj: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split('.');
  const src = obj as Record<string, unknown>;
  return {
    ...src,
    [head]: rest.length === 0 ? value : setPath(src[head], rest.join('.'), value),
  } as T;
}
