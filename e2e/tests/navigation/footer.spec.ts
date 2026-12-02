import { expect, test } from '../../support/fixtures';
import { brokenUrls, expectSiteLayout, openPage } from '../../support/checks';
import { env } from '../../support/env';
import { normalizePath } from '../../support/inventory';
import { S } from '../../support/selectors';

test.describe('Footer (desktop)', () => {
  test.beforeEach(async ({ page }) => {
    await openPage(page, '/');
  });

  test('navigation groups are shown as columns with links', async ({ page }) => {
    const groups = page.locator(S.footerGroup);
    await expect(groups, 'footer has navigation groups').not.toHaveCount(0);

    // Desktop: no accordion buttons, every group's links are visible
    for (const group of await groups.all()) {
      await expect.soft(group.locator(S.footerToggle), 'accordion toggle is hidden on desktop').toBeHidden();
      await expect.soft(group.locator(`${S.footerPanel} a[href]`).first(), 'group links are visible').toBeVisible();
    }
  });

  // Footer links are authored in Sitecore (@content)
  test('internal footer links lead to working pages', { tag: '@content' }, async ({ page, request }) => {
    const hrefs = await page.locator('footer a[href]').evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
    const internal = [...new Set(hrefs.filter((href) => href.startsWith(env.origin)).map((href) => href.split('#')[0]))];
    test.skip(internal.length === 0, 'the footer has no internal links');

    expect(await brokenUrls(request, internal), 'broken footer links').toEqual([]);
  });

  test('a footer link navigates', async ({ page }) => {
    const hrefs = await page.locator(S.footerLink).evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
    const index = hrefs.findIndex((href) => href.startsWith(env.origin) && !href.includes('#') && normalizePath(href) !== '/');
    test.skip(index === -1, 'no internal footer link to another page');

    await page.locator(S.footerLink).nth(index).click();
    await page.waitForURL((url) => normalizePath(url.href) === normalizePath(hrefs[index]));
    await expectSiteLayout(page);
  });

  test('social links are accessible and open safely', async ({ page }) => {
    const links = page.locator(S.footerSocialLink);
    test.skip((await links.count()) === 0, 'no social links');

    for (const link of await links.all()) {
      await expect.soft(link, 'social link has an accessible name').toHaveAttribute('aria-label', /\S/);
      await expect.soft(link, 'social link is an absolute URL').toHaveAttribute('href', /^https?:\/\//);
      if ((await link.getAttribute('target')) === '_blank') {
        await expect.soft(link, 'new-tab link has rel="noopener"').toHaveAttribute('rel', /noopener/);
      }
    }
  });
});
