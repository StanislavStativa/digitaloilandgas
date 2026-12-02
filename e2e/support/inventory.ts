import fs from 'node:fs';
import path from 'node:path';
import { env } from './env';

/**
 * The site inventory: which pages exist (from sitemap.xml) and what each one contains.
 * Global setup builds it once per run from the server-rendered HTML; the specs read it
 * synchronously to generate one test per page and to find a page for each component.
 * Nothing here depends on texts, so authors can edit content freely.
 */

export const INVENTORY_FILE = path.resolve(__dirname, '..', '.cache', 'site-inventory.json');

/** Component markers in the server-rendered HTML (class names from src/components/*) */
export const FEATURES = {
  accordion: 'accordion__trigger',
  faq: 'faq__toggle',
  imageSlider: 'image-slider__dot',
  contentSwitcher: 'interactive-content-list__select',
  video: 'video__media',
  blogListing: 'blog-listing__results',
  blogPagination: 'blog-pagination__page',
  blogSearch: 'blog-search-component',
  articleContents: 'article-contents__nav',
  personList: 'person-list-component',
  contentCardsGrid: 'content-cards-grid-component',
} as const;

export type Feature = keyof typeof FEATURES;

export interface SitePage {
  /** Path on the site under test, e.g. "/What-we-do/Well-Manager" */
  path: string;
  /** HTTP status the page answered with during discovery */
  status: number;
  features: Feature[];
  /** Same-origin link targets found on the page (path + query, no hash) */
  internalLinks: string[];
  /** Same-origin links with an anchor ("/Who-we-are#meet-the-team") */
  anchorLinks: string[];
  /** Absolute http(s) links to other hosts */
  externalLinks: string[];
}

export interface Inventory {
  baseUrl: string;
  generatedAt: string;
  source: 'sitemap' | 'E2E_PAGES' | 'fallback';
  /** The site is a Next.js dev server (npm run dev): dev-only behaviour is tolerated */
  devServer: boolean;
  /** Hosts that sitemap.xml <loc> entries point to */
  sitemapHosts: string[];
  pages: SitePage[];
}

const decodeEntities = (value: string) =>
  value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

/** Extracts features and links from a page's server-rendered HTML */
export const analyzeHtml = (html: string, pageUrl: string): Pick<SitePage, 'features' | 'internalLinks' | 'anchorLinks' | 'externalLinks'> => {
  const features = (Object.keys(FEATURES) as Feature[]).filter((feature) => new RegExp(`class="[^"]*\\b${FEATURES[feature]}\\b`).test(html));

  const internal = new Set<string>();
  const anchors = new Set<string>();
  const external = new Set<string>();

  for (const match of html.matchAll(/<a\b[^>]*?\shref="([^"]*)"/gi)) {
    const href = decodeEntities(match[1]).trim();
    if (!href || href.startsWith('#') || /^(mailto|tel|javascript|sms):/i.test(href)) continue;

    let url: URL;
    try {
      url = new URL(href, pageUrl);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(url.protocol)) continue;

    if (url.origin === env.origin) {
      internal.add(url.pathname + url.search);
      if (url.hash.length > 1) anchors.add(url.pathname + url.search + url.hash);
    } else {
      url.hash = '';
      external.add(url.href);
    }
  }

  return { features, internalLinks: [...internal], anchorLinks: [...anchors], externalLinks: [...external] };
};

let cached: Inventory | undefined;

/**
 * Reads the inventory written by global setup. Without one (e.g. `--list`, or the UI before the first
 * run) the specs still load, with the explicit E2E_PAGES list or the home page only.
 */
export const loadInventory = (): Inventory => {
  if (cached) return cached;
  if (fs.existsSync(INVENTORY_FILE)) {
    const inventory = JSON.parse(fs.readFileSync(INVENTORY_FILE, 'utf8')) as Inventory;
    if (inventory.baseUrl === env.baseUrl) return (cached = inventory);
  }
  const paths = env.pages.length ? env.pages : ['/'];
  return {
    baseUrl: env.baseUrl,
    generatedAt: new Date().toISOString(),
    source: 'fallback',
    devServer: false,
    sitemapHosts: [],
    pages: paths.map((p) => ({ path: p, status: 0, features: [], internalLinks: [], anchorLinks: [], externalLinks: [] })),
  };
};

export const sitePages = (): SitePage[] => loadInventory().pages;

/** Pages that render a component, so component tests follow the content instead of fixed URLs */
export const pagesWith = (feature: Feature): SitePage[] => sitePages().filter((page) => page.status === 200 && page.features.includes(feature));

/**
 * A few pages that stand for the whole site, so a pull request checks the templates without depending
 * on every page authors add: the home page, every top-level page, the first page of each deeper section
 * (pages with one parent, e.g. all blog posts, share a template) and the first page showing each component.
 */
export const representativePages = (): SitePage[] => {
  const working = sitePages().filter((page) => page.status === 200);
  const picked = new Map<string, SitePage>();
  const pick = (page?: SitePage) => page && picked.set(page.path, page);

  // "/Contact-Us" stands for itself, "/Insights/Blog/some-post" for "/Insights/Blog/*"
  const section = (pagePath: string) => {
    const parts = pagePath.split('/').filter(Boolean);
    return parts.length <= 1 ? pagePath : `/${parts.slice(0, -1).join('/')}/*`;
  };
  for (const key of new Set(working.map((page) => section(page.path)))) pick(working.find((page) => section(page.path) === key));
  for (const feature of Object.keys(FEATURES) as Feature[]) pick(working.find((page) => page.features.includes(feature)));

  return [...picked.values()];
};

/** Path comparison as the site treats it: case-insensitive, no trailing slash */
export const normalizePath = (value: string): string => {
  const pathname = new URL(value, env.baseUrl).pathname;
  return decodeURIComponent(pathname).replace(/\/+$/, '').toLowerCase() || '/';
};
