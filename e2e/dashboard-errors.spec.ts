import { expect, test, type Page } from '@playwright/test';

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

const technicalDetails = /failed to fetch|TypeError|PGRST|relation ".*" does not exist|violates|row-level security|stack|db\.internal|<html>|Unexpected token/i;

async function signIn(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.locator('#auth-email').fill(email!);
  await page.locator('#auth-password').fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
  await expect(page.getByText('Dashboard', { exact: true }).first()).toBeVisible({ timeout: 15_000 });
}

async function openPage(page: Page, name: string, heading: string) {
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
}

test.describe('dashboard error scenarios', () => {
  test.skip(!(email && password), 'Set E2E_EMAIL and E2E_PASSWORD to run authenticated tests.');
  // The Supabase client retries failed GETs, so offline states take a while to surface.
  test.setTimeout(120_000);

  test('data requests failing offline show friendly errors and a retry', async ({ page }) => {
    await signIn(page);

    await page.route('**/rest/v1/**', (route) => route.abort('connectionfailed'));

    await openPage(page, 'Leads', 'Leads');
    await expect(page.getByText(/Unable to load/)).toBeVisible({ timeout: 25_000 });

    await openPage(page, 'Appointments', 'Appointments');
    await expect(page.getByText(/Unable to load (your business|appointments)/)).toBeVisible({ timeout: 25_000 });
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();

    await page.getByRole('button', { name: 'Conversations', exact: true }).click();
    await expect(page.getByText(/Unable to load (your business|conversations)/)).toBeVisible({ timeout: 25_000 });

    await expect(page.getByText(technicalDetails)).toHaveCount(0);
  });

  test('appointments recover after the network returns', async ({ page }) => {
    await signIn(page);

    await page.route('**/rest/v1/**', (route) => route.abort('connectionfailed'));
    await openPage(page, 'Appointments', 'Appointments');
    await expect(page.getByText(/Unable to load (your business|appointments)/)).toBeVisible({ timeout: 25_000 });

    await page.unroute('**/rest/v1/**');
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText(/Unable to load (your business|appointments)/)).toHaveCount(0);
  });

  test('server errors on data requests do not leak technical details', async ({ page }) => {
    await signIn(page);

    await page.route('**/rest/v1/**', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'XX000',
          message: 'relation "public.leads" does not exist at db.internal:5432',
          details: 'stack trace',
        }),
      }),
    );

    await openPage(page, 'Leads', 'Leads');
    await expect(page.getByText(/Unable to load/)).toBeVisible({ timeout: 25_000 });
    await openPage(page, 'Appointments', 'Appointments');
    await expect(page.getByText(/Unable to load (your business|appointments)/)).toBeVisible({ timeout: 25_000 });

    await expect(page.getByText(technicalDetails)).toHaveCount(0);
  });

  test('dashboard home shows a friendly message when summary data fails', async ({ page }) => {
    await page.route('**/rest/v1/**', (route) => route.abort('connectionfailed'));
    await signIn(page);

    await expect(page.getByText(/could not be loaded|Unable to load dashboard data/)).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText(technicalDetails)).toHaveCount(0);
  });
});
