import { test, expect } from '@playwright/test';

test('shows live telemetry and synchronizes flags between views', async ({ page, context }) => {
  const otherView = await context.newPage();
  await Promise.all([page.goto('/'), otherView.goto('/')]);

  await expect(page.getByRole('heading', { name: 'Feature Flag City' })).toBeVisible();
  await expect(page.getByText('Connected', { exact: true })).toBeVisible();
  await expect(page.getByText(/^\d+ ms$/)).toBeVisible({ timeout: 10000 });

  const nightMode = page.getByRole('switch', { name: 'Night mode' });
  const peerNightMode = otherView.getByRole('switch', { name: 'Night mode' });
  await expect(nightMode).toBeEnabled();
  await expect(peerNightMode).toBeEnabled();

  const initialValue = await nightMode.getAttribute('aria-checked');
  const nextValue = String(initialValue === 'false');

  try {
    const toggleResponse = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/toggle' && response.request().method() === 'POST'
    );
    await nightMode.click();
    expect((await toggleResponse).ok()).toBe(true);
    await expect(nightMode).toHaveAttribute('aria-checked', nextValue);
    await expect(peerNightMode).toHaveAttribute('aria-checked', nextValue);
    await expect(otherView.locator('.city-app')).toHaveAttribute('data-theme', nextValue === 'true' ? 'night' : 'day');
  } finally {
    const restoreResponse = await page.request.post('/api/toggle', {
      data: { flag: 'night_mode', value: initialValue === 'true' },
    });
    expect(restoreResponse.ok()).toBe(true);
    await expect(peerNightMode).toHaveAttribute('aria-checked', initialValue);
  }
});
