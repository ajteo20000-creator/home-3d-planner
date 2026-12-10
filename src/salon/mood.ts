// 브랜드 톤: 프로그램 화면과 Rray 세팅(존 바닥·네온·간판·기본 그래픽)의 포인트 색을 바꾼다.
// - 'charlang' = 더찰랑 홈페이지 톤: 아이보리 바탕 위주 + 딥 포레스트 글자 + 샌드 골드 포인트. 간판 띠는 보통 건물처럼 검정
// - 'rray'     = Rray 브랜드 레드(원래 색)
// 가구·벽·바닥 색은 건드리지 않는다. 저장된 색은 그대로 두고 화면에서만 바꿔 그린다.
import type { Item, Kind, Shop } from './data';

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
  /** 종류별로 바탕·글자를 따로 바꿀 때 (브랜드 레드였던 물건만) */
  kinds?: Partial<Record<Kind, Partial<Pick<Item, 'color' | 'color2' | 'textColor'>>>>;
}

/** 찰랑 톤 색 */
export const CHARLANG = { ivory: '#f4ecdf', sand: '#e3d3bc', gold: '#a8895c', forest: '#1b3a2f', black: '#1d1e20' };

export const MOODS: Record<MoodId, Mood> = {
  charlang: {
    id: 'charlang',
    name: '찰랑 톤',
    swatch: ['#f4ecdf', '#e3d3bc', '#1b3a2f'],
    accent: '#1b3a2f',
    deep: '#1b3a2f',
    beige: '#f4ecdf',
    glow: '#f2c27c',
    remap: {
      '#e8002d': '#1b3a2f', // 브랜드 레드 → 딥 포레스트 (남은 포인트)
      '#3d0010': '#1d1e20', // 딥 레드 간판 띠·간판 → 보통 건물처럼 검정
      '#ff2d55': '#f2c27c', // 네온 핑크 → 따뜻한 앰버
      '#cfcbbf': '#f4ecdf', // 보조 베이지 → 아이보리
    },
    kinds: {
      zone: { color: '#efe4d0', textColor: '#1b3a2f' }, // 존 바닥: 아이보리 + 포레스트 글자
      projSign: { color: '#f4ecdf', textColor: '#1b3a2f' }, // 돌출 간판: 아이보리
      counter: { color2: '#a8895c' }, // 카운터 띠: 샌드 골드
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
  const k = m.kinds?.[it.kind];
  const red = (c: string | undefined) => c?.toLowerCase() === '#e8002d';
  // 브랜드 레드였던 물건만 종류별 색으로(사용자가 고른 색은 그대로)
  const kc = k && (red(it.color) || red(it.color2)) ? k : undefined;
  const c = kc?.color && red(it.color) ? kc.color : rc(m, it.color);
  const c2 = kc?.color2 && red(it.color2) ? kc.color2 : rc(m, it.color2);
  const tc = kc?.textColor && red(it.color) ? kc.textColor : rc(m, it.textColor);
  const lc = rc(m, it.lightColor);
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
