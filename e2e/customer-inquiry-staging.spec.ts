import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
const inquiry = process.env.STAGING_INQUIRY_TEXT;
const apiUrl = process.env.STAGING_INQUIRY_URL;
const apiKey = process.env.STAGING_INQUIRY_ANON_KEY;

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

test('business member sees their captured inquiry', async ({ page }) => {
  test.setTimeout(60_000);
  test.skip(process.env.STAGING_INQUIRY_TEST !== 'true' || !email || !password || !inquiry || !apiUrl || !apiKey,
    'Requires an explicitly enabled staging inquiry and staging test account.');
  expect(new URL(apiUrl!).hostname).toBe('bltkvkocevpcefwuppje.supabase.co');
  const client = createClient(apiUrl!, apiKey!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email: email!, password: password! });
  expect(error, 'Staging test account sign-in must succeed').toBeNull();
  expect(data.session).not.toBeNull();
  await page.addInitScript(({ session }) => {
    localStorage.setItem('sb-bltkvkocevpcefwuppje-auth-token', JSON.stringify(session));
  }, { session: data.session });
  let stagingRequestSeen = false;
  await page.route(/^https:\/\/[^/]+\.supabase\.co\//, async route => {
    if (new URL(route.request().url()).hostname !== 'bltkvkocevpcefwuppje.supabase.co') {
      await route.abort();
      return;
    }
    stagingRequestSeen = true;
    await route.continue();
  });
  const appUrl = process.env.STAGING_INQUIRY_APP_URL || 'http://127.0.0.1:5173';
  const parsedAppUrl = new URL(appUrl);
  expect(parsedAppUrl.hostname).toBe('127.0.0.1');
  await page.goto(new URL('/dashboard', parsedAppUrl).href, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Conversations', exact: true }).first()).toBeVisible({ timeout: 15_000 });
  expect(stagingRequestSeen).toBe(true);
  await page.getByRole('button', { name: 'Conversations', exact: true }).first().click();
  await expect(page.getByText(inquiry!, { exact: true }).first()).toBeVisible();
  await page.getByText(inquiry!, { exact: true }).first().click();
  await expect(page.getByText('This is an inquiry. Follow up using the contact details above.')).toBeVisible();
  await expect(page.getByRole('button', { name: /take over/i })).toHaveCount(0);
});
