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

  test('failed appointment creation shows a generic message, not the database error', async ({ page }) => {
    await signIn(page);
    await openPage(page, 'Appointments', 'Appointments');

    await page.route('**/rest/v1/appointments**', (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      return route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          code: '23514',
          message: 'new row for relation "appointments" violates check constraint "appointments_status_check"',
        }),
      });
    });

    await page.getByRole('button', { name: 'Add Appointment' }).first().click();
    await page.getByPlaceholder('John Smith').fill('E2E Error Path');
    await page.getByPlaceholder('(555) 123-4567').fill('(202) 555-0143');
    await page.getByPlaceholder('Emergency leak repair').fill('E2E synthetic service');
    await page.locator('input[type="date"]').fill(new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
    await page.locator('input[type="time"]').fill('10:00');
    await page.getByRole('button', { name: 'Add Appointment' }).last().click();

    await expect(page.getByText('Unable to add appointment. Please try again.')).toBeVisible();
    await expect(page.getByText(technicalDetails)).toHaveCount(0);
  });

  test('failed checkout shows a generic message', async ({ page }) => {
    await signIn(page);

    await page.route('**/rest/v1/subscriptions**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
    );
    await page.route('**/functions/v1/stripe-checkout**', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'No such price: price_123 at stripe.internal' }),
      }),
    );

    await openPage(page, 'Plans & Billing', 'Plans & Billing');
    await page.getByRole('button', { name: 'Subscribe to Starter' }).click();

    await expect(page.getByRole('alert')).toHaveText('Could not start checkout. Please try again.');
    await expect(page.getByText(/price_123|stripe\.internal/)).toHaveCount(0);
  });

  test('dashboard home shows a friendly message when summary data fails', async ({ page }) => {
    await page.route('**/rest/v1/**', (route) => route.abort('connectionfailed'));
    await signIn(page);

    await expect(page.getByText(/could not be loaded|Unable to load dashboard data/)).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText(technicalDetails)).toHaveCount(0);
  });
});
