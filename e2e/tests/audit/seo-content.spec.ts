import { APIRequestContext, expect, test } from '@playwright/test';
import { openPage } from '../../support/checks';
import { env } from '../../support/env';
import { loadInventory, sitePages } from '../../support/inventory';

/**
 * Content quality report: things authors fix in Sitecore (metadata, headings, alt texts, external links).
 * Separate project (`npm run test:audit`), so a missing description never blocks a deploy.
 * Only presence is checked, never the wording.
 */
test.describe('SEO and content audit', () => {
  for (const sitePage of sitePages().filter((p) => p.status === 200)) {
    test(`${sitePage.path}: metadata, headings, alt texts`, async ({ page }) => {
      await openPage(page, sitePage.path);

      await expect.soft(page.locator('meta[name="description"]'), 'has a meta description').toHaveAttribute('content', /\S{10,}/);
      await expect.soft(page.locator('link[rel="canonical"]'), 'has a canonical URL').toHaveAttribute('href', /^https?:\/\//);
      await expect.soft(page.locator('meta[property="og:title"]'), 'has an Open Graph title').toHaveAttribute('content', /\S/);
      await expect.soft(page.locator('meta[property="og:image"]'), 'has an Open Graph image').toHaveAttribute('content', /\S/);
      await expect.soft(page.locator('meta[name="robots"][content*="noindex"]'), 'is indexable').toHaveCount(0);

      await expect.soft(page.locator('h1'), 'has exactly one h1').toHaveCount(1);

      const imagesWithoutAlt = await page.locator('main img:not([alt])').evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).src));
      expect.soft(imagesWithoutAlt, 'content images have an alt attribute').toEqual([]);
    });
  }

  test('sitemap URLs point to the public host', async () => {
    test.skip(!env.isProduction, 'only meaningful on production (E2E_PRODUCTION=true)');
    const hosts = loadInventory().sitemapHosts;
    expect(hosts, 'sitemap <loc> host').toEqual([new URL(env.baseUrl).host]);
  });

  test('llms.txt is configured', async ({ request }) => {
    const response = await request.get('/llms.txt');
    expect(response.status(), 'llms.txt content is set in Sitecore (Settings → Crawlers → LLMs.txt)').toBe(200);
  });

  test('external links are not gone', async ({ playwright }) => {
    test.setTimeout(300_000);
    const links = [...new Set(sitePages().flatMap((p) => p.externalLinks))];
    test.skip(links.length === 0, 'no external links');

    // A clean context: our own auth and bypass headers must never be sent to other sites
    const request = await playwright.request.newContext({ userAgent: BROWSER_USER_AGENT });
    const results = await mapWithConcurrency(links, LINK_CONCURRENCY, async (url) => ({ url, ...(await checkExternalLink(request, url)) }));
    await request.dispose();

    // Where authors find the link; a header/footer link is on every page, so the list is cut short
    const linkedFrom = (url: string) => {
      const paths = sitePages()
        .filter((p) => p.externalLinks.includes(url))
        .map((p) => p.path);
      return paths.length > 3 ? `${paths.slice(0, 3).join(', ')} and ${paths.length - 3} more pages` : paths.join(', ');
    };
    const describe = (r: (typeof results)[number]) => `${r.url} → ${r.status || r.error} (on ${linkedFrom(r.url)})`;

    // Sites that refuse or stall bots (McKinsey, news sites, LinkedIn's 999) are not reported as broken:
    // listed in the report only, to check by hand if needed
    const unverified = results.filter((r) => r.verdict === 'unverified');
    if (unverified.length)
      await test.info().attach('external links not verified (bot protection, timeouts)', { body: unverified.map(describe).join('\n') });

    expect
      .soft(results.filter((r) => r.verdict === 'gone').map(describe), 'external links that are gone (404/410, domain does not exist)')
      .toEqual([]);
  });
});

const BROWSER_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const LINK_CONCURRENCY = 6;

interface LinkCheck {
  status: number;
  error?: string;
  verdict: 'ok' | 'gone' | 'unverified';
}

/**
 * HEAD first (no body: some links are PDFs of hundreds of MB), then a one-byte GET for servers that do not
 * support HEAD. Only a definite answer counts as broken: 404/410, or a domain that no longer exists.
 */
const checkExternalLink = async (request: APIRequestContext, url: string): Promise<LinkCheck> => {
  const options = { maxRedirects: 5, timeout: 20_000, failOnStatusCode: false };
  try {
    let status = (await request.head(url, options)).status();
    if (status >= 400) status = (await request.get(url, { ...options, headers: { Range: 'bytes=0-0' } })).status();
    return { status, verdict: status === 404 || status === 410 ? 'gone' : status < 400 ? 'ok' : 'unverified' };
  } catch (error) {
    const message = (error as Error).message.split('\n')[0];
    return { status: 0, error: message, verdict: /ENOTFOUND|ECONNREFUSED/.test(message) ? 'gone' : 'unverified' };
  }
};

const mapWithConcurrency = async <T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> => {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
};
