import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('タスクを追加して完了にできる', async ({ page }) => {
  await page.getByLabel('やること').fill('E2Eタスク');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(page.getByText('E2Eタスク')).toBeVisible();
  await expect(page.getByText('残り 1 件')).toBeVisible();
  await page.getByLabel('E2Eタスク を完了にする', { exact: true }).check();
  await expect(page.getByText('残り 0 件')).toBeVisible();
});

test('フィルタで絞り込める', async ({ page }) => {
  await page.getByLabel('やること').fill('未完了タスク');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await page.getByLabel('やること').fill('完了タスク');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await page.getByLabel('完了タスク を完了にする', { exact: true }).check();
  await page.getByRole('button', { name: '未完了', exact: true }).click();
  await expect(page.getByText('未完了タスク', { exact: true })).toBeVisible();
  await expect(page.getByText('完了タスク', { exact: true })).toBeHidden();
});

test('再読み込みしてもタスクが残る', async ({ page }) => {
  await page.getByLabel('やること').fill('残るタスク');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(page.getByText('残るタスク')).toBeVisible();
  await page.reload();
  await expect(page.getByText('残るタスク')).toBeVisible();
});

test('ダークモードに切り替えられる', async ({ page }) => {
  await page.getByRole('button', { name: 'ダークモードに切り替え' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('マニフェストが読み込まれている', async ({ page }) => {
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toContain('manifest.webmanifest');
});
