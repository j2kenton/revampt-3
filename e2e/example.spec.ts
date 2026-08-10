import { test, expect } from '@playwright/test';

/**
 * Example end-to-end test.
 * This demonstrates basic Playwright testing patterns.
 */
test.describe('Homepage', () => {
  test('should redirect to the Books Borrowed screen', async ({ page }) => {
    // Navigate to the homepage
    await page.goto('/');

    // Wait for the page to load
    await page.waitForLoadState('networkidle');

    // The home page redirects to /orders, whose metadata sets the title
    await expect(page).toHaveURL(/\/orders$/);
    await expect(page).toHaveTitle(/Books Borrowed/);
  });
});

/**
 * Example authentication test.
 * Uncomment and modify once authentication is fully set up.
 */
// test.describe('Authentication', () => {
//   test('should navigate to login page', async ({ page }) => {
//     await page.goto('/');
//     await page.click('text=Login');
//     await expect(page).toHaveURL('/login');
//   });
// });
