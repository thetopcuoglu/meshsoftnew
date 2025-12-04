import { test, expect } from '@playwright/test';

test.describe('Pantone Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Clear localStorage before each test
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test('should create a new pantone and view it', async ({ page }) => {
    await page.goto('/');

    // Click on "Yeni Pantone" button
    await page.click('text=Yeni Pantone');

    // Should navigate to /pantone/new
    await expect(page).toHaveURL(/\/pantone\/new/);

    // Fill in the form
    await page.fill('[id="pantoneCode"]', '19-4052');
    await page.fill('[id="name"]', 'Classic Blue');

    // Select suprem material
    await page.check('input[type="checkbox"]', { force: true });

    // Submit the form
    await page.click('button[type="submit"]');

    // Should navigate to the detail page
    await expect(page).toHaveURL(/\/pantone\/.+/);

    // Should see the pantone code in the title
    await expect(page.locator('h1')).toContainText('19-4052');
  });

  test('should add a transaction to a pantone', async ({ page }) => {
    // First create a pantone
    await page.goto('/pantone/new');
    await page.fill('[id="pantoneCode"]', 'TEST-001');
    await page.check('input[type="checkbox"]', { force: true });
    await page.click('button[type="submit"]');

    // Wait for navigation to detail page
    await expect(page).toHaveURL(/\/pantone\/.+/);

    // Fill in transaction form
    await page.selectOption('select[id="type"]', 'ALINAN');
    await page.fill('input[id="kg"]', '100');

    // Submit transaction
    await page.click('button:has-text("İşlem Ekle")');

    // Should see the transaction in the list
    await expect(page.locator('text=100.00 kg')).toBeVisible();
  });

  test('should search for pantones on dashboard', async ({ page }) => {
    // Create a pantone first
    await page.goto('/pantone/new');
    await page.fill('[id="pantoneCode"]', 'SEARCH-TEST');
    await page.check('input[type="checkbox"]', { force: true });
    await page.click('button[type="submit"]');

    // Go back to dashboard
    await page.goto('/');

    // Should see the pantone
    await expect(page.locator('text=SEARCH-TEST')).toBeVisible();

    // Search for it
    await page.fill('input[placeholder*="ara"]', 'SEARCH');

    // Should still see it
    await expect(page.locator('text=SEARCH-TEST')).toBeVisible();

    // Search for something else
    await page.fill('input[placeholder*="ara"]', 'NONEXISTENT');

    // Should not see the pantone
    await expect(page.locator('text=SEARCH-TEST')).not.toBeVisible();
  });
});
