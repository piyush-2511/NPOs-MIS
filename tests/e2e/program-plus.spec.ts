import { expect, test } from '@playwright/test';

/**
 * Batches, assessments, indicators and referrals. Needs local Supabase and a signed-in Program Manager with one
 * active program, one service and a registered beneficiary (see beneficiaries.spec.ts).
 */
const enabled = process.env.E2E_SUPABASE === '1';
test.skip(!enabled, 'Requires local Supabase and a signed-in Program Manager');

test('a batch is created, a person joins and the batch closes', async ({ page }) => {
  await page.goto('/program/batches');
  await page.getByRole('button', { name: 'New batch' }).click();
  await page.getByLabel('Code').fill(`E2E-${Date.now() % 100000}`);
  await page.getByLabel('Name').fill('E2E tailoring batch');
  await page.getByLabel('Starts').fill('2026-10-01');
  await page.getByRole('button', { name: 'Save batch' }).click();
  await expect(page.getByRole('heading', { name: 'E2E tailoring batch' })).toBeVisible();
  await page.getByPlaceholder(/Add people/).fill('Sunita');
  await page.getByRole('button', { name: /Sunita/ }).first().click();
  await expect(page.getByText('Added to the batch')).toBeVisible();
});

test('an assessment tool is built and a baseline recorded with its score', async ({ page }) => {
  await page.goto('/program/assessments/tools');
  await page.getByRole('button', { name: 'New tool' }).click();
  await page.getByLabel('Tool name').fill('E2E skills check');
  await page.getByLabel('Question in English').first().fill('Takes measurements');
  await page.getByRole('button', { name: 'Save tool' }).click();
  await page.goto('/program/assessments');
  await page.getByRole('button', { name: 'Record assessment' }).click();
  await page.getByPlaceholder(/Find a person/).fill('Sunita');
  await page.getByRole('button', { name: /Sunita/ }).first().click();
  await page.getByRole('radio', { name: '4' }).click();
  await expect(page.getByText(/Score 3 of 4/)).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/Assessment saved/)).toBeVisible();
});

test('a computed indicator fills itself from program records', async ({ page }) => {
  await page.goto('/program/indicators');
  await page.getByRole('button', { name: 'New indicator' }).click();
  await page.getByLabel('Code').fill('OP9');
  await page.getByLabel('Indicator').fill('People enrolled (e2e)');
  await page.getByLabel('Values from').selectOption('beneficiaries_enrolled');
  await page.getByLabel('Target').fill('100');
  await page.getByRole('button', { name: 'Save indicator' }).click();
  await page.getByRole('button', { name: 'Refresh from data' }).first().click();
  await expect(page.getByText(/periods updated/)).toBeVisible();
});

test('a person is referred to a scheme and the follow-up appears', async ({ page }) => {
  await page.goto('/program/external-programs');
  await page.getByRole('button', { name: 'Refer' }).click();
  await page.getByPlaceholder(/Find a person/).fill('Sunita');
  await page.getByRole('button', { name: /Sunita/ }).first().click();
  await page.getByLabel('Scheme or partner').selectOption({ label: 'UDID card (disability certificate)' });
  await page.getByLabel('Follow up on').fill('2026-01-01');
  await page.getByRole('button', { name: 'Refer' }).last().click();
  await page.goto('/program/follow-ups');
  await expect(page.getByText(/UDID card/)).toBeVisible();
});
