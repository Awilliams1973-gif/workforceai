import { expect, test, type Page } from '@playwright/test';

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

async function openSignIn(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Sign in to your dashboard' })).toBeVisible();
}

test.describe('auth flow', () => {
  test('signup validates the password policy and handles email confirmation', async ({ page }) => {
    // Mocked so the test never creates real accounts or sends email.
    await page.route('**/auth/v1/signup**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: '00000000-0000-0000-0000-000000000001',
          aud: 'authenticated',
          email: 'e2e-signup@example.invalid',
          identities: [{ id: '1' }],
        }),
      }),
    );

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: 'Sign up free' }).click();
    await expect(page.getByText('Create your account', { exact: true })).toBeVisible();

    await page.locator('#signup-full-name').fill('E2E Tester');
    await page.locator('#signup-business-name').fill('E2E Plumbing');
    await page.locator('#auth-email').fill('e2e-signup@example.invalid');
    await page.locator('#auth-password').fill('LettersOnlyPassword');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText(/Password must be at least/)).toBeVisible();

    await page.locator('#auth-password').fill('GoodPass1234!');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Check your email to confirm your account before signing in.')).toBeVisible();
  });

  test('password reset request shows confirmation', async ({ page }) => {
    await page.route('**/auth/v1/recover**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
    );

    await openSignIn(page);
    await page.getByRole('button', { name: 'Forgot password?' }).click();
    await page.locator('#reset-email').fill('e2e-reset@example.invalid');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText('We sent a password reset link to')).toBeVisible();
  });

  test('password reset rate limit shows a friendly message', async ({ page }) => {
    await page.route('**/auth/v1/recover**', (route) =>
      route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ code: 429, error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' }),
      }),
    );

    await openSignIn(page);
    await page.getByRole('button', { name: 'Forgot password?' }).click();
    await page.locator('#reset-email').fill('e2e-reset@example.invalid');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText(/Too many emails have been requested/)).toBeVisible();
  });

  test('wrong credentials show a friendly error without technical details', async ({ page }) => {
    await page.route('**/auth/v1/token**', (route) =>
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }),
      }),
    );

    await openSignIn(page);
    await page.locator('#auth-email').fill('nobody@example.invalid');
    await page.locator('#auth-password').fill('WrongPass1234!');
    await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
    const alert = page.getByText('Invalid login credentials');
    await expect(alert).toBeVisible();
    await expect(page.getByText(/stack|supabase\.co|undefined|TypeError/i)).toHaveCount(0);
  });

  test('network failure during sign-in shows a friendly error', async ({ page }) => {
    await page.route('**/auth/v1/token**', (route) => route.abort('connectionfailed'));

    await openSignIn(page);
    await page.locator('#auth-email').fill('nobody@example.invalid');
    await page.locator('#auth-password').fill('WrongPass1234!');
    await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
    await expect(page.getByText("We couldn't reach the server. Check your internet connection and try again.")).toBeVisible();
    await expect(page.getByText(/failed to fetch|TypeError/i)).toHaveCount(0);
  });

  test('server error during sign-in does not leak technical details', async ({ page }) => {
    await page.route('**/auth/v1/token**', (route) =>
      route.fulfill({ status: 500, contentType: 'text/html', body: '<html>Internal Server Error at db.internal:5432</html>' }),
    );

    await openSignIn(page);
    await page.locator('#auth-email').fill('nobody@example.invalid');
    await page.locator('#auth-password').fill('WrongPass1234!');
    await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
    await expect(page.getByRole('button', { name: 'Sign in', exact: true }).last()).toBeEnabled();
    await expect(page.getByText(/db\.internal|5432|<html>|JSON|Unexpected token/i)).toHaveCount(0);
  });

  test.describe('with a staging account', () => {
    test.skip(!(email && password), 'Set E2E_EMAIL and E2E_PASSWORD to run this test.');

    test('login then logout returns to the public site', async ({ page }) => {
      await openSignIn(page);
      await page.locator('#auth-email').fill(email!);
      await page.locator('#auth-password').fill(password!);
      await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
      await expect(page.getByText('Dashboard', { exact: true }).first()).toBeVisible({ timeout: 15_000 });

      await page.locator('header button').last().click();
      await page.getByRole('button', { name: 'Sign out' }).click();
      await expect(page.getByRole('button', { name: 'Sign in' }).first()).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('Dashboard', { exact: true })).toHaveCount(0);
    });
  });
});
