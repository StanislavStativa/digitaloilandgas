import { expect, test } from '../../support/fixtures';
import { expectSiteLayout, openPage } from '../../support/checks';
import { normalizePath } from '../../support/inventory';
import { S } from '../../support/selectors';

test.describe('Mobile menu', () => {
  test.beforeEach(async ({ page }) => {
    await openPage(page, '/');
  });

  test('hamburger opens and closes the menu', async ({ page }) => {
    const hamburger = page.locator(S.hamburger);
    const list = page.locator(S.navList);

    await expect(hamburger).toBeVisible();
    await expect(list, 'menu is closed initially').toBeHidden();

    await hamburger.click();
    await expect(hamburger).toHaveAttribute('aria-expanded', 'true');
    await expect(list, 'menu opens').toBeVisible();
    await expect(page.locator('body'), 'page scroll is locked').toHaveClass(/\bnavigation-open\b/);

    await hamburger.click();
    await expect(hamburger).toHaveAttribute('aria-expanded', 'false');
    await expect(list, 'menu closes').toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/\bnavigation-open\b/);
  });

  test('a parent item expands its submenu instead of navigating', async ({ page }) => {
    const parent = page.locator(`${S.topLevelItem}.has-children`).first();
    test.skip((await parent.count()) === 0, 'no submenus');

    await page.locator(S.hamburger).click();
    const urlBefore = page.url();
    const submenu = parent.locator(S.submenu);

    await expect(submenu).toBeHidden();
    await expect(parent.locator(S.itemLink), 'a parent item is not a link').toHaveCount(0);
    await parent.locator(S.itemToggle).click();
    await expect(submenu, 'submenu expands').toBeVisible();
    await expect(parent.locator(S.itemToggle)).toHaveAttribute('aria-expanded', 'true');
    expect(page.url(), 'tapping a parent does not navigate').toBe(urlBefore);

    await parent.locator(S.itemToggle).click();
    await expect(submenu, 'submenu collapses').toBeHidden();
  });

  test('a menu link navigates and closes the menu', async ({ page, siteErrors }) => {
    await page.locator(S.hamburger).click();

    // A submenu link to another page (or a top-level item without children)
    const parent = page.locator(`${S.topLevelItem}.has-children`).first();
    let link = page.locator(`${S.topLevelItem}:not(.has-children):not(.current)`).locator(S.itemLink).first();
    if ((await parent.count()) > 0) {
      await parent.locator(S.itemToggle).click();
      link = parent.locator(`${S.submenu} a[href]:not([href*="#"])`).first();
    }
    const href = (await link.getAttribute('href')) ?? '';
    test.skip(!href || normalizePath(href) === '/', 'no menu link to another page');

    await link.click();
    await page.waitForURL((url) => normalizePath(url.href) === normalizePath(href));
    await expect(page.locator(S.hamburger), 'menu closes after navigation').toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator(S.navList)).toBeHidden();
    await expectSiteLayout(page);

    siteErrors.expectNone('mobile navigation');
  });
});

test.describe('Mobile footer', () => {
  test('navigation groups work as an accordion', async ({ page }) => {
    await openPage(page, '/');
    const groups = page.locator(S.footerGroup);
    const count = await groups.count();
    test.skip(count === 0, 'no footer navigation groups');

    const first = groups.nth(0);
    const firstLinks = first.locator(`${S.footerPanel} a[href]`).first();

    await expect(first.locator(S.footerToggle)).toBeVisible();
    await expect(firstLinks, 'groups start collapsed').toBeHidden();

    await first.locator(S.footerToggle).click();
    await expect(first.locator(S.footerToggle)).toHaveAttribute('aria-expanded', 'true');
    await expect(first.locator(S.footerPanel)).toHaveAttribute('data-state', 'open');
    if ((await first.locator(`${S.footerPanel} a[href]`).count()) > 0) await expect(firstLinks, 'links appear').toBeVisible();

    if (count > 1) {
      const second = groups.nth(1);
      await second.locator(S.footerToggle).click();
      await expect(second.locator(S.footerPanel)).toHaveAttribute('data-state', 'open');
      await expect(first.locator(S.footerPanel), 'only one group is open at a time').toHaveAttribute('data-state', 'closed');
    }

    await groups
      .nth(count > 1 ? 1 : 0)
      .locator(S.footerToggle)
      .click();
    await expect(groups.nth(count > 1 ? 1 : 0).locator(S.footerPanel), 'a group can be closed again').toHaveAttribute('data-state', 'closed');
  });
});
