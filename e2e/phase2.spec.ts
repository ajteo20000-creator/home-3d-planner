import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string) => page.screenshot({ path: `screenshots/phase-2/${test.info().project.name}-${name}.png` });
const isMobile = () => test.info().project.name === 'mobile';

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type It = any;
const read = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('home3d:v1') || '{}').design?.items ?? []);
/** 자동저장(디바운스)이 반영될 때까지 기다렸다가 목록을 돌려준다 */
async function items(page: Page, until: (l: It[]) => boolean = () => true) {
  let last: It[] = [];
  await expect.poll(async () => until((last = await read(page))), { timeout: 15_000 }).toBe(true);
  return last;
}

async function openCatalog(page: Page) {
  if (isMobile()) await page.getByRole('button', { name: /가구/ }).last().click();
}

test('가구 추가 → 이동 → 회전 → 삭제, 직접 입력, 경고', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('canvas').waitFor();
  await page.waitForTimeout(1500);

  // 추가: 2인 소파
  await openCatalog(page);
  await page.locator('[data-catalog="sofa-2"]').click();
  await expect(page.getByTestId('size-label')).toHaveText('150×85×80');
  let list = await items(page, (l) => l.length === 1);
  const before = { x: list[0].x, z: list[0].z };
  await page.waitForTimeout(800);
  await shot(page, '1-added');

  // 3D 드래그: 화면 가운데에 놓였으므로 가운데를 잡고 끈다
  const pos = await page.evaluate((id) => (window as unknown as { __home3d: { itemScreen: (id: string) => { x: number; y: number } } }).__home3d.itemScreen(id), list[0].id);
  const cx = pos.x, cy = pos.y;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(cx - i * 6, cy + i * 4);
  await page.mouse.up();
  list = await items(page, (l) => Math.hypot(l[0].x - before.x, l[0].z - before.z) > 0.05);

  // 회전 90°
  if (isMobile()) await page.getByRole('button', { name: '90도 회전' }).click();
  else await page.getByRole('button', { name: '오른쪽으로 90도' }).click();
  list = await items(page, (l) => l[0].rotationDeg === 90);

  // 되돌리기 → 회전 취소
  await page.getByRole('button', { name: '되돌리기' }).click();
  list = await items(page, (l) => l[0].rotationDeg === 0);

  // 삭제
  if (isMobile()) await page.getByRole('button', { name: '삭제' }).click();
  else await page.getByTestId('inspector').getByRole('button', { name: '삭제' }).click();
  await items(page, (l) => l.length === 0);

  // 사려는 물건 직접 입력
  await openCatalog(page);
  await page.getByRole('button', { name: /사려는 물건 직접 입력/ }).click();
  await page.locator('[data-custom="이름"]').fill('이케아 서랍장');
  await page.locator('[data-custom="가로 W"]').fill('80');
  await page.locator('[data-custom="세로 D"]').fill('40');
  await page.locator('[data-custom="높이 H"]').fill('120');
  await page.getByRole('button', { name: '배치해 보기' }).click();
  await expect(page.getByTestId('size-label')).toHaveText('80×40×120');
  await items(page, (l) => l[0]?.name === '이케아 서랍장');

  // 경고: 높이 260으로 바꾸면 천장 초과(복층 아래면 2.30, 오픈 공간이면 3.60 → 400으로 확실히)
  if (isMobile()) await page.getByRole('button', { name: '상세' }).click();
  const h = page.locator('[data-size="높이 H"]');
  await h.fill('400');
  await h.press('Enter');
  await expect(page.getByText(/천장보다 \d+cm 높아요/).first()).toBeVisible();
  await shot(page, '2-ceiling-warning');

  expect(errors).toEqual([]);
});

// 스크린샷용 예시 배치 (스타터 레이아웃은 Phase 4)
const SEED = [
  { id: 's1', catalogId: 'sofa-2', name: '2인 소파', level: 'ground', x: 0.425, z: 3.6, rotationDeg: 90, size: { w: 1.5, d: 0.85, h: 0.8 }, colors: { fabric: '#cfc6b8', body: '#c8a27a' }, owned: true },
  { id: 's2', catalogId: 'table-living', name: '거실 테이블', level: 'ground', x: 1.45, z: 3.6, rotationDeg: 90, size: { w: 1.0, d: 0.5, h: 0.4 }, colors: { body: '#c8a27a' }, owned: false },
  { id: 's3', catalogId: 'tv-stand', name: '거실장', level: 'ground', x: 2.42, z: 3.6, rotationDeg: 270, size: { w: 1.4, d: 0.4, h: 0.45 }, colors: { body: '#c8a27a' }, owned: false },
  { id: 's4', catalogId: 'tv-43', name: 'TV 43"', level: 'ground', x: 2.47, z: 3.6, y: 0.45, rotationDeg: 270, size: { w: 0.97, d: 0.2, h: 0.62 }, colors: { body: '#2c2d2f' }, owned: true },
  { id: 's5', catalogId: 'table-round', name: '원형 식탁', level: 'ground', x: 1.0, z: 5.05, rotationDeg: 0, size: { w: 0.75, d: 0.75, h: 0.72 }, colors: { body: '#d6b48c' }, owned: false },
  { id: 's6', catalogId: 'chair-dining', name: '식탁 의자', level: 'ground', x: 0.3, z: 5.05, rotationDeg: 90, size: { w: 0.45, d: 0.5, h: 0.8 }, colors: { body: '#d6b48c' }, owned: false },
  { id: 's7', catalogId: 'chair-dining', name: '식탁 의자', level: 'ground', x: 1.7, z: 5.05, rotationDeg: 270, size: { w: 0.45, d: 0.5, h: 0.8 }, colors: { body: '#d6b48c' }, owned: false },
  { id: 's8', catalogId: 'floor-lamp', name: '플로어 스탠드', level: 'ground', x: 0.25, z: 2.62, rotationDeg: 0, size: { w: 0.35, d: 0.35, h: 1.6 }, colors: { body: '#2c2d2f', fabric: '#f3ece0' }, owned: false },
  { id: 's9', catalogId: 'mattress-queen', name: '매트리스 퀸', level: 'loft', x: 1.78, z: 1.37, rotationDeg: 90, size: { w: 1.5, d: 2.0, h: 0.25 }, colors: { fabric: '#e9e2d6', body: '#d6b48c' }, owned: false, options: { frame: 'none', topper: false } },
  { id: 's10', catalogId: 'nightstand', name: '협탁', level: 'loft', x: 3.1, z: 0.85, rotationDeg: 0, size: { w: 0.4, d: 0.35, h: 0.5 }, colors: { body: '#d6b48c' }, owned: false },
];

test('예시 배치: 3D·2D 보기, 경고 0개', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.evaluate((items) => {
    localStorage.setItem('home3d:v1', JSON.stringify({ schemaVersion: 2, floorplan: {}, confirmed: {}, design: { id: 'd', name: '예시', items, createdAt: '', updatedAt: '' } }));
  }, SEED);
  await page.reload();
  await page.locator('canvas').waitFor();
  await page.waitForTimeout(2500);
  // 경고 0개
  if (!isMobile()) await expect(page.getByTestId('checks-badge')).toContainText('✓');
  await shot(page, '3-layout-3d');

  // 1층만 + 소파 선택 → 거리 라벨
  if (isMobile()) await page.getByRole('button', { name: /보기/ }).last().click();
  await page.getByRole('radio', { name: '1층만' }).click();
  if (isMobile()) await page.getByRole('button', { name: '닫기' }).click();
  await page.getByRole('radio', { name: '2D 평면' }).first().click();
  await page.locator('[data-item="s1"]').click();
  await expect(page.getByTestId('size-label-2d')).toHaveText('150×85×80');
  await shot(page, '4-layout-2d');

  // 2D에서 드래그
  const r = (await page.locator('[data-item="s5"] rect').boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(r.x + r.width / 2 + i * 3, r.y + r.height / 2 - i * 3);
  await page.mouse.up();
  await items(page, (l) => {
    const t = l.find((i: It) => i.id === 's5');
    return !!t && Math.hypot(t.x - 1.0, t.z - 5.05) > 0.02;
  });

  // 3D로 돌아와 소파 선택 화면
  await page.getByRole('radio', { name: '3D' }).first().click();
  await page.waitForTimeout(1500);
  await shot(page, '5-ground-3d');
  expect(errors).toEqual([]);
});
