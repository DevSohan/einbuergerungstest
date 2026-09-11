import { test, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
test('landing page is readable and routes to authentication', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Feel at home/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start learning' })).toHaveAttribute(
    'href',
    '/sign-up',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: testInfo.outputPath('landing.png'), fullPage: true });
});
test('the API rejects signed-out access', async ({ request }) => {
  const response = await request.get('/api/v1/me');
  expect([401, 503]).toContain(response.status());
});
test('learning requires authentication', async ({ page }) => {
  await page.goto('/learn');
  await expect(page).toHaveURL(/\/sign-in(?:[/?]|$)/);
});
test('configured Clerk sign-in form loads', async ({ page }, testInfo) => {
  const configured =
    !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
    (existsSync('.env.local') &&
      /NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY\s*=\s*["']?pk_/.test(readFileSync('.env.local', 'utf8')));
  test.skip(!configured, 'This check needs a Clerk publishable key.');
  await page.goto('/sign-in');
  await expect(page.locator('form input:not([type="hidden"])').first()).toBeVisible({
    timeout: 20000,
  });
  await page.screenshot({ path: testInfo.outputPath('sign-in.png'), fullPage: true });
});
