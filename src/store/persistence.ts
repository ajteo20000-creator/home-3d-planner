// localStorage 저장 형식과 스키마 마이그레이션
import { defaultFloorplan, type Floorplan } from '../data/floorplan';

export const STORAGE_KEY = 'home3d:v1';
export const SCHEMA_VERSION = 1;

export interface SavedState {
  schemaVersion: number;
  floorplan: Floorplan;
  confirmed: Record<string, true>; // 실측해서 고친 항목(추정값 배지 숨김)
}

/** 예전 버전 저장 데이터를 현재 형식으로 바꾼다. 알 수 없는 형식이면 null */
export function migrate(raw: unknown): SavedState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<SavedState>;
  if (s.schemaVersion === SCHEMA_VERSION && s.floorplan) {
    // 새로 생긴 필드가 있으면 기본값으로 채운다
    return {
      schemaVersion: SCHEMA_VERSION,
      floorplan: deepMerge(defaultFloorplan, s.floorplan) as Floorplan,
      confirmed: s.confirmed ?? {},
    };
  }
  return null;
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
