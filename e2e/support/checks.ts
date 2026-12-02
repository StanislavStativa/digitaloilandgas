import { APIRequestContext, Page, Response } from '@playwright/test';
import { expect } from './fixtures';
import { S } from './selectors';

/** Opens a page and returns the final response (after redirects) */
export const openPage = async (page: Page, path: string): Promise<Response> => {
  const response = await page.goto(path, { waitUntil: 'load' });
  expect(response, `no response for ${path}`).not.toBeNull();
  return response!;
};

/** Waits for the network to settle, without failing on long-lived requests (video streams, analytics) */
export const settle = async (page: Page, timeout = 5_000) => {
  await page.waitForLoadState('networkidle', { timeout }).catch(() => undefined);
};

/**
 * The page frame: header with navigation and links, main content with components, footer with links.
 * Structural checks only, so they survive any text change.
 */
export const expectSiteLayout = async (page: Page) => {
  const header = page.locator(S.header);
  const main = page.locator(S.main);
  const footer = page.locator(S.footer);

  await expect.soft(header, 'header is visible').toBeVisible();
  await expect.soft(page.locator(S.navigation), 'header has the navigation').toHaveCount(1);
  await expect.soft(page.locator(`${S.navList} > li`), 'navigation has items').not.toHaveCount(0);
  await expect.soft(page.locator(S.logoLink).first(), 'header has a logo linking to the home page').toBeAttached();

  await expect.soft(main, 'main content is visible').toBeVisible();
  await expect.soft(main.locator('.component').first(), 'main content has components').toBeAttached();

  await expect.soft(footer, 'footer is visible').toBeVisible();
  await expect.soft(page.locator(S.footerComponent), 'footer component is rendered').toHaveCount(1);
  await expect.soft(footer.locator('a[href]').first(), 'footer has links').toBeAttached();
};

/** Scrolls through the page so lazy images, videos and in-view animations load, then back to the top */
export const scrollThroughPage = async (page: Page) => {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((resolve) => setTimeout(resolve, 150));
    window.scrollTo(0, 0);
  });
};

/** Images that finished loading but have no pixels (broken URL or format). SVGs are covered by the HTTP checks. */
export const brokenImages = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.images)
      .filter((img) => img.complete && img.currentSrc && img.naturalWidth === 0 && !/\.svg(\?|$)/i.test(img.currentSrc))
      .map((img) => img.currentSrc),
  );

/** Pixels the page can be scrolled sideways by: a layout bug, mostly visible on mobile */
export const horizontalOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Structured data blocks that are not valid JSON */
export const invalidJsonLd = async (page: Page) => {
  const blocks = await page.locator(S.jsonLd).allTextContents();
  return blocks.filter((block) => {
    try {
      JSON.parse(block);
      return false;
    } catch {
      return true;
    }
  });
};

/**
 * Links like "/Who-we-are#meet-the-team" must point to an element with that id.
 * Grouped by page, so each page is opened once.
 */
export const expectAnchorsExist = async (page: Page, hrefs: string[], linkedFrom?: (href: string) => string[]) => {
  const byPath = new Map<string, Set<string>>();
  for (const href of hrefs) {
    const [path, hash] = href.split('#');
    if (!hash) continue;
    byPath.set(path || '/', (byPath.get(path || '/') ?? new Set()).add(decodeURIComponent(hash)));
  }

  for (const [path, ids] of byPath) {
    await openPage(page, path);
    for (const id of ids) {
      const sources = linkedFrom?.(`${path}#${encodeURIComponent(id)}`) ?? [];
      const from = sources.length ? ` (linked from ${sources.join(', ')})` : '';
      await expect.soft(page.locator(`[id="${id}"]`), `section #${id} exists on ${path}${from}`).not.toHaveCount(0);
    }
  }
};

/** HTTP status of a URL, cached per worker: the same header/footer links appear on every page */
const statusCache = new Map<string, Promise<number>>();

export const urlStatus = (request: APIRequestContext, url: string, timeout = 30_000): Promise<number> => {
  if (!statusCache.has(url)) {
    statusCache.set(
      url,
      request
        .get(url, { maxRedirects: 5, timeout, failOnStatusCode: false })
        .then((response) => response.status())
        .catch(() => 0),
    );
  }
  return statusCache.get(url)!;
};

/** Checks a set of URLs and returns the ones that do not work ("url → status") */
export const brokenUrls = async (request: APIRequestContext, urls: string[], isBroken = (status: number) => status === 0 || status >= 400) => {
  const results = await Promise.all(urls.map(async (url) => ({ url, status: await urlStatus(request, url) })));
  return results.filter((result) => isBroken(result.status)).map((result) => `${result.url} → ${result.status || 'no response'}`);
};
