import { expect, test, devices } from '@playwright/test';

// Runs against the production build; the dev server's unbundled modules aren't representative.
const targetUrl = process.env.SLOW_NETWORK_URL || 'https://planetlion.com/';

// Approximates DevTools "Slow 4G": ~400 kbps down, 400 ms latency.
const slow4g = { offline: false, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8, latency: 400 };

test.use({ ...devices['Pixel 7'] });

test.describe('slow network on a phone viewport', () => {
  test.setTimeout(120_000);

  test('landing page becomes usable and stays within the viewport', async ({ page, context }) => {
    const client = await context.newCDPSession(page);
    await client.send('Network.enable');
    await client.send('Network.emulateNetworkConditions', slow4g);

    const start = Date.now();
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 60_000 });
    const elapsed = Date.now() - start;
    console.log(`slow-4g time to first heading: ${elapsed} ms`);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, 'page must not scroll horizontally on mobile').toBeLessThanOrEqual(1);
  });
});
