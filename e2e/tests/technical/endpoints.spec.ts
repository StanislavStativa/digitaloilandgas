import { expect, test } from '@playwright/test';
import { openPage } from '../../support/checks';
import { env } from '../../support/env';

/** Service endpoints of the rendering host (next.config.ts rewrites, src/app/api/*) and error handling */
test.describe('Technical endpoints', () => {
  test('robots.txt is served and lists the sitemap', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/plain');

    const body = await response.text();
    expect(body, 'robots.txt references a sitemap').toMatch(/^Sitemap:\s*\S+/im);

    if (env.isProduction) {
      // A leftover "Disallow: /" for all bots removes the site from search engines
      const generic = body.split(/^User-agent:\s*\*\s*$/im)[1]?.split(/^User-agent:/im)[0] ?? '';
      expect(generic, 'production robots.txt does not block all crawlers').not.toMatch(/^Disallow:\s*\/\s*$/im);
    }
  });

  test('sitemap.xml is valid and has no duplicates', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(/xml/);

    const xml = await response.text();
    expect(xml).toMatch(/<(urlset|sitemapindex)\b/);
    const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
    expect(locs.length, 'sitemap has entries').toBeGreaterThan(0);
    expect(locs.length - new Set(locs).size, 'duplicate sitemap entries').toBe(0);
  });

  test('a missing page answers 404 and offers a way back', async ({ page }) => {
    const response = await openPage(page, `/e2e-missing-page-${Date.now()}`);
    expect(response.status()).toBe(404);
    await expect(page.locator('a[href="/"]').first(), '404 page links to the home page').toBeAttached();
  });

  test('editing endpoints reject requests without the editing secret', async ({ request }) => {
    for (const path of ['/api/editing/render', '/api/editing/config']) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect.soft([401, 403, 404], `${path} is protected (got ${response.status()})`).toContain(response.status());
    }
  });

  test('blog index API rejects unsigned requests', async ({ request }) => {
    const response = await request.get('/api/blog-index?site=x&locale=en&root=00000000000000000000000000000000&sig=bad');
    expect(response.status()).toBe(404);
  });

  test('responses do not reveal the server technology', async ({ request }) => {
    const response = await request.get('/');
    expect(response.headers()['x-powered-by']).toBeUndefined();
  });
});
