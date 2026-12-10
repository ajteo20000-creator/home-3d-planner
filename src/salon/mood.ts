// 색감 테마: 같은 매장을 다른 분위기로 보여 준다(저장된 색은 그대로, 화면에서만 바꿔 그림)
// - 'charlang' = 더찰랑 홈페이지 톤: 크림 바탕 · 딥 포레스트 그린 · 세이지 · 오크 우드 · 따뜻한 빛
// - 'clean'    = 예전 화이트 톤
// 사용자가 직접 고른 색은 건드리지 않고, 템플릿 기본색(아래 remap 표에 있는 색)만 바꾼다.
import type { FloorFinishId } from '../data/presets';
import type { Item, Shop } from './data';

export type MoodId = 'charlang' | 'clean';

export interface Mood {
  id: MoodId;
  name: string;
  swatch: [string, string, string];
  sky: string;
  hemi: [string, string, number];
  sun: string;
  ceilLight: string;
  env: [string, string, string];
  baseboard: string;
  frame: string;
  street: { paver: string; curb: string; ground: string; neighbors: [string, string]; glass: string };
  /** 템플릿 기본 바닥 → 이 테마 바닥 */
  floor: Partial<Record<FloorFinishId, FloorFinishId>>;
  /** 템플릿 기본색 → 이 테마 색 (소문자 hex) */
  remap: Record<string, string>;
}

export const MOODS: Record<MoodId, Mood> = {
  charlang: {
    id: 'charlang',
    name: '찰랑 톤',
    swatch: ['#f6f1e7', '#2f4a3c', '#b4703f'],
    sky: '#eee6d8',
    hemi: ['#fbf3e6', '#c4b293', 0.72],
    sun: '#ffe7c7',
    ceilLight: '#ffe3bd',
    env: ['#ffe6c8', '#efe3d0', '#f6efe4'],
    baseboard: '#a98d6a',
    frame: '#1f3529',
    street: { paver: '#c6b9a4', curb: '#a59a88', ground: '#d4c8b3', neighbors: ['#ddd2c0', '#c9cfbf'], glass: '#8fa093' },
    floor: { lightTile: 'whiteOak', greyTile: 'naturalOak' },
    remap: {
      '#f3f1ed': '#f5efe4', // 벽 → 크림
      '#fafafa': '#f8f3ea', // 천장
      '#e9e3da': '#3d5a49', // 포인트 벽 → 포레스트 그린
      '#3a3b3e': '#1f3529', // 간판 띠(브랜딩 전) → 딥 포레스트
      '#2a2b2d': '#24392e', // 검정 마감(샴푸 의자·왜건·액자) → 딥 그린
      '#f2f0ec': '#f7f1e6', // 흰 가구 → 크림
      '#cfc6b8': '#7f9884', // 대기 소파 → 세이지
      '#e8e2d8': '#b8754a', // 화분 → 테라코타
      '#1d1e20': '#1f3529', // 로고월 글자 등
    },
  },
  clean: {
    id: 'clean',
    name: '화이트 톤',
    swatch: ['#f3f1ed', '#dcdad5', '#3a3b3e'],
    sky: '#e4ebf0',
    hemi: ['#f4f7fb', '#c9c1b5', 0.75],
    sun: '#fff3e2',
    ceilLight: '#fff4e4',
    env: ['#fff1e0', '#dfe9f5', '#ffffff'],
    baseboard: '#d9d6d0',
    frame: '#2a2b2d',
    street: { paver: '#b9b6b0', curb: '#9a9893', ground: '#c9c6c0', neighbors: ['#d8d2c8', '#c9ced2'], glass: '#8fa3ad' },
    floor: {},
    remap: {},
  },
};

export const moodOf = (id: MoodId | undefined): Mood => MOODS[id ?? 'charlang'] ?? MOODS.charlang;

const rc = (m: Mood, c: string | undefined) => (c ? (m.remap[c.toLowerCase()] ?? c) : c);

/** 매장 껍데기 색을 테마에 맞게(화면용) */
export function moodShop(shop: Shop, m: Mood): Shop {
  if (m.id === 'clean') return shop;
  return {
    ...shop,
    walls: rc(m, shop.walls)!,
    ceiling: rc(m, shop.ceiling)!,
    fascia: rc(m, shop.fascia)!,
    floor: m.floor[shop.floor] ?? shop.floor,
    accent: shop.accent && { ...shop.accent, color: rc(m, shop.accent.color)! },
  };
}

// 같은 물건 객체는 같은 결과(메모가 깨지지 않게)
const cache = new WeakMap<Item, Partial<Record<MoodId, Item>>>();
export function moodItem(it: Item, m: Mood): Item {
  if (m.id === 'clean') return it;
  const hit = cache.get(it)?.[m.id];
  if (hit) return hit;
  const c = rc(m, it.color), c2 = rc(m, it.color2), tc = rc(m, it.textColor);
  const out = c === it.color && c2 === it.color2 && tc === it.textColor ? it : { ...it, color: c!, color2: c2, textColor: tc };
  cache.set(it, { ...cache.get(it), [m.id]: out });
  return out;
}
