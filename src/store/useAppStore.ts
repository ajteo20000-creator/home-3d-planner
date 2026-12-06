// 앱 전체 상태 (zustand + zundo 되돌리기)
import { create } from 'zustand';
import { temporal } from 'zundo';
import { catalogById, FRAME_ADD, isSoft, type CatalogItem, type FrameOption } from '../data/catalog';
import { CEILING_LIGHTS, emptyDesign, newId, type Design, type Finishes, type ItemPhoto, type LevelId, type Lighting, type PlacedItem } from '../data/design';
import { STYLE_PRESETS, type StylePreset } from '../data/presets';
import { snapToWall } from '../lib/mounts';
import { defaultFloorplan, setPath, type Floorplan } from '../data/floorplan';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { levelCtx } from '../lib/levels';
import { rectFootprint } from '../lib/geometry';
import { footprintOf, nearestPlaceable, snapMove, type Guide } from '../lib/placement';
import { loadPrefs, loadState, savePrefs, saveStateDebounced, SCHEMA_VERSION, type Quality } from './persistence';

export type ViewMode = '3d' | '2d';
export type LevelView = 'all' | 'ground' | 'loft';
export type Panel = null | 'floorplan' | 'view' | 'catalog' | 'inspector' | 'checks' | 'style';
export type { Quality };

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
  quality: Quality;

  setField: (path: string, value: number) => void;
  replaceFloorplan: (fp: Floorplan, confirmed?: Record<string, true>) => void;
  resetFloorplan: () => void;

  addItem: (catalogId: string, at?: { x?: number; z?: number; level?: LevelId }, custom?: { name: string; size: PlacedItem['size']; photo?: ItemPhoto }) => string;
  updateItem: (id: string, patch: Partial<PlacedItem>) => void;
  removeItem: (id: string) => void;
  duplicateItem: (id: string) => void;
  rotateItem: (id: string, delta: number) => void;
  setBedOption: (id: string, opt: { frame?: FrameOption; topper?: boolean }) => void;
  moveToLevel: (id: string, level: LevelId) => void;
  select: (id: string | null) => void;

  setFinishes: (patch: Partial<Finishes>) => void;
  setLighting: (patch: Partial<Lighting>) => void;
  toggleLight: (id: string) => void;
  applyPreset: (id: string) => void;
  nightMode: () => void;
  setQuality: (q: Quality) => void;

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
const prefs = loadPrefs();

const touch = (d: Design, items: PlacedItem[]): Design => ({ ...d, items, updatedAt: new Date().toISOString() });

/** 바닥을 차지하는 가구인가 (러그·커튼·올려놓기·벽·천장형은 아님) */
const blocksFloor = (cat: CatalogItem) => cat.mount === 'floor' && !isSoft(cat);

/** 놓을 수 없는 곳이면 가장 가까운 유효 위치로. 벽 부착형은 가장 가까운 벽에 붙인다 */
function settle(it: PlacedItem, fp: Floorplan, avoid?: PlacedItem[]): PlacedItem {
  const d = deriveFloorplan(fp);
  const ctx = levelCtx(fp, d, it.level);
  const cat = catalogById(it.catalogId);
  if (cat.mount === 'wall') {
    const w = snapToWall(it.x, it.z, it.size, it.level, ctx);
    return { ...it, x: w.x, z: w.z, rotationDeg: w.rot };
  }
  // avoid가 있으면(새로 놓을 때) 다른 가구와 고정물(주방·냉장고·화장실 벽)도 피한다
  const others = avoid && blocksFloor(cat)
    ? [
        ...avoid.filter((o) => o.id !== it.id && o.level === it.level && blocksFloor(catalogById(o.catalogId))).map(footprintOf),
        ...ctx.solids.filter((s) => !s.hard && s.id !== 'bathroom').map((s) => rectFootprint(s.rect)),
      ]
    : [];
  const g = nearestPlaceable(footprintOf(it), ctx, others);
  return { ...it, x: g.x, z: g.z };
}

const lightness = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (Math.max(n >> 16, (n >> 8) & 255, n & 255) + Math.min(n >> 16, (n >> 8) & 255, n & 255)) / 510;
};

/** 스타일 프리셋 색을 가구에 입힌다 (본체 밝은색 → 화이트, 짙은 검정 → 그대로, 그 외 → 우드) */
export function recolor(it: PlacedItem, pal: StylePreset['palette']): Record<string, string> {
  const cat = catalogById(it.catalogId);
  if (it.photo) return it.colors;
  const out: Record<string, string> = { ...it.colors };
  for (const slot of Object.keys(out)) {
    const def = cat.defaultColors[slot] ?? out[slot];
    if (slot === 'metal') out[slot] = pal.metal;
    else if (slot === 'fabric') {
      if (cat.tags.includes('rug')) out[slot] = pal.rug;
      else if (cat.tags.includes('curtain')) out[slot] = pal.curtain;
      else if (cat.model === 'bed' || cat.model === 'cushion' && cat.id === 'topper') out[slot] = pal.bedding;
      else if (cat.model === 'cushion' || cat.model === 'beanbag') out[slot] = pal.accent;
      else if (cat.isLight) continue; // 갓 색은 유지
      else out[slot] = pal.fabric;
    } else {
      const l = lightness(def);
      if (l < 0.25 || cat.model === 'plant') continue; // 검정 가전·화분은 유지
      out[slot] = l > 0.85 ? pal.white : pal.wood;
    }
  }
  return out;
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
      quality: prefs.quality,

      setField: (path, value) => set((s) => ({ floorplan: setPath(s.floorplan, path, value), confirmed: { ...s.confirmed, [path]: true } })),
      replaceFloorplan: (fp, confirmed = {}) => set({ floorplan: fp, confirmed }),
      resetFloorplan: () => set({ floorplan: defaultFloorplan, confirmed: {} }),

      addItem: (catalogId, at, custom) => {
        const s = get();
        const cat = catalogById(catalogId);
        const d = deriveFloorplan(s.floorplan);
        let level: LevelId = at?.level ?? (s.levelView === 'loft' ? 'loft' : 'ground');
        const fallback = level === 'loft' ? d.loftUsable : d.mainSpace;
        let x = at?.x ?? (fallback.x0 + fallback.x1) / 2;
        let z = at?.z ?? (fallback.z0 + fallback.z1) / 2;
        // 커튼: 창 가운데
        if (cat.defaultAt === 'window') {
          level = 'ground';
          x = s.floorplan.openings.mainWindow.center;
          z = d.D;
        }
        // 올려놓기: 선택한 가구가 있으면 그 위에
        const sel = s.design.items.find((i) => i.id === s.selectedId);
        if (cat.mount === 'surface' && sel && blocksFloor(catalogById(sel.catalogId))) {
          level = sel.level;
          x = sel.x;
          z = sel.z;
        }
        const item: PlacedItem = {
          id: newId(),
          catalogId: cat.id,
          name: custom?.name || cat.name,
          level,
          x,
          z,
          ...(cat.mount === 'wall' ? { y: cat.defaultY ?? 1.2 } : {}),
          rotationDeg: 0,
          size: custom?.size ?? { ...cat.defaultSize },
          colors: { ...cat.defaultColors, ...(custom?.photo ? { body: custom.photo.avg } : {}) },
          owned: false,
          ...(cat.bedOptions ? { options: { frame: 'none' as FrameOption, topper: false } } : {}),
          ...(custom?.photo ? { photo: custom.photo } : {}),
        };
        // 화면 가운데 "빈" 바닥: 다른 가구와 안 겹치는 가장 가까운 곳
        const placed = settle(item, s.floorplan, s.design.items);
        set({ design: touch(s.design, [...s.design.items, placed]), selectedId: placed.id });
        return placed.id;
      },
      updateItem: (id, patch) =>
        set((s) => ({
          design: touch(
            s.design,
            s.design.items.map((it) => {
              if (it.id !== id) return it;
              const next = { ...it, ...patch };
              // 벽 부착형은 크기가 바뀌어도 벽에 등이 붙어 있도록
              return patch.size && catalogById(it.catalogId).mount === 'wall' ? settle(next, s.floorplan) : next;
            }),
          ),
        })),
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
        if (!it || it.locked || catalogById(it.catalogId).mount === 'wall') return;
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
        get().updateItem(id, { level, x: next.x, z: next.z, rotationDeg: next.rotationDeg });
      },
      // 꾸미기 패널을 보다가 가구를 누르면 그 가구 속성(색)을 보여 준다
      select: (selectedId) => set((s) => ({ selectedId, panel: selectedId && s.panel === 'style' && !selectedId.startsWith('fixture:') ? null : s.panel })),

      setFinishes: (patch) => set((s) => ({ design: { ...s.design, finishes: { ...s.design.finishes, ...patch }, updatedAt: new Date().toISOString() } })),
      setLighting: (patch) => set((s) => ({ design: { ...s.design, lighting: { ...s.design.lighting, ...patch }, updatedAt: new Date().toISOString() } })),
      toggleLight: (id) => {
        const l = get().design.lighting;
        get().setLighting({ lights: { ...l.lights, [id]: l.lights[id] === false } });
      },
      applyPreset: (id) => {
        const s = get();
        const p = STYLE_PRESETS.find((x) => x.id === id);
        if (!p) return;
        const lights: Record<string, boolean> = { ...s.design.lighting.lights };
        for (const c of CEILING_LIGHTS) lights[c.id] = !p.indirect;
        if (p.indirect) for (const it of s.design.items) if (catalogById(it.catalogId).isLight) lights[it.id] = true;
        set({
          design: {
            ...s.design,
            items: s.design.items.map((it) => ({ ...it, colors: recolor(it, p.palette) })),
            finishes: { floor: { ...p.floor }, walls: p.walls, ceiling: p.ceiling, accentWall: p.accentWall, preset: p.id },
            lighting: { ...s.design.lighting, colorTempK: p.colorTempK, lights },
            updatedAt: new Date().toISOString(),
          },
        });
      },
      nightMode: () => {
        const s = get();
        const lights: Record<string, boolean> = { ...s.design.lighting.lights };
        for (const c of CEILING_LIGHTS) lights[c.id] = false;
        for (const it of s.design.items) if (catalogById(it.catalogId).isLight) lights[it.id] = true;
        get().setLighting({ timeOfDay: 21, lights });
      },
      setQuality: (quality) => {
        set({ quality });
        savePrefs({ quality });
      },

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
  if (catalogById(it.catalogId).mount === 'wall') {
    const w = snapToWall(x, z, it.size, it.level, ctx);
    useAppStore.setState({ design: { ...s.design, items: s.design.items.map((o) => (o.id === id ? { ...o, x: w.x, z: w.z, rotationDeg: w.rot } : o)) }, guides: [] });
    return;
  }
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
  if (final.x !== origin.x || final.z !== origin.z || final.rotationDeg !== origin.rotationDeg) {
    s.updateItem(id, { x: final.x, z: final.z, rotationDeg: final.rotationDeg });
  }
}

export const selectedItem = (s: AppState) => (s.selectedId ? s.design.items.find((i) => i.id === s.selectedId) ?? null : null);
