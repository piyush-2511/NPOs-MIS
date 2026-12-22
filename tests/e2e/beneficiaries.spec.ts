import { expect, test } from '@playwright/test';

/**
 * Field registration journey on a phone. Needs local Supabase with a signed-in field coordinator (see access.spec.ts),
 * a program in their scope, a service in the catalogue, and the Bihar › Bhojpur › Arrah villages loaded
 * (scripts/import-lgd.ts or the pgTAP fixture).
 */
const enabled = process.env.E2E_SUPABASE === '1';
test.skip(!enabled, 'Requires local Supabase and a signed-in field coordinator');
test.use({ viewport: { width: 390, height: 844 } });

test('field coordinator registers a child with guardian consent in under two minutes', async ({ page }) => {
  const started = Date.now();
  await page.goto('/program/beneficiaries/new');
  await page.getByLabel('Full name').fill(`E2E Child ${Date.now()}`);
  await page.getByRole('radio', { name: 'Female' }).click();
  await page.getByLabel('Date of birth').fill('2016-05-14');
  await page.getByLabel('Guardian *').fill('E2E Guardian');
  await page.getByLabel('Mobile').fill('98765 43210');
  await page.getByRole('searchbox').or(page.getByPlaceholder(/Search Village/)).fill('Chhatra');
  await page.getByRole('button', { name: /Chatra/ }).first().click();
  await page.getByText('Keep their details to provide services').click();
  await page.getByRole('button', { name: 'Register' }).click();
  await expect(page.getByText(/Registered as BEN-\d{6}/)).toBeVisible();
  await expect(page.getByText('Guardian consent')).toBeVisible();
  expect(Date.now() - started).toBeLessThan(120_000);
});

test('a coordinator only sees beneficiaries of their programs', async ({ page }) => {
  await page.goto('/program/beneficiaries');
  await expect(page.getByRole('heading', { name: 'Beneficiaries' })).toBeVisible();
  const filter = page.getByRole('button', { name: /Program/ }).first();
  await filter.click();
  // Only programs in scope are offered as filter options.
  await expect(page.getByRole('checkbox', { name: /HLT-01|Swasthya/ })).toHaveCount(0);
});

test('a service is scheduled and recorded from the right panel', async ({ page }) => {
  await page.goto('/program/beneficiaries');
  await page.getByRole('row').nth(1).click();
  await page.getByRole('button', { name: 'Record service' }).click();
  await page.getByLabel('Service').selectOption({ index: 1 });
  await page.getByLabel('Outcome').fill('Walked ten steps with support');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Service recorded')).toBeVisible();
});
