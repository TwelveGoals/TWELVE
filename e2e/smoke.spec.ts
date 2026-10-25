import { expect, test } from '@playwright/test';

test('home page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeAttached();
});

test('main navigation reaches the journey page', async ({ page }) => {
  await page.goto('/');
  // Bottom bar on mobile, sidebar from 640px: click whichever is visible.
  await page.getByRole('link', { name: 'Journey' }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/journey$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Journey' })).toBeAttached();
});

test('unknown route shows the not-found page', async ({ page }) => {
  await page.goto('/this-page-does-not-exist');
  await expect(page.getByTestId('not-found')).toBeVisible();
});
