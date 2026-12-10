// 미용실 3D 시안 (/salon/)
import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string) => page.screenshot({ path: `screenshots/salon/${test.info().project.name}-${name}.png` });
const isMobile = () => test.info().project.name === 'mobile';
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('salon3d:v1') || '{}').project);

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function fresh(page: Page) {
  await page.goto('salon/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('[data-testid="salon-canvas"] canvas').waitFor();
  await page.waitForTimeout(3000);
}

async function openPanel(page: Page, id: 'add' | 'item' | 'shop') {
  if (isMobile()) {
    if (!(await page.getByTestId('sheet').isVisible()) || !(await page.getByTestId(id === 'add' ? 'catalog' : id === 'shop' ? 'shop-panel' : 'inspector').isVisible()))
      await page.getByTestId(`mtab-${id}`).click();
  } else await page.getByTestId(`tab-${id}`).click();
}

test('특화매장 템플릿: 외관·내부·야간 보기', async ({ page }) => {
  const errors = watchErrors(page);
  await fresh(page);
  await shot(page, '1-overview');
  await page.getByTestId('cam-front').click();
  await page.waitForTimeout(1500);
  await shot(page, '2-front');
  await page.getByTestId('cam-inside').click();
  await page.waitForTimeout(1500);
  await shot(page, '3-inside');
  await page.getByTestId('cam-top').click();
  await page.waitForTimeout(1500);
  await shot(page, '4-top');
  await page.getByTestId('cam-front').click();
  await page.getByTestId('night-toggle').click();
  await page.waitForTimeout(2500);
  await shot(page, '5-night-front');
  await expect.poll(async () => (await saved(page))?.night).toBe(true);
  expect(errors).toEqual([]);
});

test('물건 추가 → 설정 → 끌어 옮기기 → 되돌리기', async ({ page }) => {
  const errors = watchErrors(page);
  await fresh(page);
  await page.getByTestId('cam-top').click();
  await openPanel(page, 'add');
  await page.getByTestId('add-cube').click();
  await expect(page.getByTestId('inspector')).toBeVisible();
  const before = (await saved(page))?.items?.length ?? 0;
  await expect.poll(async () => (await saved(page)).items.length).toBeGreaterThan(before - 1);
  const items = (await saved(page)).items;
  const cube = items[items.length - 1];
  expect(cube.kind).toBe('cube');

  // 크기 입력
  await page.getByTestId('size-h').fill('190');
  await page.getByTestId('size-h').press('Enter');
  await expect.poll(async () => (await saved(page)).items.find((i: { id: string }) => i.id === cube.id).size.h).toBeCloseTo(1.9);

  // 3D에서 끌기
  if (isMobile()) await page.getByRole('button', { name: '닫기' }).click();
  await page.waitForTimeout(800);
  const p = await page.evaluate((id) => (window as unknown as { __salon: { itemScreen: (id: string) => { x: number; y: number } } }).__salon.itemScreen(id), cube.id);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(p.x + k * 6, p.y + k * 5);
  await page.mouse.up();
  await expect
    .poll(async () => {
      const c = (await saved(page)).items.find((i: { id: string }) => i.id === cube.id);
      return Math.hypot(c.x - cube.x, c.z - cube.z);
    })
    .toBeGreaterThan(0.1);
  await shot(page, '6-dragged');

  await page.getByTestId('undo').click();
  await expect.poll(async () => (await saved(page)).items.find((i: { id: string }) => i.id === cube.id).x).toBeCloseTo(cube.x);
  expect(errors).toEqual([]);
});

test('사진 붙이기·간판 문구 바꾸기·존 세트', async ({ page }) => {
  const errors = watchErrors(page);
  await fresh(page);
  await openPanel(page, 'add');
  await page.getByTestId('add-ledPanel').click();
  await page.getByTestId('image-file').setInputFiles('e2e/fixtures/armchair.jpg');
  await expect.poll(async () => (await saved(page)).items.at(-1).image?.slice(0, 11)).toBe('data:image/');

  // 간판 문구
  const signId = (await saved(page)).items.find((i: { kind: string }) => i.kind === 'sign').id;
  await page.evaluate((id) => {
    // 3D 클릭 대신 상태로 선택 (간판은 화면 위쪽이라 패널에 가릴 수 있음)
    const w = window as unknown as { __salonStore?: { getState: () => { select: (id: string) => void; setPanel: (p: string) => void } } };
    w.__salonStore?.getState().select(id);
    w.__salonStore?.getState().setPanel('item');
  }, signId);
  await page.getByTestId('item-text').fill('RRAY HAIR');
  await expect.poll(async () => (await saved(page)).items.find((i: { id: string }) => i.id === signId).text).toBe('RRAY HAIR');
  // 간판 로고 (테스트용 아무 이미지)
  await page.getByTestId('logo-file').setInputFiles('e2e/fixtures/armchair.jpg');
  await expect.poll(async () => (await saved(page)).items.find((i: { id: string }) => i.id === signId).logo?.slice(0, 14)).toBe('data:image/png');
  // 올린 사진은 '내 이미지'에서 다시 쓸 수 있다
  await page.evaluate(() => {
    const w = window as unknown as { __salonStore: { getState: () => { project: { items: { id: string; kind: string }[] }; select: (id: string) => void; setPanel: (p: string) => void } } };
    const st = w.__salonStore.getState();
    st.select(st.project.items.find((i) => i.kind === 'xbanner')!.id);
    st.setPanel('item');
  });
  await expect(page.getByTestId('my-images')).toBeVisible();

  await openPanel(page, 'add');
  const n = (await saved(page)).items.length;
  await page.getByTestId('add-zone-set').click();
  await expect.poll(async () => (await saved(page)).items.length).toBe(n + 6);
  if (isMobile()) await page.getByRole('button', { name: '닫기' }).click();
  await page.getByTestId('cam-front').click();
  await page.waitForTimeout(2000);
  await shot(page, '7-sign-text');
  expect(errors).toEqual([]);
});

test('매장 설정: 1인샵 템플릿 + 크기 변경', async ({ page }) => {
  const errors = watchErrors(page);
  await fresh(page);
  await openPanel(page, 'shop');
  await page.getByTestId('tpl-solo').click();
  await expect(page.getByTestId('tpl-solo')).toContainText('한 번 더 누르면');
  await page.getByTestId('tpl-solo').click();
  await expect.poll(async () => (await saved(page)).template).toBe('solo');
  await page.getByTestId('shop-w').fill('420');
  await page.getByTestId('shop-w').press('Enter');
  await expect.poll(async () => (await saved(page)).shop.w).toBeCloseTo(4.2);
  if (isMobile()) await page.getByRole('button', { name: '닫기' }).click();
  await page.getByTestId('cam-overview').click();
  await page.waitForTimeout(2000);
  await shot(page, '8-solo');
  expect(errors).toEqual([]);
});

test('런칭쇼: 힐링헤드스파 세트 · 발표 모드 투어 · 전/후 비교', async ({ page }) => {
  const errors = watchErrors(page);
  await fresh(page);
  expect((await saved(page))?.template ?? 'launch').toBe('launch');
  // 헤드스파 세트 추가
  await openPanel(page, 'add');
  const n0 = (await page.evaluate(() => (window as unknown as { __salonStore: { getState: () => { project: { items: unknown[] } } } }).__salonStore.getState().project.items.length));
  await page.getByTestId('add-spa-set').click();
  await expect.poll(async () => page.evaluate(() => (window as unknown as { __salonStore: { getState: () => { project: { items: unknown[] } } } }).__salonStore.getState().project.items.length)).toBeGreaterThan(n0 + 5);
  await page.getByTestId('undo').click();
  // 발표 모드
  await page.getByTestId('present-start').click();
  await expect(page.getByTestId('present')).toBeVisible();
  await page.waitForTimeout(2500);
  await shot(page, '6-present-1');
  for (let k = 2; k <= 5; k++) {
    await page.getByTestId('present-next').click();
    await page.waitForTimeout(2500);
    await shot(page, `6-present-${k}`);
  }
  await expect(page.getByTestId('present-title')).toHaveText('Healing Head Spa');
  await page.getByTestId('present-next').click();
  await page.waitForTimeout(2500);
  await shot(page, '6-present-6');
  await page.getByTestId('present-before').click();
  await expect(page.getByTestId('before-badge')).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, '7-before');
  await page.getByTestId('present-before').click();
  await page.getByTestId('present-exit').click();
  await expect(page.getByTestId('present')).toHaveCount(0);
  expect(errors).toEqual([]);
});
