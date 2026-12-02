import { Page } from '@playwright/test';
import { expect, test } from '../../support/fixtures';
import { openPage } from '../../support/checks';
import { Feature, pagesWith } from '../../support/inventory';

/**
 * Interactive components, each tested on the first page that shows it (found in the site inventory).
 * If authors remove or hide a component everywhere, its test is skipped, not failed.
 */
const MAX_CANDIDATES = 5;

const visible = (page: Page, selector: string) => page.locator(selector).filter({ visible: true });

/**
 * Opens the first page where the component is actually shown and returns its path. Being in the HTML
 * is not enough: authors can hide the column it sits in (e.g. the d-none style on a Column Splitter).
 */
const openPageShowing = async (page: Page, feature: Feature, selector: string, name: string): Promise<string> => {
  for (const candidate of pagesWith(feature).slice(0, MAX_CANDIDATES)) {
    await openPage(page, candidate.path);
    if ((await visible(page, selector).count()) > 0) return candidate.path;
  }
  test.skip(true, `no page shows the ${name}`);
  return '';
};

test.describe('Interactive components', () => {
  test('Accordion: items expand and collapse', async ({ page, siteErrors }) => {
    const path = await openPageShowing(page, 'accordion', '.accordion-component .accordion__trigger', 'Accordion');

    const trigger = visible(page, '.accordion-component .accordion__trigger').first();
    const panel = page.locator(`[id="${await trigger.getAttribute('aria-controls')}"]`);
    const wasOpen = (await trigger.getAttribute('aria-expanded')) === 'true';

    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', String(!wasOpen));
    await expect(panel).toHaveAttribute('data-state', wasOpen ? 'closed' : 'open');

    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', String(wasOpen));
    await expect(panel).toHaveAttribute('data-state', wasOpen ? 'open' : 'closed');

    siteErrors.expectNone(path);
  });

  test('FAQ: questions toggle their answers', async ({ page }) => {
    const path = await openPageShowing(page, 'faq', '.faq__toggle', 'FAQ');

    const toggle = visible(page, '.faq__toggle').first();
    const answer = page.locator(`[id="${await toggle.getAttribute('aria-controls')}"]`);
    const wasOpen = (await toggle.getAttribute('aria-expanded')) === 'true';

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', String(!wasOpen));
    await (wasOpen ? expect(answer).toBeHidden() : expect(answer).toBeVisible());
  });

  test('Image Slider: arrows and dots change the slide', async ({ page, siteErrors }) => {
    const path = await openPageShowing(page, 'imageSlider', '.image-slider', 'Image Slider');

    const slider = visible(page, '.image-slider').first();
    const dots = slider.locator('.image-slider__dot');
    test.skip((await dots.count()) < 2, 'the slider has a single slide');

    await slider.scrollIntoViewIfNeeded();
    await dots.nth(1).click();
    await expect(dots.nth(1), 'dot selects slide 2').toHaveAttribute('aria-current', 'true');
    await expect(slider.locator('.image-slider__slide').nth(1)).not.toHaveAttribute('aria-hidden', 'true');

    const prev = slider.locator('.image-slider__arrow--prev');
    const next = slider.locator('.image-slider__arrow--next');
    if (await prev.isVisible()) {
      await prev.click();
      await expect(dots.nth(0), 'previous arrow goes back').toHaveAttribute('aria-current', 'true');
      await next.click();
      await expect(dots.nth(1), 'next arrow goes forward').toHaveAttribute('aria-current', 'true');
    }

    siteErrors.expectNone(path);
  });

  test('Content List (interactive): selecting an item shows it', async ({ page }) => {
    const path = await openPageShowing(page, 'contentSwitcher', '.interactive-content-list', 'interactive Content List');

    const list = visible(page, '.interactive-content-list').first();
    const buttons = list.locator('.interactive-content-list__select');
    test.skip((await buttons.count()) < 2, 'a single item');

    // Desktop shows item buttons, phones show dots: use whichever is visible
    const target = (await buttons.nth(1).isVisible()) ? buttons.nth(1) : list.locator('.interactive-content-list__dot').nth(1);
    await target.click();
    await expect(list.locator('.interactive-content-list__card').nth(1)).toHaveClass(/\bis-active\b/);
    await expect(list.locator('.interactive-content-list__image').nth(1)).toHaveClass(/\bis-active\b/);
  });

  test.describe('Video', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('video source is available', async ({ page, request }) => {
      const path = await openPageShowing(page, 'video', '.video__media', 'Video');

      const media = visible(page, '.video__media').first();
      await media.scrollIntoViewIfNeeded();
      const src = await media.evaluate((video: HTMLVideoElement) => video.currentSrc || video.src || video.querySelector('source')?.src || '');
      expect(src, 'video has a source').not.toBe('');

      const response = await request.get(src, { headers: { Range: 'bytes=0-1023' }, failOnStatusCode: false });
      expect([200, 206], `video source answers (${response.status()}): ${src}`).toContain(response.status());
      expect(response.headers()['content-type'] ?? '').toMatch(/video|octet-stream/);
    });
  });

  test('Blog listing: search filters posts, a miss shows the empty state', async ({ page, siteErrors }) => {
    const path = await openPageShowing(page, 'blogListing', '.blog-listing .blog-listing__search-input', 'Blog listing');

    const items = page.locator('.blog-listing .blog-list__item');
    const initial = await items.count();
    const input = visible(page, '.blog-listing .blog-listing__search-input').first();

    await input.fill(`zz-e2e-no-match-${Date.now()}`);
    await input.press('Enter');
    await expect(page.locator('.blog-listing__empty'), 'empty state for a search without results').toBeVisible();
    await expect(items).toHaveCount(0);

    await input.fill('');
    await input.press('Enter');
    if (initial > 0) await expect(items.first(), 'posts come back after clearing the search').toBeVisible();

    siteErrors.expectNone(path);
  });

  test('Blog listing: pagination switches pages', async ({ page }) => {
    const path = await openPageShowing(page, 'blogPagination', '.blog-pagination__page', 'Blog pagination');

    const pages = page.locator('.blog-pagination__page');
    test.skip((await pages.count()) < 2, 'a single page');

    const firstPost = await page.locator('.blog-list__item a[href]').first().getAttribute('href');
    await pages.nth(1).click();
    await expect(pages.nth(1)).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveURL(/[?&]page=2\b/);
    await expect(page.locator('.blog-list__item a[href]').first(), 'other posts are shown').not.toHaveAttribute('href', firstPost ?? '');
  });

  test('Blog search box opens the blog listing with the query', async ({ page }) => {
    const path = await openPageShowing(page, 'blogSearch', '.blog-search-component form[role="search"]', 'Blog Search');

    const form = visible(page, '.blog-search-component form[role="search"]').first();
    await form.locator('input[name="q"]').fill('e2e');
    await form.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/[?&]q=e2e\b/);
    await expect(page.locator('.blog-listing'), 'lands on the blog listing').toBeVisible();
  });
});
