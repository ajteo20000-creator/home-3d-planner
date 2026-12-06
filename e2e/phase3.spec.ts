import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string) => page.screenshot({ path: `screenshots/phase-3/${test.info().project.name}-${name}.png` });
const isMobile = () => test.info().project.name === 'mobile';

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

// 실제로 살 법한 배치: 1층 거실(소파·러그·TV·책상·스탠드) + 복층 침실
const it = (id: string, catalogId: string, p: Record<string, unknown>) => ({ id, catalogId, name: p.name ?? id, level: 'ground', rotationDeg: 0, owned: false, ...p });
const SEED_ITEMS = [
  it('sofa', 'sofa-2', { name: '2인 소파', x: 0.425, z: 4.2, rotationDeg: 90, size: { w: 1.5, d: 0.85, h: 0.8 }, colors: { fabric: '#cfc6b8', body: '#c8a27a' } }),
  it('rug', 'rug-small', { name: '러그', x: 1.25, z: 4.2, size: { w: 1.2, d: 1.8, h: 0.01 }, colors: { fabric: '#d8cbb5' } }),
  it('table', 'table-living', { name: '거실 테이블', x: 1.25, z: 4.2, rotationDeg: 90, size: { w: 1.0, d: 0.5, h: 0.4 }, colors: { body: '#c8a27a' } }),
  it('tvstand', 'tv-stand', { name: '거실장', x: 2.42, z: 4.2, rotationDeg: 270, size: { w: 1.4, d: 0.4, h: 0.45 }, colors: { body: '#c8a27a' } }),
  it('tv', 'tv-55', { name: 'TV', x: 2.45, z: 4.2, rotationDeg: 270, size: { w: 1.23, d: 0.25, h: 0.76 }, colors: { body: '#2c2d2f' } }),
  it('lamp', 'floor-lamp', { name: '스탠드', x: 0.25, z: 3.25, size: { w: 0.35, d: 0.35, h: 1.6 }, colors: { body: '#2c2d2f', fabric: '#f3ece0' } }),
  it('plant', 'plant-large', { name: '몬스테라', x: 0.3, z: 5.35, size: { w: 0.5, d: 0.5, h: 1.3 }, colors: { body: '#e8e2d8' } }),
  it('desk', 'desk-120', { name: '책상', x: 1.75, z: 5.4, rotationDeg: 180, size: { w: 1.2, d: 0.6, h: 0.73 }, colors: { body: '#d6b48c', metal: '#2c2d2f' } }),
  it('chair', 'chair-desk', { name: '의자', x: 1.8, z: 4.8, rotationDeg: 180, size: { w: 0.6, d: 0.6, h: 1.0 }, colors: { fabric: '#3a3c3f', metal: '#2c2d2f' } }),
  it('tlamp', 'table-lamp', { name: '책상 램프', x: 2.15, z: 5.5, size: { w: 0.25, d: 0.25, h: 0.45 }, colors: { body: '#d8c8b0', fabric: '#f3ece0' } }),
  it('curtain', 'curtain', { name: '커튼', x: 1.31, z: 5.64, y: 0.02, rotationDeg: 180, size: { w: 2.4, d: 0.12, h: 2.8 }, colors: { fabric: '#ece4d7' } }),
  it('frame', 'frame-large', { name: '액자', x: 0.015, z: 4.2, y: 1.3, rotationDeg: 90, size: { w: 0.5, d: 0.03, h: 0.7 }, colors: { body: '#2c2d2f' } }),
  it('bed', 'mattress-queen', { name: '퀸 매트리스', level: 'loft', x: 1.85, z: 1.5, rotationDeg: 90, size: { w: 1.5, d: 2.0, h: 0.25 }, colors: { fabric: '#f4f1ec', body: '#d6b48c' }, options: { frame: 'none', topper: false } }),
  it('ns', 'nightstand', { name: '협탁', level: 'loft', x: 3.2, z: 1.0, size: { w: 0.4, d: 0.35, h: 0.5 }, colors: { body: '#d6b48c' } }),
  it('ns-lamp', 'table-lamp', { name: '협탁 램프', level: 'loft', x: 3.2, z: 1.0, size: { w: 0.25, d: 0.25, h: 0.4 }, colors: { body: '#d8c8b0', fabric: '#f3ece0' } }),
];

async function seed(page: Page) {
  await page.goto('./');
  await page.evaluate((items) => {
    localStorage.clear();
    const now = new Date().toISOString();
    localStorage.setItem(
      'home3d:v1',
      JSON.stringify({
        schemaVersion: 3,
        floorplan: {},
        confirmed: {},
        design: { id: 'seed', name: '시안', items, createdAt: now, updatedAt: now },
      }),
    );
  }, SEED_ITEMS);
  await page.reload();
  await page.locator('canvas').waitFor();
  await page.waitForTimeout(2500);
}

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('home3d:v1') || '{}').design);

async function openStyle(page: Page) {
  if (await page.getByTestId('style-panel').isVisible()) return;
  if (isMobile()) await page.getByRole('button', { name: /꾸미기/ }).last().click();
  else await page.getByTestId('style-button').click();
  await expect(page.getByTestId('style-panel')).toBeVisible();
}
async function closeSheet(page: Page) {
  if (isMobile()) await page.getByRole('button', { name: /꾸미기/ }).last().click();
}

test('꾸미기: 기본 → 스타일 프리셋 5종 → 밤 모드, 오류 0개', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await seed(page);
  await shot(page, '1-before');

  await openStyle(page);
  await shot(page, '2-style-panel');
  const presets = isMobile() ? ['modernDark', 'midCentury'] : ['natural', 'minimal', 'modernDark', 'hotel', 'midCentury'];
  for (const [i, id] of presets.entries()) {
    await page.locator(`[data-preset="${id}"]`).click();
    await expect.poll(async () => (await saved(page))?.finishes?.preset, { timeout: 15_000 }).toBe(id);
    if (i === 0) {
      // 배치는 그대로, 가구 색만 바뀐다
      const d = await saved(page);
      expect(d.items).toHaveLength(SEED_ITEMS.length);
      expect(d.items.find((x: { id: string }) => x.id === 'sofa').x).toBeCloseTo(0.425);
    }
    await closeSheet(page);
    await page.waitForTimeout(1500);
    await shot(page, `3-preset-${id}`);
    await openStyle(page);
  }

  // 밤 모드
  await page.getByTestId('night-mode').click();
  await expect.poll(async () => (await saved(page))?.lighting?.timeOfDay, { timeout: 15_000 }).toBe(21);
  await closeSheet(page);
  await page.waitForTimeout(1500);
  await shot(page, '4-night');

  // 2D 평면 (러그는 점선, 올려놓은 물건은 테두리만)
  await page.getByRole('radio', { name: '2D 평면' }).first().click();
  await page.waitForTimeout(600);
  await shot(page, '5-plan2d');

  expect(errors).toEqual([]);
});

test('사진으로 물건 만들기 + 벽걸이 TV', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await seed(page);
  if (isMobile()) await page.getByRole('button', { name: /가구/ }).last().click();
  await page.getByTestId('photo-toggle').click();
  await page.getByTestId('photo-file').setInputFiles('e2e/fixtures/armchair.jpg');
  await expect(page.getByText('✓ 배경을 지웠어요')).toBeVisible({ timeout: 10_000 });
  await page.locator('[data-photo="이름"]').fill('오늘의집 암체어');
  await page.locator('[data-photo="가로"]').fill('80');
  await page.locator('[data-photo="세로"]').fill('75');
  // 높이는 비워 두면 사진 비율로
  await expect(page.locator('[data-photo="높이"]')).toHaveAttribute('placeholder', /^\d+$/);
  await shot(page, '6-photo-form');
  await page.getByRole('button', { name: '배치해 보기' }).click();
  await expect.poll(async () => (await saved(page))?.items?.find((x: { catalogId: string }) => x.catalogId === 'photo-item')?.size?.h ?? 0, { timeout: 15_000 }).toBeGreaterThan(0.3);
  const photo = (await saved(page)).items.find((x: { catalogId: string }) => x.catalogId === 'photo-item');
  expect(photo.photo.mode).toBe('cutout');
  expect(photo.photo.src).toMatch(/^data:image\//);
  await page.waitForTimeout(1500);
  await shot(page, '7-photo-placed');

  // 벽걸이 TV: 가장 가까운 벽에 붙고 높이 90cm
  if (isMobile()) await page.getByRole('button', { name: /가구/ }).last().click();
  await page.getByTestId('photo-toggle').click(); // 사진 칸 닫기
  await page.getByRole('button', { name: '벽 부착' }).click();
  await page.locator('[data-catalog="tv-wall-55"]').click();
  await expect.poll(async () => (await saved(page))?.items?.find((x: { catalogId: string }) => x.catalogId === 'tv-wall-55')?.y, { timeout: 15_000 }).toBe(0.9);
  const tv = (await saved(page)).items.find((x: { catalogId: string }) => x.catalogId === 'tv-wall-55');
  expect([0, 90, 180, 270]).toContain(tv.rotationDeg);
  await page.waitForTimeout(1200);
  await shot(page, '8-wall-tv');
  expect(errors).toEqual([]);
});
