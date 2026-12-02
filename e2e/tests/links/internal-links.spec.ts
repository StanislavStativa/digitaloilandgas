import { expect, test } from '@playwright/test';
import { brokenUrls, expectAnchorsExist } from '../../support/checks';
import { env } from '../../support/env';
import { sitePages } from '../../support/inventory';

/**
 * Broken internal links: every same-origin link found on every page must answer below 400,
 * and links with an anchor must point to an element that exists. Links are taken from the
 * server-rendered HTML during global setup, so this runs without a browser.
 * Links are authored content: @content, not run on pull requests.
 */
test.describe('Internal links', { tag: '@content' }, () => {
  for (const sitePage of sitePages().filter((p) => p.status === 200)) {
    test(`links on ${sitePage.path} work`, async ({ request }) => {
      const urls = sitePage.internalLinks.map((link) => `${env.baseUrl}${link}`);
      expect(await brokenUrls(request, urls), `broken links on ${sitePage.path}`).toEqual([]);
    });
  }

  const anchors = [...new Set(sitePages().flatMap((p) => p.anchorLinks))];
  test('anchor links point to existing sections', async ({ page }) => {
    test.skip(anchors.length === 0, 'no anchor links on the site');

    const linkedFrom = (href: string) =>
      sitePages()
        .filter((p) => p.anchorLinks.includes(href))
        .map((p) => p.path);
    await expectAnchorsExist(page, anchors, (href) => {
      const sources = linkedFrom(href);
      return sources.length ? sources : linkedFrom(decodeURIComponent(href));
    });
  });
});
