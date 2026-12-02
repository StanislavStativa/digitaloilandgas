import { Locator, Page } from '@playwright/test';
import { expect, test } from '../../support/fixtures';
import { brokenUrls, expectAnchorsExist, expectSiteLayout, openPage } from '../../support/checks';
import { normalizePath } from '../../support/inventory';
import { S } from '../../support/selectors';

interface NavItem {
  index: number;
  href: string;
  hasChildren: boolean;
}

const topLevelItems = (page: Page) => page.locator(S.topLevelItem);

const readNavItems = async (page: Page): Promise<NavItem[]> =>
  topLevelItems(page).evaluateAll((items) =>
    items.map((item, index) => ({
      index,
      href: item.querySelector(':scope > .navigation-title > a')?.getAttribute('href') ?? '',
      hasChildren: item.classList.contains('has-children'),
    })),
  );

/**
 * Clicks a link and waits for the client-side navigation: URL changed and the main content replaced.
 * The link's own URL or a redirect from it both count (e.g. a section like /Insights redirecting to /Insights/Blog).
 */
const clickAndExpectNavigation = async (page: Page, link: Locator, href: string) => {
  const contentBefore = await page.locator(S.main).innerHTML();
  const target = normalizePath(href);
  const isTargetOrRedirect = (path: string) => path === target || (target !== '/' && path.startsWith(`${target}/`));

  await link.click();
  await page.waitForURL((url) => isTargetOrRedirect(normalizePath(url.href)), { timeout: 15_000 });
  await expect.poll(() => page.locator(S.main).innerHTML(), { message: `content changes after opening ${href}` }).not.toBe(contentBefore);
};

test.describe('Header navigation (desktop)', () => {
  test.beforeEach(async ({ page }) => {
    await openPage(page, '/');
  });

  // The menu is built from the content tree: a removed page is an authoring issue (@content)
  test('every navigation link (incl. submenus) leads to a working page', { tag: '@content' }, async ({ page, request }) => {
    const hrefs = await page.locator(`${S.navList} a[href]`).evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
    expect(hrefs.length, 'navigation has links').toBeGreaterThan(0);

    const urls = [...new Set(hrefs.map((href) => href.split('#')[0]))];
    expect(await brokenUrls(request, urls), 'broken navigation links').toEqual([]);
  });

  test('top-level items open their pages and become "current"', async ({ page, siteErrors }) => {
    const items = await readNavItems(page);
    expect(items.length).toBeGreaterThan(0);

    for (const item of items.filter((i) => i.href && !i.href.includes('#'))) {
      await test.step(`item #${item.index + 1} → ${item.href}`, async () => {
        // Start from a different page, so a click always means a real navigation
        const start = normalizePath(item.href) === '/' ? items.find((i) => normalizePath(i.href) !== '/')?.href : '/';
        if (start && normalizePath(page.url()) !== normalizePath(start)) await openPage(page, start);

        const navItem = topLevelItems(page).nth(item.index);
        await clickAndExpectNavigation(page, navItem.locator(S.itemLink), item.href);

        await expectSiteLayout(page);
        await expect.soft(topLevelItems(page).nth(item.index), 'the opened item is highlighted').toHaveClass(/\bcurrent\b/);
      });
    }

    siteErrors.expectNone('navigation');
  });

  test('items with a submenu are buttons that open it, not links', async ({ page }) => {
    const items = (await readNavItems(page)).filter((item) => item.hasChildren);
    test.skip(items.length === 0, 'the navigation has no submenus');

    for (const item of items) {
      const navItem = topLevelItems(page).nth(item.index);
      await expect.soft(navItem.locator(S.itemLink), `item #${item.index + 1} has no link`).toHaveCount(0);

      const toggle = navItem.locator(S.itemToggle);
      await toggle.click();
      await expect(toggle, 'click opens the submenu').toHaveAttribute('aria-expanded', 'true');
      await expect(navItem.locator(S.submenu)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(toggle, 'Escape closes it').toHaveAttribute('aria-expanded', 'false');
    }
  });

  test('submenus open on hover and their links navigate', async ({ page }) => {
    const items = (await readNavItems(page)).filter((item) => item.hasChildren);
    test.skip(items.length === 0, 'the navigation has no submenus');

    for (const item of items) {
      await test.step(`submenu of item #${item.index + 1}`, async () => {
        await openPage(page, '/');
        const navItem = topLevelItems(page).nth(item.index);
        const submenu = navItem.locator(S.submenu);

        await expect(submenu, 'submenu is hidden until hovered').toBeHidden();
        await navItem.hover();
        await expect(submenu, 'submenu opens on hover').toBeVisible();

        // First submenu link that leads to another page (anchors are checked separately)
        const hrefs = await submenu.locator('a[href]').evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
        const index = hrefs.findIndex((href) => href && !href.includes('#') && normalizePath(href) !== '/');
        if (index === -1) return;

        await clickAndExpectNavigation(page, submenu.locator('a[href]').nth(index), hrefs[index]);
        await expectSiteLayout(page);
      });
    }
  });

  test('anchor links in the navigation point to existing sections', { tag: '@content' }, async ({ page }) => {
    const hrefs = await page.locator(`${S.navList} a[href*="#"]`).evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    test.skip(hrefs.length === 0, 'the navigation has no anchor links');

    await expectAnchorsExist(page, [...new Set(hrefs)]);
  });

  test('the logo leads to the home page', async ({ page }) => {
    const items = await readNavItems(page);
    const other = items.find((item) => item.href && normalizePath(item.href) !== '/' && !item.href.includes('#'));
    test.skip(!other, 'no page other than home in the navigation');

    await openPage(page, other!.href);
    await clickAndExpectNavigation(page, page.locator(S.logoLink).first(), '/');
    await expectSiteLayout(page);
  });

  test('browser back and forward work', async ({ page }) => {
    // Home → a page from the menu → home again via the logo, then back and forward through that history
    const item = (await readNavItems(page)).find((i) => i.href && normalizePath(i.href) !== '/' && !i.href.includes('#'));
    test.skip(!item, 'no page other than home linked from the top level of the navigation');

    await clickAndExpectNavigation(page, topLevelItems(page).nth(item!.index).locator(S.itemLink), item!.href);
    await clickAndExpectNavigation(page, page.locator(S.logoLink).first(), '/');

    await page.goBack();
    await expect(page).toHaveURL((url) => normalizePath(url.href) === normalizePath(item!.href));
    await expectSiteLayout(page);

    await page.goForward();
    await expect(page).toHaveURL((url) => normalizePath(url.href) === '/');
    await expectSiteLayout(page);
  });
});
