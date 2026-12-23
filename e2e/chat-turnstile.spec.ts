import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ timeout: 60_000 });

const scriptUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const frameUrl = 'https://challenges.cloudflare.com/chat-test-frame';

async function mockTurnstile(page: Page, failFirst = false) {
  let attempts = 0;
  await page.route(scriptUrl, route => {
    if (failFirst && attempts++ === 0) return route.abort('connectionfailed');
    return route.fulfill({
    contentType: 'application/javascript',
    body: `window.turnstile = {
      render(container, options) {
        const frame = document.createElement('iframe');
        frame.title = 'Cloudflare security check';
        frame.src = '${frameUrl}';
        frame.width = options.size === 'compact' ? '150' : '300';
        frame.height = options.size === 'compact' ? '140' : '65';
        container.appendChild(frame);
        window.chatChallenge = options;
        window.addEventListener('message', (event) => {
          if (event.origin !== 'https://challenges.cloudflare.com') return;
          if (event.data === 'verify') options.callback('chat-test-token');
          if (event.data === 'expire') options['expired-callback']();
        });
        return 'chat-widget';
      },
      remove() {}
    };`,
    });
  });
  await page.route(frameUrl, route => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><button onclick="parent.postMessage('verify', '*')">Complete check</button>
      <button onclick="parent.postMessage('expire', '*')">Expire check</button>`,
  }));
}

async function openChat(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Open chat' }).click();
  await expect(page.getByRole('button', { name: 'Close chat' })).toBeVisible();
}

test('chat displays the challenge frame and sends only with a fresh verified token', async ({ page }) => {
  await mockTurnstile(page);
  let requests = 0;
  let requestBody: Record<string, unknown> | undefined;
  await page.route('**/functions/v1/ai-chat', async route => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'content-type, authorization',
      } });
      return;
    }
    requests++;
    requestBody = route.request().postDataJSON();
    await route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: { reply: 'Chat reply' } });
  });

  await openChat(page);
  await page.getByPlaceholder('Type a message...').fill('Test chat message');
  await page.getByRole('button', { name: 'Send message' }).click();
  expect(requests).toBe(0);
  const verification = page.getByRole('group', { name: 'Security verification' });
  await expect(verification).toBeVisible();
  await expect(page.getByText('Complete the security check to send a message.')).toBeVisible();
  const challenge = page.frameLocator('iframe[title="Cloudflare security check"]');
  await expect(challenge.getByRole('button', { name: 'Complete check' })).toBeVisible();
  await expect(verification.locator('iframe')).toHaveAttribute('width', '300');
  expect(requests).toBe(0);

  await challenge.getByRole('button', { name: 'Complete check' }).click();
  await expect(page.getByText('Security check complete. You can send your message.')).toBeVisible();
  await challenge.getByRole('button', { name: 'Expire check' }).click();
  await expect(page.getByText('Complete the security check to send a message.')).toBeVisible();
  await page.getByRole('button', { name: 'Send message' }).click();
  expect(requests).toBe(0);

  await challenge.getByRole('button', { name: 'Complete check' }).click();
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Chat reply', { exact: true })).toBeVisible();
  expect(requests).toBe(1);
  expect(requestBody).toMatchObject({ turnstileToken: 'chat-test-token', messages: [{ role: 'user', content: 'Test chat message' }] });
  await expect(verification).toHaveCount(0);

  await page.getByPlaceholder('Type a message...').fill('Second message');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(verification).toBeVisible();
  expect(requests).toBe(1);
});

test('chat keeps the challenge inside a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await mockTurnstile(page);
  await openChat(page);
  await page.getByRole('button', { name: 'Verify before sending' }).click();
  const verification = page.getByRole('group', { name: 'Security verification' });
  const frame = verification.locator('iframe');
  await expect(frame).toHaveAttribute('width', '150');
  await expect(frame).toHaveAttribute('height', '140');
  await expect(page.frameLocator('iframe').getByRole('button', { name: 'Complete check' })).toBeVisible();
  const box = await frame.boundingBox();
  const chat = await page.getByRole('button', { name: 'Close chat' }).locator('../..').boundingBox();
  expect(box).not.toBeNull();
  expect(chat).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  expect(box!.y).toBeGreaterThanOrEqual(chat!.y);
  expect(box!.y + box!.height).toBeLessThanOrEqual(568);
});

test('chat can retry after a failed challenge script load', async ({ page }) => {
  await mockTurnstile(page, true);
  await openChat(page);
  await page.getByRole('button', { name: 'Verify before sending' }).click();
  await expect(page.getByRole('alert')).toHaveText('Security verification could not load. Check your connection and try again.');
  await page.getByRole('button', { name: 'Retry security check' }).click();
  await expect(page.frameLocator('iframe').getByRole('button', { name: 'Complete check' })).toBeVisible();
});

test('live Cloudflare creates a chat frame without sending a message', async ({ page }) => {
  test.skip(process.env.CHAT_TURNSTILE_LIVE_TEST !== 'true', 'Set CHAT_TURNSTILE_LIVE_TEST=true to check the real Cloudflare challenge.');
  test.setTimeout(45_000);
  await page.route('**/functions/v1/ai-chat', route => route.abort());
  const target = process.env.CHAT_TURNSTILE_LIVE_URL;
  if (target) {
    const url = new URL(target);
    if (url.protocol !== 'https:' || (url.hostname !== 'planetlion.com' && url.hostname !== 'www.planetlion.com')) {
      throw new Error('CHAT_TURNSTILE_LIVE_URL must use the production WorkforceAI hostname over HTTPS.');
    }
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Open chat' }).click();
  } else {
    await openChat(page);
  }
  const framePromise = page.waitForEvent('framenavigated', {
    predicate: frame => frame.url().startsWith('https://challenges.cloudflare.com/'),
    timeout: 20_000,
  });
  await page.getByRole('button', { name: 'Verify before sending' }).click();
  const frame = await framePromise;
  expect(frame.url()).toContain('/turnstile/');
  await expect(page.getByText(/Complete the security check|Security check complete/)).toBeVisible();
});
