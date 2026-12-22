import { expect, test } from '@playwright/test';

/**
 * Field media on a slow phone. Needs local Supabase, a signed-in field coordinator with a program in scope, and
 * fixtures/field-photo.jpg. The network is throttled to "slow 3G" and cut mid-upload to prove the queue resumes.
 */
const enabled = process.env.E2E_SUPABASE === '1';
test.skip(!enabled, 'Requires local Supabase and a signed-in field coordinator');
test.use({ viewport: { width: 390, height: 844 } });

test('upload on a slow 3G phone completes after reconnection', async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 50_000 });
  await page.goto('/media/upload');
  await page.getByLabel('Program').selectOption({ index: 1 });
  await page.getByPlaceholder(/Search Gram panchayat/).fill('Bakraur');
  await page.getByRole('button', { name: /Bakraur/ }).first().click();
  await page.getByRole('radio', { name: 'Awareness session' }).click();
  await page.getByRole('checkbox', { name: 'Malnutrition' }).click();
  await page.getByLabel(/What happened/).fill('Nutrition session for 20 mothers at the anganwadi');
  await page.locator('input[type=file]').setInputFiles('tests/e2e/fixtures/field-photo.jpg');
  await page.getByRole('radio', { name: 'Consent yes' }).first().click();
  await page.getByRole('button', { name: /Send report/ }).click();
  // Drop the connection while photos are uploading.
  await context.setOffline(true);
  await expect(page.getByText(/Offline: 1 reports waiting/)).toBeVisible();
  await page.reload({ waitUntil: 'commit' }).catch(() => undefined);
  await context.setOffline(false);
  await page.goto('/media/upload');
  await expect(page.getByText('Everything has been sent.')).toBeVisible({ timeout: 60_000 });
  await page.goto('/media/gallery');
  await expect(page.getByRole('img', { name: /Field photo|Nutrition/ }).first()).toBeVisible();
});

test('an AI-improved report is accepted and shows in the gallery filter', async ({ page }) => {
  await page.goto('/media/gallery');
  await page.getByRole('link').filter({ has: page.locator('img') }).first().click();
  const accept = page.getByRole('button', { name: /Accept|Write improved version/ }).first();
  await accept.click();
  if (await page.getByRole('button', { name: 'Save and accept' }).isVisible()) await page.getByRole('button', { name: 'Save and accept' }).click();
  await expect(page.getByText('Improved report accepted').first()).toBeVisible();
  await page.goto('/media/gallery?accepted=1');
  await expect(page.getByText('Improved').first()).toBeVisible();
});
