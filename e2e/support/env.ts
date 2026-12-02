import path from 'node:path';
import dotenv from 'dotenv';

// Local runs read e2e/.env; CI passes the same variables from repository secrets/variables
dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

const flag = (name: string) => /^(1|true|yes)$/i.test(process.env[name]?.trim() ?? '');

const list = (name: string) =>
  (process.env[name] ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

const parseHeaders = (): Record<string, string> => {
  const raw = process.env.E2E_EXTRA_HTTP_HEADERS?.trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    throw new Error('E2E_EXTRA_HTTP_HEADERS must be a JSON object, e.g. {"x-vercel-protection-bypass":"<secret>"}');
  }
};

const baseUrl = (process.env.BASE_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
const user = process.env.BASIC_AUTH_USER?.trim();
const password = process.env.BASIC_AUTH_PASSWORD ?? '';

export const env = {
  /** Site under test, without a trailing slash */
  baseUrl,
  origin: new URL(baseUrl).origin,
  /** Production-only checks (robots.txt must not block crawlers, sitemap host must be the site's own) */
  isProduction: flag('E2E_PRODUCTION'),
  /** Basic auth for a password-protected environment */
  httpCredentials: user ? { username: user, password } : undefined,
  /** Extra headers on every request, e.g. a hosting provider's protection bypass token */
  extraHeaders: parseHeaders(),
  /** Explicit page list instead of sitemap.xml (comma separated paths) */
  pages: list('E2E_PAGES'),
  /** Regex: sitemap paths to leave out (e.g. pages known to be broken while they are being fixed) */
  excludePaths: process.env.E2E_EXCLUDE_PATHS?.trim() ? new RegExp(process.env.E2E_EXCLUDE_PATHS.trim(), 'i') : undefined,
  /** Upper bound of pages to test (0 = all) */
  maxPages: Number(process.env.E2E_MAX_PAGES ?? 0) || 0,
  /** Regex: browser errors / URLs to ignore (known noise, e.g. preview media on a local run) */
  ignoreErrors: process.env.E2E_IGNORE_ERRORS?.trim() ? new RegExp(process.env.E2E_IGNORE_ERRORS.trim(), 'i') : undefined,
  /** Start `next start` from the parent folder before the tests (CI against a fresh build) */
  startServer: flag('E2E_START_SERVER'),
};

/** Headers for plain Node fetch calls (global setup), matching what Playwright sends */
export const fetchHeaders = (): Record<string, string> => ({
  ...env.extraHeaders,
  ...(env.httpCredentials && {
    Authorization: `Basic ${Buffer.from(`${env.httpCredentials.username}:${env.httpCredentials.password}`).toString('base64')}`,
  }),
});
