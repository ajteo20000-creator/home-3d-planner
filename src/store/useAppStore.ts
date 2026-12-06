// 앱 전체 상태 (zustand + zundo 되돌리기)
import { create } from 'zustand';
import { temporal } from 'zundo';
import { defaultFloorplan, setPath, type Floorplan } from '../data/floorplan';
import { loadState, saveStateDebounced, SCHEMA_VERSION } from './persistence';

export type ViewMode = '3d' | '2d';
export type LevelView = 'all' | 'ground' | 'loft';

interface AppState {
  floorplan: Floorplan;
  confirmed: Record<string, true>;
  // 보기 설정 (되돌리기 대상 아님)
  viewMode: ViewMode;
  levelView: LevelView;
  cutaway: boolean;
  lowWalls: boolean;
  overlay: { show: boolean; opacity: number; scale: number; dx: number; dz: number; rotation: number };
  panel: null | 'floorplan' | 'view';

  setField: (path: string, value: number) => void;
  replaceFloorplan: (fp: Floorplan, confirmed?: Record<string, true>) => void;
  resetFloorplan: () => void;
  setViewMode: (m: ViewMode) => void;
  setLevelView: (l: LevelView) => void;
  toggleCutaway: () => void;
  toggleLowWalls: () => void;
  setOverlay: (o: Partial<AppState['overlay']>) => void;
  setPanel: (p: AppState['panel']) => void;
}

const saved = typeof localStorage !== 'undefined' ? loadState() : null;

export const useAppStore = create<AppState>()(
  temporal(
    (set) => ({
      floorplan: saved?.floorplan ?? defaultFloorplan,
      confirmed: saved?.confirmed ?? {},
      viewMode: '3d',
      levelView: 'all',
      cutaway: true,
      lowWalls: false,
      overlay: { show: false, opacity: 0.5, scale: 1, dx: 0, dz: 0, rotation: 0 },
      panel: null,

      setField: (path, value) =>
        set((s) => ({ floorplan: setPath(s.floorplan, path, value), confirmed: { ...s.confirmed, [path]: true } })),
      replaceFloorplan: (fp, confirmed = {}) => set({ floorplan: fp, confirmed }),
      resetFloorplan: () => set({ floorplan: defaultFloorplan, confirmed: {} }),
      setViewMode: (viewMode) => set({ viewMode }),
      setLevelView: (levelView) => set({ levelView }),
      toggleCutaway: () => set((s) => ({ cutaway: !s.cutaway })),
      toggleLowWalls: () => set((s) => ({ lowWalls: !s.lowWalls })),
      setOverlay: (o) => set((s) => ({ overlay: { ...s.overlay, ...o } })),
      setPanel: (panel) => set({ panel }),
    }),
    {
      limit: 100,
      // 도면·디자인 데이터만 되돌리기 대상
      partialize: (s) => ({ floorplan: s.floorplan, confirmed: s.confirmed }),
      equality: (a, b) => a.floorplan === b.floorplan && a.confirmed === b.confirmed,
    },
  ),
);

// 자동저장
useAppStore.subscribe((s, prev) => {
  if (s.floorplan !== prev.floorplan || s.confirmed !== prev.confirmed) {
    saveStateDebounced({ schemaVersion: SCHEMA_VERSION, floorplan: s.floorplan, confirmed: s.confirmed });
  }
});

export const undo = () => useAppStore.temporal.getState().undo();
export const redo = () => useAppStore.temporal.getState().redo();
