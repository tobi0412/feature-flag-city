import { test, expect } from '@playwright/test';

test.describe('Feature Flag City HUD', () => {
  test('HUD renders connection status', async ({ page }) => {
    await page.goto('/');
    
    // Check for the HUD container
    await expect(page.locator('text=Status: Connected')).toBeVisible();
    await expect(page.locator('text=Latency:')).toBeVisible();
  });
});
