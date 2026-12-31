import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { buildSchema, parse, validate } from 'graphql';
import { readFileSync } from 'node:fs';

test('static assets serve usable responses to agents and browsers', async ({ request }) => {
  for (const [route, mime] of [
    ['/docs', 'text/html'], ['/guides/add-a-module.md', 'text/markdown'], ['/docs.md', 'text/markdown'],
    ['/llms.txt', 'text/plain'], ['/llms-full.txt', 'text/plain'], ['/schema.graphql', 'text/plain'],
    ['/openapi.json', 'application/json'], ['/sitemap.xml', 'application/xml'],
  ]) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(200);
    expect(response.headers()['content-type'], route).toContain(mime);
  }
  expect((await request.get('/missing-guide/')).status()).toBe(404);
});

test('homepage examples switch, copy, and match the schema', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Rust APIs');
  await page.getByRole('tab', { name: 'REST' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('/api/v1/auth/sign-up');
  await page.keyboard.press('ArrowRight');
  await page.getByRole('tabpanel').getByRole('button').click();
  const query = await page.evaluate(() => navigator.clipboard.readText());
  expect(query).toContain('mutation');
  const schema = buildSchema(readFileSync('dist/schema.graphql', 'utf8'));
  expect(validate(schema, parse(query))).toEqual([]);
  await page.getByRole('link', { name: 'Get started' }).click();
  await expect(page).toHaveURL(/\/docs\/$/);
});

test('search loads only on demand, hits a specific heading, and supports the keyboard', async ({ page }) => {
  let downloads = 0;
  page.on('request', r => { if (r.url().endsWith('/search.json')) downloads++; });
  await page.goto('/');
  expect(downloads).toBe(0);
  await page.keyboard.press('Control+k');
  const field = page.getByRole('searchbox', { name: 'Search query' });
  await expect(field).toBeFocused();
  await field.fill('placeOrder');
  await expect(page.locator('#results a').first()).toHaveAttribute('href','/api/mutations/#placeorder');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#results a').nth(1)).toHaveClass('selected');
  await field.fill('Add a module');
  await expect(page.locator('#results a').first()).toHaveAttribute('href','/guides/add-a-module/');
  await field.fill('DATABASE_URL');
  await expect(page.locator('#results a').first()).toHaveAttribute('href','/docs/configuration/#env-database_url');
  await page.keyboard.press('Enter');
  await expect(page.locator('tr:target')).toContainText('DATABASE_URL');
  await page.locator('#filter-variables').fill('APP_GRAPHIQL');
  await expect(page.locator('.prose tbody tr:visible')).toHaveCount(1);
  expect(downloads).toBe(1);
  await page.locator('#filter-variables').blur();
  await page.keyboard.press('/');
  await field.fill('zzzxzzzyxxx');
  await expect(page.locator('.search-label')).toContainText('No results');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('copy Markdown and agent prompt, persist the theme', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/guides/add-a-module/');
  await page.getByRole('button', { name: 'Copy page', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Markdown');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(readFileSync('dist/guides/add-a-module.md','utf8'));
  await page.locator('#copy-menu summary').click();
  await page.getByText('Copy prompt for AI').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('https://bento-rs.dev/guides/add-a-module.md');
  await page.getByRole('button', { name: 'Toggle color theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
});

test('mobile navigation and table of contents', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page.locator('#navigation').getByText('Docs').click();
  await page.getByRole('button', { name: 'On this page' }).click();
  await page.locator('#rail').getByText('Get the code').click();
  await expect(page).toHaveURL(/#1-get-the-code$/);
  await page.locator('.doc-mobile button').first().click();
  await page.locator('#side').getByText('Your first request').click();
  await expect(page).toHaveURL(/\/docs\/first-request\/$/);
  for (const route of ['/', '/docs/', '/guides/', '/docs/layers/', '/api/auth/', '/api/schemas/', '/ai/', '/guides/add-a-module/']) {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBe(375);
  }
});

test('docs work without client JS', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('http://127.0.0.1:8789/docs/');
  await expect(page.locator('main')).toContainText('cargo run -p server');
  await page.locator('.pagination .next').click();
  await expect(page.locator('main')).toContainText('totalCents');
  await page.close();
});

test('architecture diagrams fit the page and expand on demand', async ({ page }) => {
  await page.goto('/docs/layers/');
  const diagram = page.locator('figure.diagram').first();
  expect(await diagram.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await diagram.getByRole('button', { name: 'Expand diagram' }).click();
  await expect(page.locator('#diagram-modal svg')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(diagram.locator('svg')).toBeVisible();
});

for (const route of ['/', '/docs/', '/ai/', '/api/orders/']) {
  test('accessibility ' + route, async ({ page }) => {
    await page.goto(route);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    expect(violations.map(v => [v.id, v.nodes.slice(0,2).map(n => [n.target,n.failureSummary])])).toEqual([]);
  });
}
