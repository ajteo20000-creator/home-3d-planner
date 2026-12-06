// localStorage 저장 형식과 스키마 마이그레이션
import { emptyDesign, normalizeDesign, type Design } from '../data/design';
import { defaultFloorplan, type Floorplan } from '../data/floorplan';

export const STORAGE_KEY = 'home3d:v1';
export const SCHEMA_VERSION = 3;

export interface SavedState {
  schemaVersion: number;
  floorplan: Floorplan;
  confirmed: Record<string, true>; // 실측해서 고친 항목(추정값 배지 숨김)
  design: Design;
}

/** 예전 버전 저장 데이터를 현재 형식으로 바꾼다. 알 수 없는 형식이면 null */
export function migrate(raw: unknown): SavedState | null {
  if (!raw || typeof raw !== 'object') return null;
  let s = raw as Partial<SavedState> & { schemaVersion?: number };
  if (!s.floorplan || typeof s.schemaVersion !== 'number') return null;
  // v1 → v2: 가구 배치(design) 추가
  if (s.schemaVersion === 1) s = { ...s, schemaVersion: 2, design: emptyDesign() };
  // v2 → v3: 꾸미기(마감재·조명) 추가 — normalizeDesign이 기본값을 채운다
  if (s.schemaVersion === 2) s = { ...s, schemaVersion: 3 };
  if (s.schemaVersion !== SCHEMA_VERSION) return null;
  return {
    schemaVersion: SCHEMA_VERSION,
    floorplan: deepMerge(defaultFloorplan, s.floorplan) as Floorplan,
    confirmed: s.confirmed ?? {},
    design: normalizeDesign(s.design),
  };
}

function deepMerge(base: unknown, over: unknown): unknown {
  if (typeof base !== 'object' || base === null || Array.isArray(base)) return over ?? base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  if (over && typeof over === 'object') {
    for (const [k, v] of Object.entries(over)) {
      out[k] = k in out ? deepMerge(out[k], v) : v;
    }
  }
  return out;
}

export function loadState(): SavedState | null {
  try {
    const txt = localStorage.getItem(STORAGE_KEY);
    return txt ? migrate(JSON.parse(txt)) : null;
  } catch {
    return null;
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** 디바운스 자동저장 */
export function saveStateDebounced(state: SavedState, ms = 400) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* 저장 공간 부족 등은 무시 */
    }
  }, ms);
}

// ── 기기별 설정(되돌리기·디자인과 무관): 품질 모드 ──
export type Quality = 'auto' | 'high' | 'low';
const PREFS_KEY = 'home3d:prefs';

export function loadPrefs(): { quality: Quality } {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}');
    return { quality: ['auto', 'high', 'low'].includes(p.quality) ? p.quality : 'auto' };
  } catch {
    return { quality: 'auto' };
  }
}

export function savePrefs(p: { quality: Quality }) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* 무시 */
  }
}
