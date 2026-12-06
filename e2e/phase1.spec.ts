import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `screenshots/phase-1/${test.info().project.name}-${name}.png` });

async function open(page: Page, errors: string[]) {
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('canvas').waitFor();
  await page.waitForTimeout(2500); // 첫 렌더·그림자 대기
}

const isMobile = () => test.info().project.name === 'mobile';

async function openView(page: Page) {
  if (isMobile()) await page.getByRole('button', { name: /보기/ }).last().click();
}
async function closeSheet(page: Page) {
  if (isMobile()) await page.getByRole('button', { name: '닫기' }).click();
}

test('집 구조 3D/2D 보기 + 도면 설정 반영', async ({ page }) => {
  const errors: string[] = [];
  await open(page, errors);
  await shot(page, '1-3d-all');

  // 1층만 보기
  await openView(page);
  await page.getByRole('radio', { name: '1층만' }).click();
  await closeSheet(page);
  await page.waitForTimeout(800);
  await shot(page, '2-3d-ground');

  // 2D 1층 평면: 치수 라벨이 config와 일치
  await page.getByRole('radio', { name: '2D 평면' }).first().click();
  const plan = page.getByTestId('plan2d');
  for (const v of ['160', '138', '60', '358', '262', '96', '234', '336', '570', '70', '180']) {
    await expect(plan.locator(`[data-dim="${v}"]`).first()).toBeVisible();
  }
  await shot(page, '3-2d-ground');

  // 2D 복층 평면
  await openView(page);
  await page.getByRole('radio', { name: '복층만' }).click();
  await closeSheet(page);
  for (const v of ['78', '280', '62', '228', '290']) {
    await expect(plan.locator(`[data-dim="${v}"]`).first()).toBeVisible();
  }
  await shot(page, '4-2d-loft');

  // 도면 설정: 실내 폭 358 → 370 바꾸면 2D 라벨 즉시 반영, 추정값 배지 하나 사라짐
  if (isMobile()) await page.getByRole('button', { name: /도면/ }).last().click();
  else await page.getByRole('button', { name: /도면 설정/ }).click();
  const badges = await page.getByTestId('assumed-badge').count();
  const input = page.locator('input[data-field="room.width"]');
  await input.fill('370');
  await input.press('Enter');
  await expect(page.getByTestId('assumed-badge')).toHaveCount(badges - 1);
  await shot(page, '5-floorplan-editor');
  await closeSheet(page);
  await expect(plan.locator('[data-dim="370"]').first()).toBeVisible();
  await expect(plan.locator('[data-dim="90"]').first()).toBeVisible(); // 복층 왼쪽 수납 = 370 − 280

  // 잘못된 값은 막는다
  if (isMobile()) await page.getByRole('button', { name: /도면/ }).last().click();
  await input.fill('-5');
  await input.press('Enter');
  await expect(input).toHaveValue('370');

  // 3D 복층 보기
  await closeSheet(page);
  await page.getByRole('radio', { name: '3D' }).first().click();
  await page.waitForTimeout(1500);
  await shot(page, '6-3d-loft');

  expect(errors).toEqual([]);
});
