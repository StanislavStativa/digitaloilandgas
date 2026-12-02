import fs from 'node:fs';
import path from 'node:path';
import { env, fetchHeaders } from './env';
import { analyzeHtml, INVENTORY_FILE, Inventory, SitePage } from './inventory';

const TIMEOUT_MS = 90_000;
const CONCURRENCY = 4;

const get = (url: string) => fetch(url, { headers: fetchHeaders(), redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) });

/** Fails fast with a readable message instead of hundreds of identical test failures */
const assertReachable = async (): Promise<string> => {
  let response: Response;
  try {
    response = await get(`${env.baseUrl}/`);
  } catch (error) {
    throw new Error(
      `The site under test is not reachable: ${env.baseUrl} (${(error as Error).message}). Check BASE_URL in e2e/.env, or start the app (npm run dev in the repository root).`,
    );
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error(
      `${env.baseUrl} answered ${response.status}: the environment is protected. Set BASIC_AUTH_USER/BASIC_AUTH_PASSWORD or E2E_EXTRA_HTTP_HEADERS in e2e/.env.`,
    );
  }
  if (!response.ok) throw new Error(`${env.baseUrl}/ answered HTTP ${response.status}; the home page must work before anything else can be tested.`);
  return response.text();
};

/** `npm run dev` serves HMR / dev-build React chunks; a production build never does */
const isDevServer = (html: string) => /_next\/static\/chunks\/[^"]*(hmr-client|react-dom[^"]*development|_devel)/i.test(html);

const locs = (xml: string) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((match) => match[1].replace(/&amp;/g, '&'));

/** sitemap.xml locations, re-based onto BASE_URL (Sitecore writes the site's configured host into <loc>) */
const sitemapPaths = async (): Promise<{ paths: string[]; hosts: string[] }> => {
  const paths = new Set<string>();
  const hosts = new Set<string>();

  const read = async (sitemapPath: string, depth = 0) => {
    const response = await get(`${env.baseUrl}${sitemapPath}`);
    if (!response.ok) throw new Error(`${sitemapPath} answered HTTP ${response.status}; set E2E_PAGES to test an explicit list of pages instead.`);
    const xml = await response.text();

    for (const loc of locs(xml)) {
      const url = new URL(loc, env.baseUrl);
      if (/<sitemapindex/i.test(xml) && depth < 2) {
        await read(url.pathname + url.search, depth + 1);
        continue;
      }
      hosts.add(url.host);
      paths.add(url.pathname + url.search || '/');
    }
  };

  await read('/sitemap.xml');
  return { paths: [...paths], hosts: [...hosts] };
};

const mapWithConcurrency = async <T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> => {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
};

const inspectPage = async (pagePath: string): Promise<SitePage> => {
  const url = `${env.baseUrl}${pagePath}`;
  try {
    const response = await get(url);
    const html = response.ok ? await response.text() : '';
    return { path: pagePath, status: response.status, ...analyzeHtml(html, response.url || url) };
  } catch {
    return { path: pagePath, status: 0, features: [], internalLinks: [], anchorLinks: [], externalLinks: [] };
  }
};

export default async function globalSetup() {
  const homeHtml = await assertReachable();

  const fromEnv = env.pages.length > 0;
  const discovered = fromEnv ? { paths: env.pages, hosts: [] } : await sitemapPaths();

  let paths = discovered.paths.filter((p) => !env.excludePaths?.test(p));
  if (!paths.includes('/') && !env.excludePaths?.test('/')) paths.unshift('/');
  if (env.maxPages) paths = paths.slice(0, env.maxPages);

  const pages = await mapWithConcurrency(paths, CONCURRENCY, inspectPage);

  const inventory: Inventory = {
    baseUrl: env.baseUrl,
    generatedAt: new Date().toISOString(),
    source: fromEnv ? 'E2E_PAGES' : 'sitemap',
    devServer: isDevServer(homeHtml),
    sitemapHosts: discovered.hosts,
    pages,
  };

  fs.mkdirSync(path.dirname(INVENTORY_FILE), { recursive: true });
  fs.writeFileSync(INVENTORY_FILE, JSON.stringify(inventory, null, 2));

  const failing = pages.filter((p) => p.status !== 200);
  console.log(
    `[e2e] ${env.baseUrl}${inventory.devServer ? ' (dev server)' : ''}: ${pages.length} pages from ${inventory.source}` +
      (failing.length ? `, ${failing.length} not answering 200: ${failing.map((p) => `${p.path} (${p.status})`).join(', ')}` : ''),
  );
}
