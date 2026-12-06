// 앱 전체 상태 (zustand + zundo 되돌리기)
import { create } from 'zustand';
import { temporal } from 'zundo';
import { CUSTOM_ID, CUSTOM_ITEM, catalogById, FRAME_ADD, type FrameOption } from '../data/catalog';
import { emptyDesign, newId, type Design, type LevelId, type PlacedItem } from '../data/design';
import { defaultFloorplan, setPath, type Floorplan } from '../data/floorplan';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { levelCtx } from '../lib/levels';
import { rectFootprint } from '../lib/geometry';
import { footprintOf, nearestPlaceable, snapMove, type Guide } from '../lib/placement';
import { loadState, saveStateDebounced, SCHEMA_VERSION } from './persistence';

export type ViewMode = '3d' | '2d';
export type LevelView = 'all' | 'ground' | 'loft';
export type Panel = null | 'floorplan' | 'view' | 'catalog' | 'inspector' | 'checks';

interface AppState {
  floorplan: Floorplan;
  confirmed: Record<string, true>;
  design: Design;
  // 아래는 되돌리기 대상 아님
  selectedId: string | null; // 가구 id 또는 'fixture:<id>'
  guides: Guide[];
  dragging: boolean;
  gridSnap: boolean;
  viewMode: ViewMode;
  levelView: LevelView;
  cutaway: boolean;
  lowWalls: boolean;
  overlay: { show: boolean; opacity: number; scale: number; dx: number; dz: number; rotation: number };
  panel: Panel;

  setField: (path: string, value: number) => void;
  replaceFloorplan: (fp: Floorplan, confirmed?: Record<string, true>) => void;
  resetFloorplan: () => void;

  addItem: (catalogId: string, at?: { x?: number; z?: number; level?: LevelId }, custom?: { name: string; size: PlacedItem['size'] }) => string;
  updateItem: (id: string, patch: Partial<PlacedItem>) => void;
  removeItem: (id: string) => void;
  duplicateItem: (id: string) => void;
  rotateItem: (id: string, delta: number) => void;
  setBedOption: (id: string, opt: { frame?: FrameOption; topper?: boolean }) => void;
  moveToLevel: (id: string, level: LevelId) => void;
  select: (id: string | null) => void;

  setViewMode: (m: ViewMode) => void;
  setLevelView: (l: LevelView) => void;
  toggleCutaway: () => void;
  toggleLowWalls: () => void;
  toggleGrid: () => void;
  setOverlay: (o: Partial<AppState['overlay']>) => void;
  setPanel: (p: Panel) => void;
}

// 저장소 접근이 막힌 환경(샌드박스 iframe 등)에서도 loadState가 try/catch로 null을 돌려준다
const saved = loadState();

const touch = (d: Design, items: PlacedItem[]): Design => ({ ...d, items, updatedAt: new Date().toISOString() });

/** 놓을 수 없는 곳이면 가장 가까운 유효 위치로 */
function settle(it: PlacedItem, fp: Floorplan, avoid?: PlacedItem[]): PlacedItem {
  const d = deriveFloorplan(fp);
  const ctx = levelCtx(fp, d, it.level);
  // avoid가 있으면(새로 놓을 때) 다른 가구와 고정물(주방·냉장고·화장실 벽)도 피한다
  const others = avoid
    ? [
        ...avoid.filter((o) => o.id !== it.id && o.level === it.level).map(footprintOf),
        ...ctx.solids.filter((s) => !s.hard && s.id !== 'bathroom').map((s) => rectFootprint(s.rect)),
      ]
    : [];
  const g = nearestPlaceable(footprintOf(it), ctx, others);
  return { ...it, x: g.x, z: g.z };
}

export const useAppStore = create<AppState>()(
  temporal(
    (set, get) => ({
      floorplan: saved?.floorplan ?? defaultFloorplan,
      confirmed: saved?.confirmed ?? {},
      design: saved?.design ?? emptyDesign(),
      selectedId: null,
      guides: [],
      dragging: false,
      gridSnap: true,
      viewMode: '3d',
      levelView: 'all',
      cutaway: true,
      lowWalls: false,
      overlay: { show: false, opacity: 0.5, scale: 1, dx: 0, dz: 0, rotation: 0 },
      panel: null,

      setField: (path, value) => set((s) => ({ floorplan: setPath(s.floorplan, path, value), confirmed: { ...s.confirmed, [path]: true } })),
      replaceFloorplan: (fp, confirmed = {}) => set({ floorplan: fp, confirmed }),
      resetFloorplan: () => set({ floorplan: defaultFloorplan, confirmed: {} }),

      addItem: (catalogId, at, custom) => {
        const s = get();
        const cat = catalogId === CUSTOM_ID ? CUSTOM_ITEM : catalogById(catalogId);
        const d = deriveFloorplan(s.floorplan);
        const level: LevelId = at?.level ?? (s.levelView === 'loft' ? 'loft' : 'ground');
        const fallback = level === 'loft' ? d.loftUsable : d.mainSpace;
        const item: PlacedItem = {
          id: newId(),
          catalogId: cat.id,
          name: custom?.name || cat.name,
          level,
          x: at?.x ?? (fallback.x0 + fallback.x1) / 2,
          z: at?.z ?? (fallback.z0 + fallback.z1) / 2,
          rotationDeg: 0,
          size: custom?.size ?? { ...cat.defaultSize },
          colors: { ...cat.defaultColors },
          owned: false,
          ...(cat.bedOptions ? { options: { frame: 'none' as FrameOption, topper: false } } : {}),
        };
        // 화면 가운데 "빈" 바닥: 다른 가구와 안 겹치는 가장 가까운 곳
        const placed = settle(item, s.floorplan, s.design.items);
        set({ design: touch(s.design, [...s.design.items, placed]), selectedId: placed.id });
        return placed.id;
      },
      updateItem: (id, patch) =>
        set((s) => ({ design: touch(s.design, s.design.items.map((it) => (it.id === id ? { ...it, ...patch } : it))) })),
      removeItem: (id) => set((s) => ({ design: touch(s.design, s.design.items.filter((it) => it.id !== id)), selectedId: s.selectedId === id ? null : s.selectedId })),
      duplicateItem: (id) => {
        const s = get();
        const src = s.design.items.find((it) => it.id === id);
        if (!src) return;
        const copy = settle({ ...src, id: newId(), x: src.x + 0.2, z: src.z + 0.2, locked: false }, s.floorplan, s.design.items);
        set({ design: touch(s.design, [...s.design.items, copy]), selectedId: copy.id });
      },
      rotateItem: (id, delta) => {
        const s = get();
        const it = s.design.items.find((i) => i.id === id);
        if (!it || it.locked) return;
        const rot = (((it.rotationDeg + delta) % 360) + 360) % 360;
        const d = deriveFloorplan(s.floorplan);
        const ctx = levelCtx(s.floorplan, d, it.level);
        const { f } = snapMove({ ...footprintOf(it), rot }, ctx, [], { grid: false });
        const next = settle({ ...it, rotationDeg: rot, x: f.x, z: f.z }, s.floorplan);
        get().updateItem(id, { rotationDeg: rot, x: next.x, z: next.z });
      },
      setBedOption: (id, opt) => {
        const it = get().design.items.find((i) => i.id === id);
        if (!it) return;
        const options = { frame: 'none' as FrameOption, topper: false, ...it.options, ...opt };
        const h = 0.25 + FRAME_ADD[options.frame] + (options.topper ? 0.08 : 0);
        get().updateItem(id, { options, size: { ...it.size, h } });
      },
      moveToLevel: (id, level) => {
        const s = get();
        const it = s.design.items.find((i) => i.id === id);
        if (!it || it.level === level) return;
        const d = deriveFloorplan(s.floorplan);
        const target = level === 'loft' ? d.loftUsable : d.mainSpace;
        const next = settle({ ...it, level, x: (target.x0 + target.x1) / 2, z: (target.z0 + target.z1) / 2 }, s.floorplan, s.design.items);
        get().updateItem(id, { level, x: next.x, z: next.z });
      },
      select: (selectedId) => set({ selectedId }),

      setViewMode: (viewMode) => set({ viewMode }),
      setLevelView: (levelView) => set({ levelView }),
      toggleCutaway: () => set((s) => ({ cutaway: !s.cutaway })),
      toggleLowWalls: () => set((s) => ({ lowWalls: !s.lowWalls })),
      toggleGrid: () => set((s) => ({ gridSnap: !s.gridSnap })),
      setOverlay: (o) => set((s) => ({ overlay: { ...s.overlay, ...o } })),
      setPanel: (panel) => set({ panel }),
    }),
    {
      limit: 100,
      // 도면·디자인 데이터만 되돌리기 대상
      partialize: (s) => ({ floorplan: s.floorplan, confirmed: s.confirmed, design: s.design }),
      equality: (a, b) => a.floorplan === b.floorplan && a.confirmed === b.confirmed && a.design === b.design,
    },
  ),
);

// 자동저장
useAppStore.subscribe((s, prev) => {
  if (s.floorplan !== prev.floorplan || s.confirmed !== prev.confirmed || s.design !== prev.design) {
    saveStateDebounced({ schemaVersion: SCHEMA_VERSION, floorplan: s.floorplan, confirmed: s.confirmed, design: s.design });
  }
});

export const undo = () => useAppStore.temporal.getState().undo();
export const redo = () => useAppStore.temporal.getState().redo();

// ── 드래그: 움직이는 동안은 기록을 멈췄다가, 끝날 때 "처음 → 마지막" 한 단계로 기록 ──
let dragOrigin: PlacedItem | null = null;

export function beginDrag(id: string) {
  const it = useAppStore.getState().design.items.find((i) => i.id === id);
  if (!it || it.locked) return false;
  dragOrigin = it;
  useAppStore.temporal.getState().pause();
  useAppStore.setState({ dragging: true });
  return true;
}

/** 드래그 중 원하는 중심 위치(x, z)로 옮긴다 (격자·벽·정렬 스냅 적용) */
export function dragTo(id: string, x: number, z: number) {
  const s = useAppStore.getState();
  const it = s.design.items.find((i) => i.id === id);
  if (!it) return;
  const d = deriveFloorplan(s.floorplan);
  const ctx = levelCtx(s.floorplan, d, it.level);
  const others = s.design.items.filter((o) => o.id !== id && o.level === it.level).map(footprintOf);
  const { f, guides } = snapMove({ ...footprintOf(it), x, z }, ctx, others, { grid: s.gridSnap });
  useAppStore.setState({
    design: { ...s.design, items: s.design.items.map((o) => (o.id === id ? { ...o, x: f.x, z: f.z } : o)) },
    guides,
  });
}

export function endDrag(id: string) {
  const s = useAppStore.getState();
  const cur = s.design.items.find((i) => i.id === id);
  const origin = dragOrigin;
  dragOrigin = null;
  useAppStore.setState({ dragging: false, guides: [] });
  if (!cur || !origin) {
    useAppStore.temporal.getState().resume();
    return;
  }
  const final = settle(cur, s.floorplan);
  // 기록용: 원래 위치로 되돌린 상태에서 기록을 재개하고 최종 위치를 넣는다
  useAppStore.setState({ design: { ...s.design, items: s.design.items.map((o) => (o.id === id ? origin : o)) } });
  useAppStore.temporal.getState().resume();
  if (final.x !== origin.x || final.z !== origin.z) {
    s.updateItem(id, { x: final.x, z: final.z });
  }
}

export const selectedItem = (s: AppState) => (s.selectedId ? s.design.items.find((i) => i.id === s.selectedId) ?? null : null);
