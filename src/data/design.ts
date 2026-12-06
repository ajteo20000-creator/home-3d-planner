// 디자인(가구 배치·꾸미기) 데이터 모델 — SPEC 11장
import type { FrameOption } from './catalog';
import type { ColorTemp, FloorFinishId, WallId } from './presets';

export type LevelId = 'ground' | 'loft';

/** 사진으로 만든 물건 */
export interface ItemPhoto {
  src: string; // dataURL (작게 줄인 JPEG/PNG)
  mode: 'cutout' | 'box'; // 배경 지운 사진 세우기 / 상자에 사진 붙이기
  avg: string; // 사진 평균색 (상자 옆면)
}

export interface PlacedItem {
  id: string;
  catalogId: string;
  name: string;
  level: LevelId;
  x: number; // 중심 (m)
  z: number;
  y?: number; // 벽 부착 높이(바닥부터). 올려놓기·천장형은 자동 계산
  rotationDeg: number;
  size: { w: number; d: number; h: number };
  colors: Record<string, string>;
  locked?: boolean;
  owned: boolean; // true = 이미 있는 물건, false = 구매 예정
  price?: number;
  link?: string;
  memo?: string;
  options?: { frame?: FrameOption; topper?: boolean };
  photo?: ItemPhoto;
}

export interface Finishes {
  floor: Record<LevelId | 'entrance', FloorFinishId>;
  walls: string;
  accentWall?: { wallId: WallId; color: string };
  ceiling: string;
  preset?: string; // 마지막으로 적용한 스타일 프리셋 id
}

export interface Lighting {
  timeOfDay: number; // 6 ~ 22 (시)
  colorTempK: ColorTemp;
  /** 'ceil-open' | 'ceil-under' | 'ceil-loft' | 가구 id → 켜짐 여부 (없으면 켜짐) */
  lights: Record<string, boolean>;
}

export interface Design {
  id: string;
  name: string;
  items: PlacedItem[];
  finishes: Finishes;
  lighting: Lighting;
  createdAt: string;
  updatedAt: string;
}

export const newId = () => Math.random().toString(36).slice(2, 10);

export const defaultFinishes = (): Finishes => ({
  floor: { ground: 'naturalOak', loft: 'naturalOak', entrance: 'greyTile' },
  walls: '#eeebe6',
  ceiling: '#f4f2ef',
});

export const defaultLighting = (): Lighting => ({ timeOfDay: 13, colorTempK: 3000, lights: {} });

export const CEILING_LIGHTS = [
  { id: 'ceil-open', name: '1층 오픈 공간' },
  { id: 'ceil-under', name: '복층 아래' },
  { id: 'ceil-loft', name: '복층' },
] as const;

export const isLightOn = (l: Lighting, id: string) => l.lights[id] !== false;

export const emptyDesign = (): Design => {
  const now = new Date().toISOString();
  return { id: newId(), name: '내 배치', items: [], finishes: defaultFinishes(), lighting: defaultLighting(), createdAt: now, updatedAt: now };
};

/** 예전 저장 데이터에 빠진 꾸미기 항목을 채운다 */
export function normalizeDesign(d: Partial<Design> | undefined): Design {
  const base = emptyDesign();
  if (!d || !Array.isArray(d.items)) return base;
  return {
    ...base,
    ...d,
    items: d.items,
    finishes: { ...base.finishes, ...d.finishes, floor: { ...base.finishes.floor, ...d.finishes?.floor } },
    lighting: { ...base.lighting, ...d.lighting, lights: { ...d.lighting?.lights } },
  };
}
