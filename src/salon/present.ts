// 발표 모드 상태 (되돌리기·자동저장과 분리)
import { create } from 'zustand';

interface PresentState {
  on: boolean;
  i: number; // 지금 장면 번호
  auto: boolean; // 자동 넘김
  before: boolean; // true = 브랜딩 전(기본 매장)
  n: number; // 같은 장면 다시 보기
  start: () => void;
  stop: () => void;
  go: (i: number, count: number) => void;
  toggleAuto: () => void;
  toggleBefore: () => void;
}

export const usePresent = create<PresentState>()((set) => ({
  on: false,
  i: 0,
  auto: false,
  before: false,
  n: 0,
  start: () => set((s) => ({ on: true, i: 0, auto: false, before: false, n: s.n + 1 })),
  stop: () => set({ on: false, auto: false, before: false }),
  go: (i, count) => set((s) => ({ i: ((i % count) + count) % count, n: s.n + 1 })),
  toggleAuto: () => set((s) => ({ auto: !s.auto })),
  toggleBefore: () => set((s) => ({ before: !s.before })),
}));
