// Rray 패키지: 버튼 하나로 매장에 브랜딩 묶음을 넣고 빼기 + 발표 모드 단계
import { BACKBONE, BRAND, damageDoctorZone, healingSpaZone, HEALING, LOGO, LOGO_HAIR, makeItem, PLAIN_FASCIA, type Item, type PkgId, type Project, type Shop, type Spot } from './data';
import { brandOr } from './brand';
import { glassPanes, glassTop, place } from './place';

export interface PackageDef {
  id: PkgId;
  name: string;
  desc: string;
  /** 새로 넣을 물건(매장 크기·지금 물건 기준으로 자리 계산) */
  items: (shop: Shop, items: Item[]) => Item[];
  /** 기존 물건 손보기(예: 카운터 앞면 로고) */
  patch?: (items: Item[], on: boolean) => Item[];
  shop?: { on: Partial<Shop>; off: Partial<Shop> };
  /** 디자인을 바꾸면 올린다 → 저장된 매장에서 이 패키지만 새 디자인으로 다시 세팅 */
  rev?: number;
}

/** 기본(패키지가 아닌) 카운터 */
const baseCounter = (items: Item[]) => items.find((i) => i.kind === 'counter' && !i.pkg);

/** 패키지 디자인을 바꾸면 올린다 → 저장된 매장도 열 때 새 디자인으로 바뀜 */
export const PKG_REV = 3;
/** 패키지별 디자인 버전(저장본에 같이 적어 둔다) */
export const PKG_REVS = (): Record<string, number> => Object.fromEntries(PACKAGES.map((d) => [d.id, d.rev ?? 1]));

/** 유리 시트지 2장: 출입문에서 먼 통창 두 칸에 하나씩 꽉 차게, 5% 비침(사용자 지정) */
function glassSheets(s: Shop): Item[] {
  // 밖에서 보면 왼쪽부터 큰 통창 1~5번(문 옆부터) → 2번 BACKBONE, 4번 헤드스파 (사용자 배치)
  const big = glassPanes(s)
    .filter((p) => p.x1 < s.doorX)
    .sort((a, b) => b.x0 - a.x0);
  const pick = big.length >= 4 ? [big[1], big[3]] : big.slice(0, 2);
  const panes = pick.filter(Boolean);
  const gt = glassTop(s);
  return panes.map((p, i) =>
    makeItem('sheet', {
      name: i === 0 ? '유리 시트지 BACKBONE' : '유리 시트지 헤드스파',
      x: (p.x0 + p.x1) / 2,
      z: 0.005,
      y: 0.05,
      size: { w: p.x1 - p.x0, d: 0.01, h: gt - 0.1 },
      image: i === 0 ? brandOr('poster-backbone-glass.jpg', BACKBONE()) : brandOr('poster-healing-head-spa-glass.jpg', HEALING()),
      see: 0.05,
    }),
  );
}

/** 간판 매장명: 'Rray Hair' 워드마크 이미지(로고 글꼴 그대로). 없으면 로고 + 글자 */
const shopName = () => {
  const wm = LOGO_HAIR();
  return wm ? { logo: wm, text: '' } : { logo: LOGO(), text: 'Rray HAIR' };
};

export const PACKAGES: PackageDef[] = [
  {
    id: 'facade',
    rev: 5,
    name: '외관·간판',
    desc: '로고 간판 · 돌출 간판 · 유리 시트지 · X배너',
    items: (s) => [
      makeItem('sign', { x: s.w / 2, size: { w: Math.min(4.2, s.w * 0.6), d: 0.15, h: 0.7 }, color: '#ffffff', textColor: '#1d1e20', small: '알레이', sub: '극손상모 복구 특화매장', ...shopName() }),
      makeItem('projSign', { x: 0.35, color: '#ffffff', textColor: '#1d1e20', ...shopName() }),
      ...glassSheets(s),
      makeItem('xbanner', { name: '입구 X배너', x: Math.max(0.6, s.doorX - s.doorW / 2 - 0.6), z: 0.7, rot: 180, image: BACKBONE() }),
    ],
    shop: { on: { fascia: BRAND.deep }, off: { fascia: PLAIN_FASCIA } },
  },
  {
    id: 'counter',
    name: '카운터·복구 안내',
    desc: '카운터 뒤 극손상모 복구 안내 포스터 2장 + 카운터 앞 로고',
    items: (s, items) => {
      const c = baseCounter(items);
      const z = c ? c.z : Math.min(3, s.d * 0.25);
      // 포스터 2:3 비율, 카운터 위로 띄워 나란히
      const pw = 0.8, ph = 1.2, gap = 0.16;
      const poster = (name: string, dz: number, image: string) =>
        makeItem('poster', { name, x: s.w - 0.02, z: z + dz, rot: 270, y: 1.12, size: { w: pw, d: 0.03, h: ph }, color: '#b89a6a', image });
      return [poster('복구 안내 포스터 1', -(pw + gap) / 2, 'preset:repairA'), poster('복구 안내 포스터 2', (pw + gap) / 2, 'preset:repairB')];
    },
    patch: (items, on) => items.map((it) => (it.kind === 'counter' && !it.pkg ? { ...it, logo: on ? LOGO() : undefined } : it)),
  },
  {
    id: 'launch',
    rev: 2,
    name: '신제품 런칭 존',
    desc: 'DD 신제품 큐브 LED · BB 제품·BACKBONE X배너 · 진열장 · 레일',
    items: (s) => {
      // 바닥 글씨 띠는 입구 쪽(rot 180) → 앞 30%는 비우고 물건은 안쪽에
      const cx = s.w / 2 - 0.1, cz = s.d * 0.375, zs = Math.min(3.0, s.w * 0.34);
      const back = cz + zs * 0.18;
      return [
        makeItem('zone', { name: '신제품 런칭 존', x: cx, z: cz, rot: 180, size: { w: zs, d: zs, h: 0.01 }, text: 'NEW LAUNCH · Rray' }),
        makeItem('cube', { name: '런칭 큐브 LED (DD 신제품)', x: cx, z: back - 0.1, image: brandOr('product-dd-square.jpg', brandOr('product-damage-doctor.jpg', 'preset:newProduct')) }),
        makeItem('xbanner', { name: '런칭 X배너 BACKBONE', x: cx - zs * 0.32, z: back, rot: 180, image: BACKBONE() }),
        makeItem('xbanner', { name: '런칭 X배너 BB 제품', x: cx + zs * 0.32, z: back, rot: 180, image: brandOr('banner-bb-professional.jpg', 'preset:newProduct') }),
        makeItem('display', { name: '런칭 진열장', x: cx, z: cz + zs / 2 - 0.3, rot: 180, color: '#ffffff' }),
        makeItem('rail', { name: '런칭 레일 조명', x: cx, z: back, size: { w: Math.min(2.0, zs), d: 0.06, h: 0.12 } }),
        makeItem('ledPanel', { name: '샴푸 LED 전광판 (Shining CC)', x: s.w * 0.78, z: s.d - 0.03, rot: 180, y: 1.55, image: brandOr('product-shining-cc.jpg', 'preset:promo') }),
      ];
    },
  },
  {
    id: 'damage',
    rev: 2,
    name: '데미지닥터 존',
    desc: '큐브 LED · 가로 LED(영상) · 벽 그래픽 · 네온 · 진열장 · 레일 조명',
    items: (s) => damageDoctorZone(s, s.d * 0.575),
  },
  {
    id: 'spa',
    name: 'Healing Head Spa',
    desc: '파티션 방 · 스파 베드 2 · 따뜻한 조명 · 포스터 · 네온',
    items: (s) => healingSpaZone(s),
  },
];

export const pkgDef = (id: PkgId) => PACKAGES.find((p) => p.id === id)!;
export const hasPkg = (items: Item[], id: PkgId) => items.some((i) => i.pkg === id);

/** 패키지 물건을 만들고 매장 규칙대로 자리 맞춤 */
export function buildPkg(id: PkgId, shop: Shop, items: Item[]): Item[] {
  return pkgDef(id)
    .items(shop, items)
    .map((it) => place({ ...it, pkg: id }, it.x, it.z, shop, false));
}

/** 패키지 넣기/빼기 */
export function setPkg(project: Project, id: PkgId, on: boolean): Project {
  const def = pkgDef(id);
  let items = project.items.filter((i) => i.pkg !== id);
  if (on) items = [...items, ...buildPkg(id, project.shop, project.items)];
  if (def.patch) items = def.patch(items, on);
  const shop = def.shop ? { ...project.shop, ...(on ? def.shop.on : def.shop.off) } : project.shop;
  return { ...project, items, shop };
}

// 발표 모드: 아직 매장에 안 넣은 패키지는 미리 만들어 둔 것을 쓴다(같은 id 유지 → 튀어나오는 효과 한 번만)
const cache = new Map<string, Item[]>();
function cachedPkg(id: PkgId, project: Project): Item[] {
  const s = project.shop;
  const key = `${id}:${s.w}:${s.d}:${s.h}:${s.doorX}`;
  let v = cache.get(key);
  if (!v) cache.set(key, (v = buildPkg(id, s, project.items)));
  return v;
}

/** 발표 모드에서 보여 줄 매장: 공개된 패키지만 */
export function presentView(project: Project, revealed: Set<PkgId>): { shop: Shop; items: Item[] } {
  let items = project.items.filter((i) => !i.pkg || revealed.has(i.pkg));
  let shop = project.shop;
  for (const def of PACKAGES) {
    const on = revealed.has(def.id);
    if (on && !hasPkg(project.items, def.id)) items = [...items, ...cachedPkg(def.id, project)];
    if (def.patch) items = def.patch(items, on);
    if (def.shop) shop = { ...shop, ...(on ? def.shop.on : def.shop.off) };
  }
  return { shop, items };
}

/** 발표 모드 단계: 평범한 매장 → 패키지를 하나씩 입히며 업그레이드 → 완성 */
export function tourSteps(shop: Shop): Spot[] {
  const { w: W, d: D, h: H } = shop;
  const rw = Math.min(4.6, W * 0.52);
  const cz = Math.min(3, D * 0.25);
  return [
    { title: '지금 매장', caption: '평범한 미용실입니다. 여기에 Rray를 하나씩 입혀 볼게요', view: 'overview' },
    { pkg: 'facade', title: '외관 · 간판', caption: '로고 간판 · 돌출 간판 · 유리 시트지 — 지나가는 고객에게 첫인상부터 Rray를', view: 'front' },
    { pkg: 'counter', title: '입구 · 카운터', caption: '카운터 뒤 복구 안내 포스터 2장 — 상담 전에 매장의 전문성을 먼저 보여 줍니다', pos: [W * 0.3, 1.65, Math.min(0.9, D * 0.1)], target: [W - 0.2, 1.3, cz] },
    { pkg: 'launch', title: '신제품 런칭 존', caption: 'DD 신제품 큐브 LED · BB 제품 X배너 · 진열장으로 신제품과 BACKBONE 시술을 한눈에 보여 드립니다', pos: [W * 0.21, 1.75, D * 0.133], target: [W / 2 + 0.2, 1.0, D * 0.4] },
    { pkg: 'damage', title: '데미지닥터 존', caption: '큐브 LED와 가로 LED에 DD 영상이 돌아가는 손상모 케어 존', pos: [W - 2.6, 1.75, D * 0.575 - 3.6], target: [W - 1.0, 1.05, D * 0.575 + 0.3] },
    { pkg: 'spa', title: 'Healing Head Spa', caption: '파티션으로 나눈 조용한 헤드스파 공간 · 따뜻한 조명과 Rray 연구소 감성', pos: [rw * 0.78, H + 0.9, Math.max(0.6, D - 6.6)], target: [rw * 0.5, 0.7, D - 1.8] },
    { title: 'Rray 특화매장 완성', caption: 'Rray가 특화매장 인테리어를 3D로 먼저 보여 드리고 함께 완성합니다', view: 'overview' },
  ];
}

/** 패키지를 켰을 때 카메라가 날아갈 장면 */
export const stepOf = (shop: Shop, id: PkgId) => tourSteps(shop).find((s) => s.pkg === id)!;
