import { expect, test } from '@playwright/test';

// These run signed out. Signed-in navigation is covered by the unit tests in src/app/routes.test.tsx.

test('a signed-out visitor lands on sign-in', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeAttached();
});

test('app screens are not reachable signed out', async ({ page }) => {
  await page.goto('/journey');
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0);
});

test('the verify-email screen is reachable signed out', async ({ page }) => {
  await page.goto('/verify-email');
  await expect(page.getByRole('heading', { level: 1, name: 'Verify your email' })).toBeAttached();
});
