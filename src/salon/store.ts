import type { MoodId } from './mood';
// 미용실 시안 상태 (zustand + zundo 되돌리기, localStorage 자동저장)
import { create } from 'zustand';
import { temporal } from 'zundo';
import { obbOverlap } from '../lib/geometry';
import { defaultProject, entryOf, isSoft, makeItem, mountOf, newId, template, type Item, type Kind, type Project, type Shop, type PkgId, type TemplateId } from './data';
import { hasPkg, PACKAGES, PKG_REV, PKG_REVS, setPkg, stepOf } from './packages';
import { useFly } from './present';
import { facadeY, fp, place, placeOnWall, wallOf } from './place';

export const STORAGE_KEY = 'salon3d:v2'; // v2: 런칭쇼 매장(패키지) — 예전 작은 매장 저장본은 v1에 그대로 남음
export const SCHEMA = 1;

export type CameraPreset = 'overview' | 'front' | 'inside' | 'top' | 'walk';
export type Panel = null | 'add' | 'shop' | 'item';

function load(): Project | null {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!raw || raw.schema !== SCHEMA || !raw.project?.shop || !Array.isArray(raw.project.items)) return null;
    let p: Project = { ...defaultProject(), ...raw.project };
    // 패키지 디자인이 바뀌었으면 켜 둔 패키지만 새 디자인으로 다시 넣는다(다른 물건은 그대로)
    // 예전 저장본(pkgRevs 없음): pkgRev 3이면 모든 패키지 1판, 그보다 옛것이면 전부 새로
    const revs = p.pkgRevs ?? (p.pkgRev === 3 ? Object.fromEntries(PACKAGES.map((d) => [d.id, 1])) : {});
    for (const d of PACKAGES) if (hasPkg(p.items, d.id) && revs[d.id] !== (d.rev ?? 1)) p = setPkg(setPkg(p, d.id, false), d.id, true);
    return p;
  } catch {
    return null;
  }
}

/** 매장 크기에 맞춰 모든 물건 위치를 규칙대로 다시 맞춘다(템플릿 적용·크기 변경 후) */
const settleAll = (items: Item[], shop: Shop) => items.map((it) => place(it, it.x, it.z, shop, false));

const initial = load() ?? (() => {
  const p = defaultProject();
  return { ...p, items: settleAll(p.items, p.shop) };
})();

interface State {
  project: Project;
  selectedId: string | null;
  dragging: boolean;
  panel: Panel;
  /** 세팅 전 크게 보여 주는 확인 카드(발표용): 켤 패키지 id 또는 'all' */
  askPkg: PkgId | 'all' | null;
  camera: { preset: CameraPreset; n: number }; // n: 같은 프리셋을 다시 눌러도 이동하도록
  saveError: null | 'full' | 'blocked'; // full = 용량 초과, blocked = 이 화면에서 저장 자체가 막힘

  applyTemplate: (id: TemplateId) => void;
  setShop: (patch: Partial<Shop>) => void;
  setNight: (night: boolean) => void;
  setMood: (mood: MoodId) => void;
  add: (kind: Kind, at?: { x: number; z: number }) => string;
  addItem: (it: Item) => void;
  togglePkg: (id: PkgId, fly?: boolean) => void;
  setAllPkgs: (on: boolean) => void;
  update: (id: string, patch: Partial<Item>) => void;
  remove: (id: string) => void;
  duplicate: (id: string) => void;
  rotate: (id: string, delta: number) => void;
  moveToWall: (id: string, wall: import('./data').Wall) => void;
  select: (id: string | null) => void;
  setPanel: (p: Panel) => void;
  /** 패키지 버튼: 켤 때는 확인 카드 먼저, 끌 때는 바로 */
  pressPkg: (id: PkgId | 'all') => void;
  confirmPkg: () => void;
  cancelPkg: () => void;
  goCamera: (p: CameraPreset) => void;
}

export const useSalon = create<State>()(
  temporal(
    (set, get) => ({
      project: initial,
      selectedId: null,
      dragging: false,
      panel: null,
      askPkg: null,
      camera: { preset: 'overview', n: 0 },
      saveError: null,

      applyTemplate: (id) => {
        const t = template(id);
        set((s) => ({ project: { ...s.project, template: id, shop: t.shop, items: settleAll(t.items, t.shop), }, selectedId: null }));
        get().goCamera('overview');
      },
      setShop: (patch) =>
        set((s) => {
          const shop = { ...s.project.shop, ...patch };
          return { project: { ...s.project, shop, items: settleAll(s.project.items, shop) } };
        }),
      setNight: (night) => set((s) => ({ project: { ...s.project, night } })),
      setMood: (mood) => set((s) => ({ project: { ...s.project, mood } })),
      add: (kind, at) => {
        const s = get();
        const shop = s.project.shop;
        const m = mountOf(kind);
        let x = at?.x ?? shop.w / 2, z = at?.z ?? shop.d / 2;
        if (m === 'wall' && !at) {
          // 벽 물건은 화면 가운데에서 가장 가까운 옆벽에
          x = shop.w;
          z = shop.d / 2;
        }
        let it = place(makeItem(kind), x, z, shop);
        // 바닥 물건은 다른 가구와 안 겹치는 가까운 빈 자리로
        if (m === 'floor') it = freeSpot(it, s.project.items, shop);
        set({ project: { ...s.project, items: [...s.project.items, it] }, selectedId: it.id });
        return it.id;
      },
      addItem: (it) => set((s) => ({ project: { ...s.project, items: [...s.project.items, it] }, selectedId: it.id })),
      togglePkg: (id, fly = true) => {
        const s = get();
        const on = !hasPkg(s.project.items, id);
        set({ project: setPkg(s.project, id, on), selectedId: null });
        // 켜면 그 자리로, 빼면 첫 화면(전체 보기)으로 카메라가 날아간다(걸어보기 중엔 그대로)
        if (fly && s.camera.preset !== 'walk') useFly.getState().fly(on ? stepOf(s.project.shop, id) : { title: '', caption: '', view: 'overview' });
      },
      setAllPkgs: (on) => {
        let p = get().project;
        for (const def of PACKAGES) if (hasPkg(p.items, def.id) !== on) p = setPkg(p, def.id, on);
        set({ project: p, selectedId: null });
        if (get().camera.preset !== 'walk') useFly.getState().fly({ title: '', caption: '', view: 'overview' });
      },
      update: (id, patch) =>
        set((s) => ({
          project: {
            ...s.project,
            items: s.project.items.map((it) => {
              if (it.id !== id) return it;
              const next = { ...it, ...patch };
              // 크기가 바뀌면 벽·외관에 다시 붙인다
              return patch.size ? place(next, next.x, next.z, s.project.shop, false) : next;
            }),
          },
        })),
      remove: (id) => set((s) => ({ project: { ...s.project, items: s.project.items.filter((i) => i.id !== id) }, selectedId: s.selectedId === id ? null : s.selectedId })),
      duplicate: (id) => {
        const s = get();
        const src = s.project.items.find((i) => i.id === id);
        if (!src) return;
        let copy = place({ ...src, id: newId() }, src.x + 0.3, src.z + 0.3, s.project.shop);
        if (mountOf(src.kind) === 'floor') copy = freeSpot(copy, s.project.items, s.project.shop);
        set({ project: { ...s.project, items: [...s.project.items, copy] }, selectedId: copy.id });
      },
      rotate: (id, delta) => {
        const s = get();
        const it = s.project.items.find((i) => i.id === id);
        if (!it || mountOf(it.kind) === 'wall' || mountOf(it.kind) === 'facade') return;
        const rot = (((it.rot + delta) % 360) + 360) % 360;
        get().update(id, place({ ...it, rot }, it.x, it.z, s.project.shop, false));
      },
      moveToWall: (id, wall) => {
        const s = get();
        const it = s.project.items.find((i) => i.id === id);
        if (!it || mountOf(it.kind) !== 'wall') return;
        const shop = s.project.shop;
        const along = wall === 'left' || wall === 'right' ? shop.d / 2 : shop.w / 2;
        get().update(id, placeOnWall(it, wall, along, it.y ?? 1.2, shop, false));
      },
      select: (selectedId) => set({ selectedId }),
      setPanel: (panel) => set({ panel }),
      pressPkg: (id) => {
        const items = get().project.items;
        const on = id === 'all' ? PACKAGES.every((p) => hasPkg(items, p.id)) : hasPkg(items, id);
        if (on) {
          if (id === 'all') get().setAllPkgs(false);
          else get().togglePkg(id);
        } else set({ askPkg: id });
      },
      confirmPkg: () => {
        const id = get().askPkg;
        set({ askPkg: null });
        if (id === 'all') get().setAllPkgs(true);
        else if (id) get().togglePkg(id);
      },
      cancelPkg: () => set({ askPkg: null }),
      goCamera: (preset) => set((s) => ({ camera: { preset, n: s.camera.n + 1 } })),
    }),
    {
      limit: 100,
      partialize: (s) => ({ project: s.project }),
      equality: (a, b) => a.project === b.project,
    },
  ),
);

/** 다른 바닥 가구와 안 겹치는 가장 가까운 자리 (5cm 나선 탐색) */
function freeSpot(it: Item, items: Item[], shop: Shop): Item {
  if (isSoft(it.kind)) return it;
  const others = items.filter((o) => mountOf(o.kind) === 'floor' && !isSoft(o.kind) && o.id !== it.id).map(fp);
  const ok = (c: Item) => !others.some((o) => obbOverlap(fp(c), o, 0.01));
  if (ok(it)) return it;
  for (let ring = 1; ring <= 60; ring++)
    for (let i = -ring; i <= ring; i++)
      for (const [ix, iz] of [[i, -ring], [i, ring], [-ring, i], [ring, i]] as const) {
        const c = place(it, it.x + ix * 0.05, it.z + iz * 0.05, shop);
        if (ok(c)) return c;
      }
  return it;
}

// 자동저장 (사진이 많아 용량을 넘으면 알려 준다)
let timer: ReturnType<typeof setTimeout> | undefined;
useSalon.subscribe((s, prev) => {
  if (s.project === prev.project) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ schema: SCHEMA, project: { ...useSalon.getState().project, pkgRev: PKG_REV, pkgRevs: PKG_REVS() } }));
      if (useSalon.getState().saveError) useSalon.setState({ saveError: null });
    } catch (e) {
      useSalon.setState({ saveError: (e as Error)?.name === 'QuotaExceededError' ? 'full' : 'blocked' });
    }
  }, 400);
});

export const undo = () => useSalon.temporal.getState().undo();
export const redo = () => useSalon.temporal.getState().redo();

// ── 드래그: 움직이는 동안 기록 정지 → 끝나면 한 단계로 기록 ──
let origin: Item | null = null;
export function beginDrag(id: string) {
  const it = useSalon.getState().project.items.find((i) => i.id === id);
  if (!it) return false;
  origin = it;
  useSalon.temporal.getState().pause();
  useSalon.setState({ dragging: true });
  return true;
}
export function dragTo(id: string, x: number, z: number, y?: number) {
  const s = useSalon.getState();
  const shop = s.project.shop;
  const items = s.project.items.map((it) => {
    if (it.id !== id) return it;
    const m = mountOf(it.kind);
    // 벽 물건: 붙어 있는 벽을 벗어나지 않고 벽을 따라 + 위아래로
    if (m === 'wall') {
      const wall = wallOf(it.rot);
      return placeOnWall(it, wall, wall === 'left' || wall === 'right' ? z : x, y ?? it.y ?? 1.2, shop);
    }
    if (m === 'facade') return place({ ...it, y: y === undefined ? it.y : facadeY(it, shop, y) }, x, z, shop);
    return place(it, x, z, shop);
  });
  useSalon.setState({ project: { ...s.project, items } });
}
export function endDrag(id: string) {
  const s = useSalon.getState();
  const cur = s.project.items.find((i) => i.id === id);
  const o = origin;
  origin = null;
  useSalon.setState({ dragging: false });
  if (!cur || !o) return void useSalon.temporal.getState().resume();
  useSalon.setState({ project: { ...s.project, items: s.project.items.map((i) => (i.id === id ? o : i)) } });
  useSalon.temporal.getState().resume();
  if (cur.x !== o.x || cur.z !== o.z || cur.rot !== o.rot || cur.y !== o.y) s.update(id, { x: cur.x, z: cur.z, rot: cur.rot, y: cur.y });
}

export { entryOf };

// 테스트·디버그용
if (typeof window !== 'undefined') (window as unknown as { __salonStore: typeof useSalon }).__salonStore = useSalon;
