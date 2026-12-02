import { Page } from '@playwright/test';
import { expect, test } from '../../support/fixtures';
import { openPage } from '../../support/checks';
import { sitePages } from '../../support/inventory';

/**
 * XM Cloud Forms. They render in the browser only (the server HTML has an empty placeholder),
 * so the page is found by opening pages until one shows a form.
 * Nothing is ever submitted: every non-GET request is aborted for the whole test.
 */
const FORM = 'form[data-formid]';
const SUBMIT = 'button:is([type="submit"], :not([type]))';
const FORM_WAIT_MS = 8_000;

const findPageWithForm = async (page: Page): Promise<string | undefined> => {
  for (const sitePage of sitePages().filter((p) => p.status === 200)) {
    await openPage(page, sitePage.path);
    const found = await page
      .locator(`${FORM} ${SUBMIT}`)
      .first()
      .waitFor({ state: 'attached', timeout: FORM_WAIT_MS })
      .then(() => true)
      .catch(() => false);
    if (found) return sitePage.path;
  }
  return undefined;
};

test.describe('Forms', () => {
  test('a form renders and validates required fields without submitting', async ({ page, siteErrors }) => {
    test.setTimeout(180_000);

    const blocked: string[] = [];
    await page.route('**/*', (route) => {
      const request = route.request();
      if (request.method() === 'GET' || request.method() === 'HEAD' || request.method() === 'OPTIONS') return route.fallback();
      // Next.js server actions / RSC and the dev overlay (/__nextjs_*) POST to the site itself; keep them, block everything else
      if (request.headers()['next-action'] || request.headers()['rsc'] || new URL(request.url()).pathname.startsWith('/__nextjs')) {
        return route.fallback();
      }
      blocked.push(`${request.method()} ${request.url()}`);
      return route.abort();
    });

    const path = await findPageWithForm(page);
    test.skip(!path, 'no page shows a form');

    const form = page.locator(FORM).first();
    const submit = form.locator(SUBMIT).first();

    await test.step('form is usable', async () => {
      await submit.scrollIntoViewIfNeeded();
      await expect(submit, 'submit button is visible').toBeVisible();
      await expect(submit, 'submit button is enabled').toBeEnabled();
      await expect(form.locator('input:not([type="hidden"]), textarea, select').first(), 'form has fields').toBeVisible();
    });

    await test.step('empty submit shows validation errors and sends nothing', async () => {
      const urlBefore = page.url();
      await submit.click();

      const invalid = form.locator('.form-input-error-field, [aria-invalid="true"], :invalid');
      await expect.poll(() => invalid.count(), { message: 'required fields are flagged' }).toBeGreaterThan(0);
      expect(page.url(), 'stays on the page').toBe(urlBefore);
      expect(blocked, 'an empty form must not be sent').toEqual([]);
    });

    siteErrors.expectNone(path);
  });
});
