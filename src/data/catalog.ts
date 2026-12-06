// 가구 카탈로그 (SPEC 6장). 기본 치수는 m. 모든 항목은 크기를 바꿀 수 있다.
export type Mount = 'floor' | 'wall' | 'surface' | 'ceiling';

export interface CatalogItem {
  id: string;
  category: string;
  name: string;
  defaultSize: { w: number; d: number; h: number };
  mount: Mount;
  resizable: boolean;
  colorSlots: string[]; // 'body' | 'fabric' | 'metal'
  defaultColors: Record<string, string>;
  tags: string[];
  model: string; // 파라메트릭 모델 컴포넌트 키
  isLight?: boolean;
  /** 매트리스 등: 프레임·토퍼 옵션 사용 */
  bedOptions?: boolean;
  /** 벽 부착형: 바닥에서 기본 높이(m) */
  defaultY?: number;
  /** 처음 놓을 위치: 'window' = 창 가운데 */
  defaultAt?: 'window';
}

export const SLOT_LABEL: Record<string, string> = { body: '본체', fabric: '패브릭', metal: '금속·다리' };
export const MOUNT_LABEL: Record<Mount, string> = { floor: '바닥', wall: '벽 부착', surface: '올려놓기', ceiling: '천장' };

export const CATEGORIES = ['침대·수면', '소파·좌식', '테이블', '책상·의자', '수납', '가전·IT', '조명', '러그·커튼·식물', '벽 부착'] as const;

const WOOD = '#c8a27a';
const WHITE = '#f2f0ec';
const OAK = '#d6b48c';
const FABRIC = '#cfc6b8';
const GRAY = '#9a9d9f';
const BLACK = '#2c2d2f';

const c = (
  id: string,
  category: (typeof CATEGORIES)[number],
  name: string,
  cm: [number, number, number],
  model: string,
  defaultColors: Record<string, string>,
  extra: Partial<CatalogItem> = {},
): CatalogItem => ({
  id,
  category,
  name,
  defaultSize: { w: cm[0] / 100, d: cm[1] / 100, h: cm[2] / 100 },
  mount: 'floor',
  resizable: true,
  colorSlots: Object.keys(defaultColors),
  defaultColors,
  tags: [],
  model,
  ...extra,
});

const bed = { fabric: '#f4f1ec', body: OAK };

export const CATALOG: CatalogItem[] = [
  c('mattress-single', '침대·수면', '매트리스 싱글', [100, 200, 25], 'bed', bed, { bedOptions: true, tags: ['침대'] }),
  c('mattress-ss', '침대·수면', '매트리스 슈퍼싱글', [110, 200, 25], 'bed', bed, { bedOptions: true, tags: ['침대'] }),
  c('mattress-queen', '침대·수면', '매트리스 퀸', [150, 200, 25], 'bed', bed, { bedOptions: true, tags: ['침대'] }),
  c('mattress-king', '침대·수면', '매트리스 킹', [160, 200, 25], 'bed', bed, { bedOptions: true, tags: ['침대'] }),
  c('topper', '침대·수면', '토퍼 8cm', [110, 200, 8], 'cushion', { fabric: '#efeae2' }, { tags: ['침대'] }),
  c('nightstand', '침대·수면', '협탁', [40, 35, 50], 'chest', { body: OAK }),

  c('sofa-1', '소파·좌식', '1인 소파', [80, 80, 75], 'sofa', { fabric: FABRIC, body: WOOD }),
  c('sofa-2', '소파·좌식', '2인 소파', [150, 85, 80], 'sofa', { fabric: FABRIC, body: WOOD }),
  c('sofa-3', '소파·좌식', '3인 소파', [200, 90, 80], 'sofa', { fabric: FABRIC, body: WOOD }),
  c('sofabed', '소파·좌식', '소파베드', [190, 90, 85], 'sofa', { fabric: '#b9b2a6', body: BLACK }),
  c('beanbag', '소파·좌식', '빈백', [90, 90, 70], 'beanbag', { fabric: '#c9b79c' }),
  c('floor-cushion', '소파·좌식', '방석', [50, 50, 10], 'cushion', { fabric: '#d8cfc2' }),

  c('table-round', '테이블', '원형 식탁 Ø75', [75, 75, 72], 'tableRound', { body: OAK }),
  c('table-2p', '테이블', '2인 식탁', [80, 60, 72], 'table', { body: OAK }),
  c('table-folding', '테이블', '접이식 테이블', [80, 50, 72], 'table', { body: WHITE, metal: GRAY }),
  c('table-low', '테이블', '좌식 테이블', [80, 50, 35], 'table', { body: OAK }),
  c('table-living', '테이블', '거실 테이블', [100, 50, 40], 'table', { body: WOOD }),
  c('table-side', '테이블', '사이드 테이블 Ø40', [40, 40, 50], 'tableRound', { body: WHITE }),

  c('desk-120', '책상·의자', '책상 120', [120, 60, 73], 'desk', { body: OAK, metal: BLACK }),
  c('desk-140', '책상·의자', '책상 140', [140, 70, 73], 'desk', { body: OAK, metal: BLACK }),
  c('chair-desk', '책상·의자', '데스크 의자', [60, 60, 100], 'officeChair', { fabric: '#3a3c3f', metal: BLACK }),
  c('chair-gaming', '책상·의자', '게이밍 의자', [70, 70, 130], 'officeChair', { fabric: '#2b2c2e', metal: BLACK }),
  c('chair-dining', '책상·의자', '식탁 의자', [45, 50, 80], 'chair', { body: OAK }),
  c('stool', '책상·의자', '스툴 Ø35', [35, 35, 45], 'stool', { body: OAK }),

  c('chest', '수납', '서랍장', [80, 45, 100], 'chest', { body: WHITE }),
  c('chest-low', '수납', '낮은 서랍장', [100, 45, 60], 'chest', { body: WHITE }),
  c('shelf-3', '수납', '3단 책장', [80, 30, 110], 'shelf', { body: OAK }),
  c('shelf-5', '수납', '5단 책장', [80, 30, 180], 'shelf', { body: OAK }),
  c('hanger', '수납', '오픈 행거', [100, 45, 170], 'hanger', { metal: BLACK, fabric: '#d5cdc0' }),
  c('wardrobe', '수납', '옷장', [100, 60, 200], 'wardrobe', { body: WHITE }),
  c('shoe-cabinet', '수납', '신발장', [80, 35, 110], 'wardrobe', { body: WHITE }),
  c('tv-stand', '수납', '거실장', [140, 40, 45], 'lowCabinet', { body: WOOD }),
  c('storage-box', '수납', '수납박스', [40, 30, 25], 'box', { body: '#e6e1d8' }),

  c('tv-43', '가전·IT', 'TV 43" (스탠드)', [97, 20, 62], 'tv', { body: BLACK }, { mount: 'surface' }),
  c('tv-55', '가전·IT', 'TV 55" (스탠드)', [123, 25, 76], 'tv', { body: BLACK }, { mount: 'surface' }),
  c('monitor-27', '가전·IT', '모니터 27"', [61, 20, 45], 'monitor', { body: BLACK }, { mount: 'surface' }),
  c('pc', '가전·IT', 'PC 본체', [20, 45, 45], 'box', { body: BLACK }),
  c('air-purifier', '가전·IT', '공기청정기', [30, 30, 60], 'purifier', { body: '#f4f4f2' }),
  c('circulator', '가전·IT', '서큘레이터', [35, 35, 80], 'circulator', { body: '#f4f4f2' }),
  c('drying-rack', '가전·IT', '빨래건조대(펼침)', [150, 55, 100], 'dryingRack', { metal: '#d9dbdd' }),

  c('floor-lamp', '조명', '플로어 스탠드', [35, 35, 160], 'floorLamp', { body: BLACK, fabric: '#f3ece0' }, { isLight: true }),
  c('table-lamp', '조명', '테이블 램프', [25, 25, 45], 'tableLamp', { body: '#d8c8b0', fabric: '#f3ece0' }, { isLight: true, mount: 'surface' }),
  c('pendant', '조명', '펜던트 조명', [35, 35, 60], 'pendant', { body: BLACK }, { isLight: true, mount: 'ceiling' }),
  c('led-bar', '조명', '간접 LED 바', [100, 3, 3], 'ledBar', { body: '#f4f4f2' }, { isLight: true, mount: 'wall', defaultY: 2.0 }),

  c('rug-rect', '러그·커튼·식물', '러그 160×230', [160, 230, 1], 'rug', { fabric: '#d8cbb5' }, { tags: ['soft', 'rug'] }),
  c('rug-small', '러그·커튼·식물', '러그 120×180', [120, 180, 1], 'rug', { fabric: '#d8cbb5' }, { tags: ['soft', 'rug'] }),
  c('rug-round', '러그·커튼·식물', '원형 러그 Ø120', [120, 120, 1], 'rugRound', { fabric: '#d8cbb5' }, { tags: ['soft', 'rug'] }),
  c('curtain', '러그·커튼·식물', '커튼 (창 폭)', [240, 12, 280], 'curtain', { fabric: '#ece4d7' }, { mount: 'wall', defaultY: 0.02, defaultAt: 'window', tags: ['soft', 'curtain'] }),
  c('plant-large', '러그·커튼·식물', '큰 화분 (몬스테라)', [50, 50, 130], 'plant', { body: '#e8e2d8' }),
  c('plant-mid', '러그·커튼·식물', '중간 화분', [35, 35, 75], 'plant', { body: '#e8e2d8' }),
  c('plant-small', '러그·커튼·식물', '작은 화분 (올려놓기)', [16, 16, 28], 'plant', { body: '#e8e2d8' }, { mount: 'surface' }),

  c('tv-wall-55', '벽 부착', '벽걸이 TV 55"', [123, 5, 71], 'wallTv', { body: BLACK }, { mount: 'wall', defaultY: 0.9 }),
  c('wall-shelf', '벽 부착', '벽 선반', [80, 20, 4], 'wallShelf', { body: OAK }, { mount: 'wall', defaultY: 1.5 }),
  c('frame-large', '벽 부착', '액자 50×70', [50, 3, 70], 'frame', { body: BLACK }, { mount: 'wall', defaultY: 1.3 }),
  c('frame-small', '벽 부착', '액자 30×40', [30, 3, 40], 'frame', { body: OAK }, { mount: 'wall', defaultY: 1.4 }),
  c('mirror', '벽 부착', '전신 거울', [50, 3, 150], 'mirror', { body: OAK }, { mount: 'wall', defaultY: 0.3 }),
];

/** 직접 입력한 물건(박스) */
export const CUSTOM_ID = 'custom-box';
export const CUSTOM_ITEM: CatalogItem = c(CUSTOM_ID, '수납', '직접 입력', [50, 50, 50], 'custom', { body: '#d9d4cb' });

/** 사진으로 만든 물건 (오늘의집 등에서 받은 사진 + 치수) */
export const PHOTO_ID = 'photo-item';
export const PHOTO_ITEM: CatalogItem = c(PHOTO_ID, '수납', '사진 물건', [60, 40, 80], 'photo', {});

export const catalogById = (id: string): CatalogItem =>
  id === CUSTOM_ID ? CUSTOM_ITEM : id === PHOTO_ID ? PHOTO_ITEM : CATALOG.find((i) => i.id === id) ?? CUSTOM_ITEM;

export const isSoft = (cat: CatalogItem) => cat.tags.includes('soft');

/** 매트리스 높이 = 매트리스 25 + 프레임 + 토퍼 */
export const FRAME_ADD = { none: 0, low: 0.1, normal: 0.35 } as const;
export type FrameOption = keyof typeof FRAME_ADD;
export const FRAME_LABEL: Record<FrameOption, string> = { none: '없음(바닥)', low: '저상 +10', normal: '일반 +35' };
