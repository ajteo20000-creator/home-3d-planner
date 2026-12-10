// 발표 모드·카메라 비행·걸어보기 상태 (되돌리기·자동저장과 분리)
import { create } from 'zustand';
import type { Kind, Spot } from './data';

interface PresentState {
  on: boolean;
  i: number; // 지금 장면 번호(카메라)
  shown: number; // 세팅까지 끝난 장면 번호(카메라가 도착한 뒤 물건이 '딱' 나타남)
  auto: boolean; // 자동 넘김
  start: () => void;
  stop: () => void;
  go: (i: number, count: number) => void;
  reveal: (i: number) => void;
  toggleAuto: () => void;
}

export const usePresent = create<PresentState>()((set) => ({
  on: false,
  i: 0,
  shown: 0,
  auto: false,
  start: () => set({ on: true, i: 0, shown: 0, auto: false }),
  stop: () => set({ on: false, auto: false }),
  go: (i, count) =>
    set((s) => {
      const next = Math.max(0, Math.min(count - 1, i));
      // 뒤로 가면 바로 그 단계 모습으로
      return { i: next, shown: next < s.i ? next : s.shown };
    }),
  reveal: (i) => set({ shown: i }),
  toggleAuto: () => set((s) => ({ auto: !s.auto })),
}));

/** 카메라를 부드럽게 옮겨 달라는 요청 */
export const useFly = create<{ req: (Spot & { n: number }) | null; fly: (s: Spot) => void }>()((set) => ({
  req: null,
  fly: (s) => set((st) => ({ req: { ...s, n: (st.req?.n ?? 0) + 1 } })),
}));

/** 새로 나타난 물건 → 튀어나오는 효과 시작 시각 */
export const appearAt = new Map<string, number>();

/** 걸어보기: 벽에 붙일 물건 고르기 */
export interface Placing {
  kind: Kind;
  image?: string;
  size?: { w: number; d: number; h: number };
  name?: string;
  label: string;
}
export const useWalk = create<{ placing: Placing | null; setPlacing: (p: Placing | null) => void }>()((set) => ({
  placing: null,
  setPlacing: (placing) => set({ placing }),
}));
