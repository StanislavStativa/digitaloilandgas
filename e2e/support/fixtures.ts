import { test as base, expect, Request, Response } from '@playwright/test';
import { env } from './env';
import { loadInventory } from './inventory';

/** Resource types whose failure is visible to a visitor even when they come from another host (e.g. Sitecore media) */
const ASSET_TYPES = new Set(['document', 'image', 'stylesheet', 'script', 'font', 'media']);

/** Browser noise that says nothing about the site */
const IGNORED = [
  /^console\.error: Failed to load resource/i, // reported (with the URL) by the network listeners below
  /Download the React DevTools/i,
  /\[Fast Refresh\]|\[HMR\]/i,
  // XM Cloud Forms phone field (intl-tel-input) guesses the country via ipapi.co, which rate-limits
  // and then answers without CORS headers. Third-party and harmless: the field falls back to a default.
  /ipapi\.co/i,
];

/** Expected only on `npm run dev`: src/Bootstrap.tsx skips the Events SDK in development, so tracking calls throw */
const IGNORED_ON_DEV_SERVER = [/SDK not initialized/i, /\/__nextjs_/i];

export interface SiteErrors {
  /** Everything collected so far */
  list(): string[];
  /** Soft-asserts that the page produced no JS errors, console errors or failed requests */
  expectNone(context?: string): void;
}

const isRelevant = (request: Request) => {
  try {
    return new URL(request.url()).origin === env.origin || ASSET_TYPES.has(request.resourceType());
  } catch {
    return false;
  }
};

export const isIgnoredError = (text: string) =>
  IGNORED.some((pattern) => pattern.test(text)) ||
  (loadInventory().devServer && IGNORED_ON_DEV_SERVER.some((pattern) => pattern.test(text))) ||
  !!env.ignoreErrors?.test(text);

export const test = base.extend<{ siteErrors: SiteErrors }>({
  siteErrors: async ({ page }, use) => {
    const errors: string[] = [];
    const add = (text: string) => {
      if (!isIgnoredError(text)) errors.push(text);
    };

    page.on('pageerror', (error) => add(`Uncaught exception: ${error.message}`));

    page.on('console', (message) => {
      if (message.type() === 'error') add(`console.error: ${message.text().slice(0, 500)}`);
    });

    page.on('response', (response: Response) => {
      if (response.status() >= 400 && isRelevant(response.request())) {
        add(`HTTP ${response.status()} ${response.request().resourceType()}: ${response.url()}`);
      }
    });

    page.on('requestfailed', (request) => {
      const reason = request.failure()?.errorText ?? '';
      // Aborted requests are normal: Next.js cancels prefetches and RSC fetches on navigation
      if (/ERR_ABORTED|NS_BINDING_ABORTED|cancelled/i.test(reason) || !isRelevant(request)) return;
      add(`Request failed (${reason}) ${request.resourceType()}: ${request.url()}`);
    });

    await use({
      list: () => [...errors],
      expectNone: (context) => expect.soft([...new Set(errors)], `Browser errors${context ? ` on ${context}` : ''}`).toEqual([]),
    });
  },
});

export { expect };
