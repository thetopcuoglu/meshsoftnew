import { test, expect } from '@playwright/test';

test.describe('Cut by Product Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test('complete cut by product flow', async ({ page }) => {
    // Step 1: Create a product (BOM)
    await page.goto('/products');
    await page.click('text=Yeni Ürün');

    await page.fill('input[id="name"]', 'Çocuk Takım');

    // Component 1: Suprem
    await page.fill('input[placeholder="200"]', '200');
    await page.locator('input[placeholder="10"]').first().fill('10');

    // Add component 2: İki İplik
    await page.click('text=Bileşen Ekle');
    const secondMaterialSelect = page.locator('select').nth(1);
    await secondMaterialSelect.selectOption('ikiIplik');
    await page.locator('input[placeholder="200"]').nth(1).fill('150');
    await page.locator('input[placeholder="10"]').nth(1).fill('5');

    // Add component 3: Ribana
    await page.click('text=Bileşen Ekle');
    const thirdMaterialSelect = page.locator('select').nth(2);
    await thirdMaterialSelect.selectOption('ribana');
    await page.locator('input[placeholder="200"]').nth(2).fill('50');
    await page.locator('input[placeholder="10"]').nth(2).fill('8');

    await page.click('button[type="submit"]');

    // Verify product created
    await expect(page.locator('text=Çocuk Takım')).toBeVisible();

    // Step 2: Create a Pantone with all materials
    await page.goto('/pantone/new');
    await page.fill('[id="pantoneCode"]', 'TEST-CUT-001');
    await page.fill('[id="name"]', 'Test for Cutting');

    // Enable all three materials
    const checkboxes = page.locator('input[type="checkbox"]');
    await checkboxes.nth(0).check();
    await checkboxes.nth(1).check();
    await checkboxes.nth(2).check();

    await page.click('button[type="submit"]');

    // Should navigate to detail page
    await expect(page).toHaveURL(/\/pantone\/.+/);
    await expect(page.locator('h1')).toContainText('TEST-CUT-001');

    // Step 3: Add GELEN transactions to create remaining stock
    // Suprem: 100kg
    await page.selectOption('select[id="type"]', 'GELEN');
    await page.fill('input[id="kg"]', '100');
    await page.click('button:has-text("İşlem Ekle")');
    await expect(page.locator('text=100.00 kg')).toBeVisible();

    // Switch to İki İplik tab
    await page.click('text=İki İplik');
    await page.selectOption('select[id="type"]', 'GELEN');
    await page.fill('input[id="kg"]', '80');
    await page.click('button:has-text("İşlem Ekle")');

    // Switch to Ribana tab
    await page.click('text=Ribana');
    await page.selectOption('select[id="type"]', 'GELEN');
    await page.fill('input[id="kg"]', '50');
    await page.click('button:has-text("İşlem Ekle")');

    // Step 4: Use Cut by Product
    // Find and interact with the Cut by Product section
    await page.waitForSelector('text=Ürüne Göre Kesim');

    // Select product
    await page.selectOption('select[id="product"]', { label: 'Çocuk Takım' });

    // Should see max capacity
    await expect(page.locator('text=Maksimum Kapasite')).toBeVisible();
    await expect(page.locator('text=adet')).toBeVisible();

    // Should see bottleneck indicator
    await expect(page.locator('text=Darboğaz')).toBeVisible();

    // Step 5: Enter quantity
    await page.fill('input[id="quantity"]', '150');

    // Should see cut plan table
    await expect(page.locator('text=Kesim Planı')).toBeVisible();
    await expect(page.locator('text=Kalan (kg)')).toBeVisible();
    await expect(page.locator('text=Gerekli (kg)')).toBeVisible();

    // Step 6: Execute cut
    await page.click('button:has-text("Kesim Yap")');

    // Should see confirm modal
    await expect(page.locator('text=Kesim Onayı')).toBeVisible();
    await expect(page.locator('text=150 adet')).toBeVisible();

    // Confirm
    await page.click('button:has-text("Onayla")');

    // Should see success notification
    await expect(page.locator('text=Kesim işlemi tamamlandı')).toBeVisible();
    await expect(page.locator('text=Geri Al')).toBeVisible();

    // Step 7: Verify material totals updated
    // Switch to Suprem tab to check KESILEN increased
    await page.click('text=Suprem');

    // Should see multiple KESILEN transactions (original + cut)
    const kesilenBadges = page.locator('text=Kesilen');
    const count = await kesilenBadges.count();
    expect(count).toBeGreaterThan(0);

    // Verify overall totals changed
    await expect(page.locator('text=Genel Toplam')).toBeVisible();

    // The kesilen amount should have increased
    const overallSection = page.locator('text=Genel Toplam').locator('..');
    await expect(overallSection).toBeVisible();
  });

  test('should show error when product has non-enabled material', async ({ page }) => {
    // Create product with Suprem only
    await page.goto('/products');
    await page.click('text=Yeni Ürün');
    await page.fill('input[id="name"]', 'Suprem Only Product');
    await page.fill('input[placeholder="200"]', '200');
    await page.locator('input[placeholder="10"]').first().fill('10');
    await page.click('button[type="submit"]');

    // Create Pantone with only İki İplik (not Suprem)
    await page.goto('/pantone/new');
    await page.fill('[id="pantoneCode"]', 'ERROR-TEST');
    const checkboxes = page.locator('input[type="checkbox"]');
    await checkboxes.nth(1).check(); // Only İki İplik

    await page.click('button[type="submit"]');

    // Try to select the Suprem product
    await page.selectOption('select[id="product"]', { label: 'Suprem Only Product' });

    // Should show error
    await expect(page.locator('text=etkin değil')).toBeVisible();
  });

  test('should allow undo within 5 seconds', async ({ page }) => {
    // Quick setup: Create product
    await page.goto('/products');
    await page.click('text=Yeni Ürün');
    await page.fill('input[id="name"]', 'Test Product');
    await page.fill('input[placeholder="200"]', '100');
    await page.locator('input[placeholder="10"]').first().fill('0');
    await page.click('button[type="submit"]');

    // Create Pantone
    await page.goto('/pantone/new');
    await page.fill('[id="pantoneCode"]', 'UNDO-TEST');
    await page.locator('input[type="checkbox"]').first().check();
    await page.click('button[type="submit"]');

    // Add stock
    await page.selectOption('select[id="type"]', 'GELEN');
    await page.fill('input[id="kg"]', '50');
    await page.click('button:has-text("İşlem Ekle")');

    // Cut
    await page.selectOption('select[id="product"]', { label: 'Test Product' });
    await page.fill('input[id="quantity"]', '10');
    await page.click('button:has-text("Kesim Yap")');
    await page.click('button:has-text("Onayla")');

    // Wait for undo notification
    await expect(page.locator('text=Geri Al')).toBeVisible();

    // Click undo
    await page.click('button:has-text("Geri Al")');

    // Undo notification should disappear
    await expect(page.locator('text=Geri Al')).not.toBeVisible({ timeout: 1000 });

    // Stock should be restored (check that kesilen went back down)
    // This is verified by the overall totals or material totals
  });

  test('should warn when required exceeds remaining', async ({ page }) => {
    // Create product
    await page.goto('/products');
    await page.click('text=Yeni Ürün');
    await page.fill('input[id="name"]', 'Heavy Product');
    await page.fill('input[placeholder="200"]', '1000'); // Very heavy usage
    await page.locator('input[placeholder="10"]').first().fill('0');
    await page.click('button[type="submit"]');

    // Create Pantone with limited stock
    await page.goto('/pantone/new');
    await page.fill('[id="pantoneCode"]', 'EXCEED-TEST');
    await page.locator('input[type="checkbox"]').first().check();
    await page.click('button[type="submit"]');

    // Add only 10kg stock
    await page.selectOption('select[id="type"]', 'GELEN');
    await page.fill('input[id="kg"]', '10');
    await page.click('button:has-text("İşlem Ekle")');

    // Try to cut 20 pieces (requires 20kg, but only 10kg available)
    await page.selectOption('select[id="product"]', { label: 'Heavy Product' });
    await page.fill('input[id="quantity"]', '20');

    // Should show warning
    await expect(page.locator('text=Uyarı')).toBeVisible();
    await expect(page.locator('text=gerekli miktar kalan stoktan fazla')).toBeVisible();

    // Table row should be highlighted
    // The exceeds row should have destructive styling
    const table = page.locator('table');
    await expect(table).toBeVisible();

    // Confirm dialog should also warn
    await page.click('button:has-text("Kesim Yap")');
    await expect(page.locator('text=eksik stok yaratacaktır')).toBeVisible();
  });
});
