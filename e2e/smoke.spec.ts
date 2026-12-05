import { expect, test } from '@playwright/test';

test('landing page renders the primary marketing sections', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The AI answering service for plumbers, HVAC and local trades' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How it works', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Meet your AI employees', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Frequently asked questions', exact: true })).toBeVisible();
});

test('About footer link opens the company overview', async ({ page }) => {
  await page.goto('/');
  await page.locator('footer').getByRole('link', { name: 'About', exact: true }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('heading', { name: 'About WorkforceAI' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Built for the realities of service work' })).toBeVisible();
});

test('public links are crawlable and update contact metadata during navigation', async ({ page }) => {
  await page.goto('/');
  const contact = page.getByRole('link', { name: 'Contact', exact: true });
  await expect(contact).toHaveAttribute('href', '/contact');
  await contact.click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page).toHaveTitle('Contact WorkforceAI | Support and Product Questions');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://planetlion.com/contact');
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveTitle('AI Answering Service for Local Trades | WorkforceAI');
});

test('company hub is available from the mobile navigation', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle menu' }).click();
  await page.locator('header').getByRole('link', { name: 'About', exact: true }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('complementary', { name: 'Related' }).getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByText('About WorkforceAI')).toHaveAttribute('aria-current', 'page');
});

test('mobile landing controls have usable tap targets', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const targets = page.locator('header button[aria-label="Toggle menu"], main summary, footer a, footer button');
  for (const target of await targets.all()) {
    if (await target.isVisible()) {
      const box = await target.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
  }
  await page.getByRole('button', { name: 'Toggle menu' }).click();
  await expect(page.locator('header').getByRole('link', { name: 'About', exact: true })).toBeVisible();
});

test('unknown paths show the 404 page', async ({ page }) => {
  await page.goto('/does-not-exist');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page.getByRole('button', { name: /back to home/i })).toBeVisible();
});

test('audit form blocks incomplete first step and accepts valid first step', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /free ai audit/i }).first().click();
  await expect(page.getByRole('heading', { name: /find your missed revenue/i })).toBeVisible();

  const continueButton = page.getByRole('button', { name: 'Continue' });
  await expect(continueButton).toBeDisabled();

  await page.getByPlaceholder('John Smith').fill('Jane Doe');
  await page.getByPlaceholder('Smith Plumbing Co.').fill('Jane Plumbing');
  await page.getByPlaceholder('john@smithplumbing.com').fill('jane@example.com');
  await page.locator('select').selectOption({ label: 'Plumbing' });
  await expect(continueButton).toBeEnabled();
});

test('public navigation returns home from audit page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /free ai audit/i }).first().click();
  await page.getByRole('button', { name: /workforceai/i }).first().click();
  await expect(page.getByRole('heading', { name: 'The AI answering service for plumbers, HVAC and local trades' })).toBeVisible();
});
