import { expect, isIgnoredError, test } from '../../support/fixtures';
import { representativePages, sitePages } from '../../support/inventory';
import { S } from '../../support/selectors';
import { brokenImages, expectSiteLayout, horizontalOverflow, invalidJsonLd, openPage, scrollThroughPage, settle } from '../../support/checks';

/**
 * Every page from sitemap.xml, on desktop and on a phone: it answers 200, has header/content/footer,
 * loads without JS errors or broken assets, and does not scroll sideways.
 * New pages are picked up automatically when they appear in the sitemap.
 *
 * Pull requests render only the representative pages (one per section and component); the rest are
 * tagged @content and run against the deployed site, so a broken blog post does not block a code change.
 */
const representative = new Set(representativePages().map((p) => p.path));

test.describe('Every page', () => {
  for (const sitePage of sitePages()) {
    const tag = representative.has(sitePage.path) ? ['@smoke'] : ['@smoke', '@content'];
    test(`${sitePage.path} renders`, { tag }, async ({ page, siteErrors }) => {
      const response = await openPage(page, sitePage.path);
      expect(response.status(), `${sitePage.path} answers HTTP 200`).toBe(200);

      await test.step('header, content and footer', () => expectSiteLayout(page));

      await test.step('document basics', async () => {
        await expect.soft(page, 'has a title').toHaveTitle(/\S/);
        await expect.soft(page.locator('html'), 'html has a lang').toHaveAttribute('lang', /^[a-z]{2}/i);
        await expect.soft(page.locator(S.editingHint), 'no Pages editing hints on the live site').toHaveCount(0);
        expect.soft(await invalidJsonLd(page), 'structured data (JSON-LD) is valid JSON').toEqual([]);
      });

      await test.step('images and layout after scrolling the whole page', async () => {
        await scrollThroughPage(page);
        await settle(page);
        expect
          .soft(
            (await brokenImages(page)).filter((src) => !isIgnoredError(src)),
            'no broken images',
          )
          .toEqual([]);
        expect.soft(await horizontalOverflow(page), 'no horizontal scrolling').toBeLessThanOrEqual(1);
      });

      siteErrors.expectNone(sitePage.path);
    });
  }
});
