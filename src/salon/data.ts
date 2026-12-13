// 미용실 3D 시안: 데이터 모델, 카탈로그, 매장 템플릿
// 좌표: 원점 = 실내 앞(유리 쪽)·왼쪽 모서리, +X 오른쪽, +Z 안쪽, +Y 위. 단위 m. 앞벽(z=0)이 거리 쪽 유리 파사드.
import type { FloorFinishId } from '../data/presets';
import { brandOr } from './brand';

export type Wall = 'front' | 'back' | 'left' | 'right';
export type Mount = 'floor' | 'wall' | 'ceiling' | 'facade';
export type Kind =
  | 'station'
  | 'shampoo'
  | 'sofa'
  | 'counter'
  | 'display'
  | 'trolley'
  | 'plant'
  | 'xbanner'
  | 'cube'
  | 'poster'
  | 'sheet'
  | 'ledPanel'
  | 'ledStand'
  | 'neon'
  | 'wallShelf'
  | 'rail'
  | 'ledLine'
  | 'pendant'
  | 'sign'
  | 'projSign'
  | 'zone'
  | 'spaBed'
  | 'partition'
  | 'logoWall';

export interface Item {
  id: string;
  kind: Kind;
  name: string;
  x: number;
  z: number;
  y?: number; // 벽·외관 부착 높이(바닥부터)
  rot: number; // 도
  size: { w: number; d: number; h: number };
  color: string; // 본체(간판·존은 바탕색)
  color2?: string; // 의자 등 보조색
  image?: string; // dataURL 또는 'preset:<id>'
  /** 시트지 비침 정도 0~0.9 (0 = 안 비침, 0.3 = 30% 비침) */
  see?: number;
  logo?: string; // 간판 로고(투명 PNG dataURL) — 글자 왼쪽에 붙는다
  text?: string;
  sub?: string;
  /** 간판 매장명 옆 작은 글자(예: 한글 '알레이') */
  small?: string;
  textColor?: string;
  lightColor?: string;
  on?: boolean; // 조명·LED 켜짐
  font?: 'sans' | 'script'; // 글자체(필기체 = 힐링헤드스파 감성)
  pkg?: PkgId; // 어느 Rray 패키지로 들어온 물건인지(버튼으로 한 번에 넣고 뺌)
}

/** Rray 패키지: 누르면 한 번에 세팅되는 브랜딩 묶음 */
export type PkgId = 'facade' | 'counter' | 'launch' | 'damage' | 'spa';

export interface Shop {
  w: number;
  d: number;
  h: number;
  doorX: number; // 출입문 중심
  doorW: number;
  floor: FloorFinishId;
  walls: string;
  accent?: { wall: Wall; color: string };
  ceiling: string;
  fascia: string; // 외관 간판 띠 색
}

/** 발표 모드에서 차례로 보여 줄 장면 */
export interface Spot {
  title: string;
  caption: string;
  /** 정해 둔 카메라(매장 크기·화면 비율에 맞춰 계산) 또는 직접 지정한 위치 */
  view?: 'overview' | 'front' | 'inside' | 'top';
  pos?: [number, number, number];
  target?: [number, number, number];
  pkg?: PkgId; // 이 장면에서 세팅되는 패키지
}

export interface Project {
  name: string;
  template: TemplateId;
  shop: Shop;
  items: Item[];
  night: boolean;
  /** 브랜드 톤(Rray 레드 대신 쓸 색. 없으면 찰랑 톤) */
  mood?: import('./mood').MoodId;
  /** 저장할 때의 패키지 디자인 버전(바뀌면 켜 둔 패키지를 새 디자인으로 다시 세팅) */
  pkgRev?: number;
  /** 패키지별 디자인 버전(바뀐 패키지만 다시 세팅) */
  pkgRevs?: Record<string, number>;
}

export interface CatalogEntry {
  kind: Kind;
  name: string;
  category: Category;
  cm: [number, number, number];
  mount: Mount;
  desc: string;
  defaults?: Partial<Item>;
}

export const CATEGORIES = ['시술 공간', '헤드스파', '대기·카운터', '홍보물', 'LED·조명', '간판·외관', '존'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Rray 브랜드 컬러 */
export const BRAND = { red: '#E8002D', deep: '#3D0010', beige: '#CFCBBF' };

export const CATALOG: CatalogEntry[] = [
  { kind: 'station', name: '시술 스테이션', category: '시술 공간', cm: [90, 110, 200], mount: 'floor', desc: '거울 + 경대 + 시술 의자', defaults: { color: '#f2f0ec', color2: '#2a2b2d', on: true, lightColor: '#fff4e0' } },
  { kind: 'shampoo', name: '샴푸대', category: '시술 공간', cm: [70, 130, 100], mount: 'floor', desc: '세면볼 + 리클라이닝 의자', defaults: { color: '#2a2b2d', color2: '#f5f5f3' } },
  { kind: 'trolley', name: '왜건', category: '시술 공간', cm: [40, 40, 85], mount: 'floor', desc: '3단 시술 카트', defaults: { color: '#2a2b2d' } },
  { kind: 'spaBed', name: '헤드스파 베드', category: '헤드스파', cm: [80, 200, 75], mount: 'floor', desc: '평평한 베드 + 머리 쪽 세면볼', defaults: { color: '#efe7dc', color2: '#1d1e20' } },
  { kind: 'partition', name: '파티션 벽', category: '헤드스파', cm: [200, 8, 220], mount: 'floor', desc: '공간 나누기 · 앞면에 로고·글자·이미지', defaults: { color: '#d8c7b0', textColor: '#7a5b3c', text: '', font: 'script' } },
  { kind: 'sofa', name: '대기 소파', category: '대기·카운터', cm: [150, 70, 80], mount: 'floor', desc: '2인 대기석', defaults: { color: '#cfc6b8' } },
  { kind: 'counter', name: '카운터', category: '대기·카운터', cm: [120, 55, 105], mount: 'floor', desc: '안내·결제 데스크', defaults: { color: '#f2f0ec', color2: BRAND.red } },
  { kind: 'display', name: '제품 진열장', category: '대기·카운터', cm: [80, 35, 180], mount: 'floor', desc: '5단 오픈 진열', defaults: { color: '#f2f0ec' } },
  { kind: 'plant', name: '화분', category: '대기·카운터', cm: [45, 45, 120], mount: 'floor', desc: '대형 관엽', defaults: { color: '#e8e2d8' } },

  { kind: 'poster', name: '포스터 액자', category: '홍보물', cm: [60, 2, 90], mount: 'wall', desc: '벽·유리에 부착', defaults: { color: '#2a2b2d', image: 'preset:newProduct', y: 1.1 } },
  { kind: 'sheet', name: '시트지 (벽 그래픽)', category: '홍보물', cm: [200, 1, 150], mount: 'wall', desc: '벽·유리창 전면 시트', defaults: { color: BRAND.beige, image: 'preset:damageDoctor', y: 0.6 } },
  { kind: 'xbanner', name: 'X배너', category: '홍보물', cm: [60, 40, 180], mount: 'floor', desc: '세우는 배너', defaults: { color: '#2a2b2d', image: 'preset:newProduct' } },
  { kind: 'wallShelf', name: '벽 선반 + 제품', category: '홍보물', cm: [100, 25, 4], mount: 'wall', desc: '제품 진열 선반', defaults: { color: '#f2f0ec', y: 1.3 } },

  { kind: 'cube', name: '큐브 LED', category: 'LED·조명', cm: [60, 60, 170], mount: 'floor', desc: '4면 영상 큐브 + 스탠드', defaults: { color: '#1d1e20', image: 'preset:landscape', on: true } },
  { kind: 'ledStand', name: '가로 LED (스탠드)', category: 'LED·조명', cm: [128, 40, 140], mount: 'floor', desc: '1280×480 가로형 화면 + 다리', defaults: { color: '#1d1e20', image: 'preset:promo', on: true } },
  { kind: 'ledPanel', name: 'LED 전광판', category: 'LED·조명', cm: [120, 6, 70], mount: 'wall', desc: '벽걸이 영상 패널', defaults: { color: '#111214', image: 'preset:promo', on: true, y: 1.5 } },
  { kind: 'neon', name: '네온 사인', category: 'LED·조명', cm: [110, 4, 28], mount: 'wall', desc: '글자 네온', defaults: { color: '#ffffff', text: 'DAMAGE DOCTOR', textColor: '#ff2d55', on: true, y: 2.1 } },
  { kind: 'rail', name: '레일 조명', category: 'LED·조명', cm: [200, 6, 12], mount: 'ceiling', desc: '천장 레일 + 스팟 3개', defaults: { color: '#1d1e20', on: true, lightColor: '#fff1d6' } },
  { kind: 'ledLine', name: 'LED 라인바', category: 'LED·조명', cm: [120, 5, 4], mount: 'ceiling', desc: '천장 일자 조명', defaults: { color: '#f4f4f2', on: true, lightColor: '#ffffff' } },
  { kind: 'pendant', name: '펜던트 조명', category: 'LED·조명', cm: [35, 35, 60], mount: 'ceiling', desc: '카운터·대기석 포인트', defaults: { color: '#1d1e20', on: true, lightColor: '#ffe2b8' } },

  { kind: 'logoWall', name: '로고월', category: '간판·외관', cm: [220, 5, 100], mount: 'wall', desc: '카운터 뒤 벽 로고 (뒤에서 은은한 조명)', defaults: { color: '#f3f1ed', text: '', textColor: '#1d1e20', on: true, lightColor: '#fff1d6', y: 1.3 } },
  { kind: 'sign', name: '전면 간판', category: '간판·외관', cm: [300, 15, 60], mount: 'facade', desc: '매장 앞 간판 띠에 부착', defaults: { color: '#1d1e20', text: 'HAIR STUDIO', sub: '', textColor: '#ffffff', on: true } },
  { kind: 'projSign', name: '돌출 간판', category: '간판·외관', cm: [12, 60, 60], mount: 'facade', desc: '벽에서 튀어나온 양면 간판', defaults: { color: BRAND.red, text: 'HAIR', textColor: '#ffffff', on: true } },

  { kind: 'zone', name: '존 바닥 표시', category: '존', cm: [200, 180, 1], mount: 'floor', desc: '특화 존 영역 표시', defaults: { color: BRAND.red, text: 'DAMAGE DOCTOR ZONE', textColor: '#ffffff' } },
];

export const entryOf = (kind: Kind) => CATALOG.find((c) => c.kind === kind)!;
export const mountOf = (kind: Kind): Mount => entryOf(kind).mount;
/** 겹쳐도 되는 것(바닥 표시·시트지) */
export const isSoft = (kind: Kind) => kind === 'zone' || kind === 'sheet';
export const hasImage = (kind: Kind) => ['poster', 'sheet', 'xbanner', 'cube', 'ledPanel', 'ledStand', 'sign', 'projSign', 'zone', 'counter', 'partition', 'logoWall'].includes(kind);
/** 로고를 올릴 수 있는 것 */
export const hasLogo = (kind: Kind) => ['sign', 'projSign', 'counter', 'partition', 'logoWall'].includes(kind);
export const hasText = (kind: Kind) => ['neon', 'sign', 'projSign', 'zone', 'partition', 'logoWall'].includes(kind);
/** 글자체를 고를 수 있는 것 */
export const hasFont = (kind: Kind) => ['neon', 'sign', 'partition', 'logoWall'].includes(kind);
/** 홍보·브랜딩 요소(발표 모드 '전/후 비교'에서 숨김) */
export const isPromo = (kind: Kind) => ['sheet', 'poster', 'xbanner', 'cube', 'ledPanel', 'ledStand', 'neon', 'sign', 'projSign', 'zone', 'logoWall', 'wallShelf'].includes(kind);
export const isLight = (kind: Kind) => ['station', 'cube', 'ledPanel', 'ledStand', 'neon', 'rail', 'ledLine', 'pendant', 'sign', 'projSign', 'logoWall'].includes(kind);

export const IMAGE_PRESETS: { id: string; name: string }[] = [
  { id: 'damageDoctor', name: '데미지닥터' },
  { id: 'newProduct', name: '신제품' },
  { id: 'promo', name: '프로모션' },
  { id: 'healingSpa', name: '힐링헤드스파' },
  { id: 'backbone', name: 'BACKBONE 시술' },
  { id: 'landscape', name: '자연 풍경' },
];

export const newId = () => Math.random().toString(36).slice(2, 10);

export function makeItem(kind: Kind, p: Partial<Item> = {}): Item {
  const e = entryOf(kind);
  return {
    id: newId(),
    kind,
    name: e.name,
    x: 0,
    z: 0,
    rot: 0,
    size: { w: e.cm[0] / 100, d: e.cm[1] / 100, h: e.cm[2] / 100 },
    color: '#ffffff',
    ...e.defaults,
    ...p,
  };
}

// ── 매장 템플릿 ──
export type TemplateId = 'solo' | 'small' | 'promo' | 'launch';
export const TEMPLATES: { id: TemplateId; name: string; desc: string }[] = [
  { id: 'solo', name: '1인샵', desc: '3.6 × 6.0m · 스테이션 1 · 샴푸대 1' },
  { id: 'small', name: '소형 미용실', desc: '5.6 × 8.4m · 스테이션 3 · 샴푸대 2' },
  { id: 'launch', name: 'Rray 런칭쇼 특화매장', desc: '9 × 12m · 로고월 · 신제품 존 · 데미지닥터 · 힐링헤드스파' },
  { id: 'promo', name: '신제품 특화매장', desc: '소형 미용실 + 데미지닥터 존 · 간판 · LED' },
];

const baseShop = (w: number, d: number, h: number): Shop => ({
  w,
  d,
  h,
  doorX: w - 0.75,
  doorW: 0.9,
  floor: 'greyTile',
  walls: '#f3f1ed',
  ceiling: '#fafafa',
  fascia: '#2a2b2d',
});

/** 데미지닥터 존 세트: 오른쪽 벽에 바닥 표시 + 벽 그래픽 + 네온 + 큐브 LED + 진열장 + 레일 조명
 *  바닥 글씨 띠는 입구 쪽(rot 180) → 그 앞은 비워 둔다. 진열장은 벽 그래픽을 가리지 않게 존 바깥 옆에. */
export function damageDoctorZone(shop: Shop, cz = shop.d * 0.45): Item[] {
  const W = shop.w;
  const zw = Math.min(2.4, W * 0.3), zd = Math.min(3.0, shop.d * 0.3);
  // 존 앞쪽(입구 쪽 30%)은 비우고, 그 바로 뒤 한 줄에 LED 2대가 입구를 바라본다
  const front = cz - zd / 2 + zd * 0.36;
  // 벽 그래픽은 LED 뒤쪽(안쪽) 벽에 — LED가 가리지 않게
  const gw = Math.min(1.6, zd - 1.3);
  const gz = cz + zd / 2 - 0.2 - gw / 2;
  return [
    makeItem('zone', { name: '데미지닥터 존', x: W - zw / 2, z: cz, rot: 180, size: { w: zw, d: zd, h: 0.01 } }),
    makeItem('sheet', { name: '존 벽 그래픽', x: W - 0.005, z: gz, rot: 270, y: 0.15, size: { w: gw, d: 0.01, h: Math.min(1.85, gw * 1.1) } }),
    makeItem('neon', { name: '존 네온', x: W - 0.02, z: gz, rot: 270, y: Math.min(shop.h - 0.4, 2.15) }),
    makeItem('display', { name: '존 진열장', x: W - 0.175, z: cz + zd / 2 + 0.5, rot: 270, color: '#1d1e20' }),
    // 가로 LED 128×48cm(1280×480 영상) — 큐브 옆(통로 쪽)에서 입구를 바라봄
    makeItem('ledStand', { name: '가로 LED · 녹탄머리 복구전문', x: W - 1.55, z: front, rot: 180, image: brandOr('video-wide-repair.mp4', brandOr('product-damage-doctor.jpg', 'preset:damageDoctor')) }),
    // 큐브 LED — 벽 쪽 앞줄, DD 제품 영상
    makeItem('cube', { name: '큐브 LED · DD 제품', x: W - 0.45, z: front, image: brandOr('video-cube-dd.mp4', brandOr('product-damage-doctor.jpg', 'preset:damageDoctor')) }),
    makeItem('rail', { name: '존 레일 조명', x: W - 1.0, z: gz, rot: 90, size: { w: Math.min(1.8, gw + 0.4), d: 0.06, h: 0.12 } }),
  ];
}

export const HEALING = () => brandOr('poster-healing-head-spa.jpg', 'preset:healingSpa');
export const BACKBONE = () => brandOr('poster-backbone.jpg', 'preset:backbone');
export const LOGO = () => brandOr('logo-rray.png', undefined);
/** 'Rray Hair' 워드마크(로고의 글자로 Hair까지 조합한 이미지) — 없으면 undefined */
export const LOGO_HAIR = () => brandOr('logo-rray-hair.png', undefined);

/** 힐링헤드스파 세트: 안쪽 벽 모서리(x=0 쪽)에 파티션으로 나눈 방 + 베드 2 + 따뜻한 조명 */
export function healingSpaZone(shop: Shop, rw = Math.min(4.6, shop.w * 0.52), rd = Math.min(3.4, shop.d * 0.3)): Item[] {
  const D = shop.d;
  const door = 1.0; // 방 입구 폭
  const a1 = Math.min(1.3, (rw - door) * 0.4);
  const a2 = rw - door - a1;
  const warm = '#ffd8a8';
  const bedX = [rw * 0.24, rw * 0.58];
  return [
    makeItem('zone', { name: '헤드스파 바닥', x: rw / 2, z: D - rd / 2, rot: 180, size: { w: rw - 0.1, d: rd - 0.1, h: 0.01 }, color: '#CFCBBF', textColor: '#7a5b3c', text: 'HEALING HEAD SPA' }),
    makeItem('partition', { name: '헤드스파 파티션 (포스터)', x: a1 / 2, z: D - rd, rot: 180, size: { w: a1, d: 0.08, h: 2.2 }, image: HEALING() }),
    makeItem('partition', { name: '헤드스파 파티션 (로고)', x: a1 + door + (a2 - 0.06) / 2, z: D - rd, rot: 180, size: { w: a2 - 0.06, d: 0.08, h: 2.2 }, text: 'Healing Head Spa', logo: LOGO() }),
    makeItem('partition', { name: '헤드스파 옆 파티션', x: rw, z: D - rd / 2 + 0.02, rot: 90, size: { w: rd - 0.04, d: 0.08, h: 2.2 } }),
    ...bedX.map((x, i) => makeItem('spaBed', { name: `헤드스파 베드 ${i + 1}`, x, z: D - 1.06, rot: 180 })),
    makeItem('trolley', { name: '스파 왜건', x: Math.min(rw - 0.45, bedX[1] + 0.75), z: D - 0.4, color: '#c9a77f' }),
    ...bedX.map((x, i) => makeItem('pendant', { name: `스파 조명 ${i + 1}`, x, z: D - 1.7, lightColor: warm, color: '#c9a77f' })),
    (() => {
      // 벽 빌보드(가로로 긴 헤드스파 광고) — 없으면 세로 포스터
      const bb = brandOr('billboard-healing-head-spa.jpg', undefined);
      const w = Math.min(2.4, rw - 0.5);
      return bb
        ? makeItem('sheet', { name: '헤드스파 빌보드', x: (bedX[0] + bedX[1]) / 2, z: D - 0.005, rot: 180, y: 1.2, size: { w, d: 0.01, h: Math.round((w / 3.33) * 100) / 100 }, image: bb })
        : makeItem('sheet', { name: '헤드스파 벽 포스터', x: (bedX[0] + bedX[1]) / 2, z: D - 0.005, rot: 180, y: 0.95, size: { w: 1.0, d: 0.01, h: 1.4 }, image: HEALING() });
    })(),
    makeItem('neon', { name: '헤드스파 네온', x: 0.02, z: D - rd / 2, rot: 90, y: Math.min(shop.h - 0.5, 2.0), size: { w: 1.4, d: 0.04, h: 0.36 }, text: 'Healing Head Spa', textColor: '#ffcf8a', font: 'script' }),
  ];
}

export function template(id: TemplateId): { shop: Shop; items: Item[] } {
  if (id === 'launch') return launchTemplate();
  if (id === 'solo') {
    const shop = baseShop(3.6, 6.0, 2.7);
    shop.floor = 'naturalOak';
    return {
      shop,
      items: [
        makeItem('station', { x: 0.55, z: 3.0, rot: 90 }),
        makeItem('trolley', { x: 0.4, z: 4.0 }),
        makeItem('shampoo', { x: 1.2, z: 6.0 - 0.65, rot: 180 }),
        makeItem('counter', { x: 2.75, z: 1.9, rot: 270, size: { w: 1.0, d: 0.5, h: 1.05 } }),
        makeItem('sofa', { x: 1.05, z: 0.55, size: { w: 1.3, d: 0.65, h: 0.8 } }),
        makeItem('display', { x: 3.6 - 0.175, z: 3.6, rot: 270 }),
        makeItem('plant', { x: 3.25, z: 5.6 }),
        makeItem('pendant', { x: 2.75, z: 1.9 }),
        makeItem('poster', { x: 3.6 - 0.01, z: 4.7, rot: 270 }),
      ],
    };
  }
  const shop = baseShop(5.6, 8.4, 2.8);
  const items: Item[] = [
    makeItem('station', { x: 0.55, z: 2.6, rot: 90 }),
    makeItem('station', { x: 0.55, z: 3.8, rot: 90 }),
    makeItem('station', { x: 0.55, z: 5.0, rot: 90 }),
    makeItem('trolley', { x: 0.4, z: 6.0 }),
    makeItem('shampoo', { x: 1.3, z: 8.4 - 0.65, rot: 180 }),
    makeItem('shampoo', { x: 2.3, z: 8.4 - 0.65, rot: 180 }),
    makeItem('sofa', { x: 1.5, z: 0.55 }),
    makeItem('plant', { x: 0.35, z: 0.4 }),
    makeItem('rail', { x: 1.6, z: 3.8, rot: 90, size: { w: 3.0, d: 0.06, h: 0.12 } }),
    makeItem('ledLine', { x: 2.8, z: 6.5, rot: 90 }),
  ];
  if (id === 'small') {
    items.push(
      makeItem('counter', { x: 4.6, z: 1.9, rot: 270 }),
      makeItem('pendant', { x: 4.6, z: 1.9 }),
      makeItem('display', { x: 5.6 - 0.175, z: 4.2, rot: 270 }),
      makeItem('display', { x: 5.6 - 0.175, z: 5.0, rot: 270 }),
      makeItem('poster', { x: 5.6 - 0.01, z: 6.2, rot: 270 }),
      makeItem('sign', { x: 2.8 }),
    );
    return { shop, items };
  }
  // 신제품 특화매장
  shop.floor = 'lightTile';
  shop.accent = { wall: 'back', color: '#e9e3da' };
  items.push(
    makeItem('counter', { x: 4.6, z: 6.6, rot: 270 }),
    makeItem('pendant', { x: 4.6, z: 6.6 }),
    makeItem('ledPanel', { x: 5.6 - 0.03, z: 7.6, rot: 270, y: 1.45 }),
    ...damageDoctorZone(shop, 3.6).map((it) => ({ ...it, pkg: 'damage' as const })),
    makeItem('xbanner', { x: 4.3, z: 0.6, rot: 180 }), // 거리·입구 쪽을 보게
    makeItem('sheet', { name: '유리창 시트지', x: 2.2, z: 0.005, rot: 0, y: 0.05, size: { w: 1.6, d: 0.01, h: 0.9 }, image: 'preset:newProduct' }),
    makeItem('sign', { x: 2.8, text: 'HAIR STUDIO', sub: 'DAMAGE DOCTOR 특화매장' }),
    makeItem('projSign', { x: 5.6 - 0.3, rot: 90 }),
  );
  return { shop, items };
}

/** Rray 런칭쇼 특화매장: 처음엔 평범한 미용실 → 패키지 버튼으로 외관·카운터·신제품·데미지닥터·헤드스파를 입힌다 */
function launchTemplate(): { shop: Shop; items: Item[] } {
  const W = 9.0, D = 12.0;
  const shop = { ...baseShop(W, D, 3.0), doorX: W - 1.1, doorW: 1.2, floor: 'lightTile' as FloorFinishId, walls: '#f3f1ed', fascia: PLAIN_FASCIA };
  const items: Item[] = [
    // 대기
    makeItem('sofa', { x: 4.4, z: 0.55 }),
    makeItem('plant', { x: 0.4, z: 0.45 }),
    makeItem('plant', { x: W - 0.4, z: 1.9 }),
    // 카운터
    makeItem('counter', { x: W - 1.2, z: 3.0, rot: 270, size: { w: 1.5, d: 0.55, h: 1.05 } }),
    makeItem('pendant', { x: W - 1.2, z: 3.0 }),
    // 시술 스테이션
    ...[3.0, 4.2, 5.4, 6.6].map((z) => makeItem('station', { x: 0.55, z, rot: 90 })),
    makeItem('trolley', { x: 0.35, z: 7.6 }),
    makeItem('rail', { x: 1.7, z: 4.8, rot: 90, size: { w: 4.2, d: 0.06, h: 0.12 } }),
    // 샴푸
    ...[6.0, 7.0, 8.0].map((x) => makeItem('shampoo', { x, z: D - 0.65, rot: 180 })),
    makeItem('ledLine', { x: 7.0, z: D - 1.4, size: { w: 2.4, d: 0.05, h: 0.04 } }),
  ];
  return { shop, items };
}

/** 패키지를 넣기 전 외관 간판 띠 색 */
export const PLAIN_FASCIA = '#3a3b3e';

export const defaultProject = (): Project => {
  const t = template('launch');
  return { name: 'Rray 특화매장 시안', template: 'launch', shop: t.shop, items: t.items, night: false };
};
