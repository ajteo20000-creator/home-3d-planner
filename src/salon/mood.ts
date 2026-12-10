// 브랜드 톤: 프로그램 화면과 Rray 세팅(존 바닥·네온·간판·기본 그래픽)의 포인트 색을 바꾼다.
// - 'charlang' = 더찰랑 홈페이지 톤: 딥 포레스트 그린 · 크림 · 따뜻한 앰버
// - 'rray'     = Rray 브랜드 레드(원래 색)
// 가구·벽·바닥 색은 건드리지 않는다. 저장된 색은 그대로 두고 화면에서만 바꿔 그린다.
import type { Item, Shop } from './data';

export type MoodId = 'charlang' | 'rray';

export interface Mood {
  id: MoodId;
  name: string;
  swatch: [string, string, string];
  /** 포인트(빨강 자리) · 진한 바탕 · 연한 바탕 · 강조 빛(네온 등) */
  accent: string;
  deep: string;
  beige: string;
  glow: string;
  /** 브랜드 기본색 → 이 톤의 색 (소문자 hex) */
  remap: Record<string, string>;
}

export const MOODS: Record<MoodId, Mood> = {
  charlang: {
    id: 'charlang',
    name: '찰랑 톤',
    swatch: ['#2e5b47', '#1f3529', '#efe6d6'],
    accent: '#2e5b47',
    deep: '#1f3529',
    beige: '#e6dcc8',
    glow: '#f2c27c',
    remap: {
      '#e8002d': '#2e5b47', // 브랜드 레드 → 포레스트 그린 (존 바닥·돌출 간판·카운터 띠)
      '#3d0010': '#1f3529', // 딥 레드 → 딥 포레스트 (간판 띠)
      '#ff2d55': '#f2c27c', // 네온 핑크 → 따뜻한 앰버
      '#cfcbbf': '#e6dcc8', // 보조 베이지 → 크림
    },
  },
  rray: {
    id: 'rray',
    name: 'Rray 레드',
    swatch: ['#E8002D', '#3D0010', '#CFCBBF'],
    accent: '#E8002D',
    deep: '#3D0010',
    beige: '#CFCBBF',
    glow: '#ff2d55',
    remap: {},
  },
};

export const moodOf = (id: string | undefined): Mood => MOODS[id as MoodId] ?? MOODS.charlang;

const rc = (m: Mood, c: string | undefined) => (c ? (m.remap[c.toLowerCase()] ?? c) : c);

/** 간판 띠 색만(벽·바닥은 그대로) */
export function moodShop(shop: Shop, m: Mood): Shop {
  const fascia = rc(m, shop.fascia)!;
  return fascia === shop.fascia ? shop : { ...shop, fascia };
}

// 같은 물건 객체는 같은 결과(화면 메모가 깨지지 않게)
const cache = new WeakMap<Item, Partial<Record<MoodId, Item>>>();
export function moodItem(it: Item, m: Mood): Item {
  if (!Object.keys(m.remap).length) return it;
  const hit = cache.get(it)?.[m.id];
  if (hit) return hit;
  const c = rc(m, it.color), c2 = rc(m, it.color2), tc = rc(m, it.textColor), lc = rc(m, it.lightColor);
  const same = c === it.color && c2 === it.color2 && tc === it.textColor && lc === it.lightColor;
  const out = same ? it : { ...it, color: c!, color2: c2, textColor: tc, lightColor: lc };
  cache.set(it, { ...cache.get(it), [m.id]: out });
  return out;
}

/** hex → 'r,g,b' (캔버스 rgba용) */
export const rgbOf = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};
