import { expect, test } from '@playwright/test';

test('embedded inquiry requires verification and submits contact information', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', route =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `let callback; window.turnstile = {
        render: (_element, options) => { callback = options.callback; setTimeout(() => callback('test-token'), 0); return 'widget'; },
        reset: () => setTimeout(() => callback('new-test-token'), 0), remove: () => {}
      };`,
    }),
  );
  let requestBody: Record<string, string> | undefined;
  let submissions = 0;
  await page.route('https://example.supabase.co/functions/v1/customer-inquiry', async route => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'content-type',
        },
      });
      return;
    }
    requestBody = route.request().postDataJSON();
    submissions += 1;
    await route.fulfill({
      status: submissions === 1 ? 503 : 200,
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: submissions === 1 ? { error: 'Your message could not be saved.' } : { message: 'Your message was sent.' },
    });
  });
  await page.goto('/404.html', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.src = '/customer-inquiry.js';
    script.dataset.pilotId = '4c311a3d-5b58-4c28-a7a2-398eddd44524';
    script.dataset.siteKey = 'test-site-key';
    script.dataset.endpoint = 'https://example.supabase.co/functions/v1/customer-inquiry';
    document.body.appendChild(script);
  });
  await page.getByRole('button', { name: 'Contact us' }).click();
  const form = page.getByRole('region', { name: 'Contact form' });
  await expect(form.getByText('Security check complete.')).toBeVisible();
  await form.getByLabel('Message').fill('I need help with a repair.');
  await form.getByRole('button', { name: 'Send inquiry' }).click();
  await expect(form.getByText('Please enter an email address or phone number.')).toBeVisible();
  expect(submissions).toBe(0);
  await form.getByLabel('Email').fill('visitor@example.com');
  await form.getByRole('button', { name: 'Send inquiry' }).click();
  await expect(form.getByText('Your message could not be saved.')).toBeVisible();
  await expect(form.getByRole('button', { name: 'Send inquiry' })).toBeEnabled();
  await form.getByRole('button', { name: 'Send inquiry' }).click();
  await expect(form.getByText('Your message was sent.')).toBeVisible();
  expect(requestBody).toMatchObject({
    pilotId: '4c311a3d-5b58-4c28-a7a2-398eddd44524',
    token: 'new-test-token', email: 'visitor@example.com', message: 'I need help with a repair.',
  });
});
