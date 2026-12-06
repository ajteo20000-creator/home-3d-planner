// 디자인(가구 배치) 데이터 모델 — SPEC 11장
import type { FrameOption } from './catalog';

export type LevelId = 'ground' | 'loft';

export interface PlacedItem {
  id: string;
  catalogId: string;
  name: string;
  level: LevelId;
  x: number; // 중심 (m)
  z: number;
  y?: number; // 올려놓기·벽부착 높이 (Phase 3)
  rotationDeg: number;
  size: { w: number; d: number; h: number };
  colors: Record<string, string>;
  locked?: boolean;
  owned: boolean; // true = 이미 있는 물건, false = 구매 예정
  price?: number;
  link?: string;
  memo?: string;
  options?: { frame?: FrameOption; topper?: boolean };
}

export interface Design {
  id: string;
  name: string;
  items: PlacedItem[];
  createdAt: string;
  updatedAt: string;
}

export const newId = () => Math.random().toString(36).slice(2, 10);

export const emptyDesign = (): Design => {
  const now = new Date().toISOString();
  return { id: newId(), name: '내 배치', items: [], createdAt: now, updatedAt: now };
};
