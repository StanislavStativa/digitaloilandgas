/**
 * Settings that are the same in every environment. Per-environment values (Sitecore host,
 * credentials, item paths) come from `.env.{env}`; see `.env.example` and `lib/env.ts`.
 */
import path from 'node:path';

export const ROOT_DIR = __dirname;
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const OVERRIDES_DIR = path.join(ROOT_DIR, 'overrides');

export const paths = {
  listingHtml: path.join(DATA_DIR, 'raw', 'listing.html'),
  listingJson: path.join(DATA_DIR, 'raw', 'listing.json'),
  postHtml: (slug: string) => path.join(DATA_DIR, 'raw', 'posts', `${slug}.html`),
  postJson: (slug: string) => path.join(DATA_DIR, 'posts', `${slug}.json`),
  postsDir: path.join(DATA_DIR, 'posts'),
  assetsDir: path.join(DATA_DIR, 'assets'),
  assetFile: (slug: string, fileName: string) => path.join(DATA_DIR, 'assets', slug, fileName),
  assetManifest: path.join(DATA_DIR, 'assets', 'manifest.json'),
  transformReport: path.join(DATA_DIR, 'report.md'),
  linksCsv: path.join(DATA_DIR, 'links.csv'),
  verifyReport: (env: string) => path.join(DATA_DIR, `verify-${env}.md`),
  loadState: (env: string) => path.join(DATA_DIR, 'load-state', `${env}.json`),
  override: (slug: string) => path.join(OVERRIDES_DIR, `${slug}.json`),
};

/** The live site the posts come from */
export const SOURCE = {
  baseUrl: 'https://www.digitaloilandgas.solutions',
  listingPath: '/en/blog',
  postPath: (slug: string) => `/en/blog/${slug}`,
  /** Locale of the posts on the live site */
  localePrefix: '/en',
  /**
   * Removed from internal links: the new site serves English without a prefix. Some posts link
   * to `/es/blog/{slug}`, which redirects on the live site; the post is the same.
   */
  stripLocalePrefixes: ['/en', '/es'],
  /**
   * Some posts link to files as `/assets/…` on the site's own host, which 404s there; the files
   * live in the storage account under the same path.
   */
  sitePathRewrites: { '/assets/': 'https://dogssitestorage.blob.core.windows.net/assets/' } as Record<string, string>,
  /** Links to files with these extensions on the site's own host are copied to the Media Library */
  fileExtensions: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'],
  siteHosts: ['www.digitaloilandgas.solutions', 'digitaloilandgas.solutions'],
  /** Files on these hosts are copied to the Media Library */
  assetHosts: ['dogssitestorage.blob.core.windows.net'],
  /** Query parameters the old site used for its own navigation; dropped from links */
  stripQueryParams: ['fullNav'],
  /** CSS class of the element holding the post body on the live post page */
  articleClass: 'article-content',
  /** Extract fails below this many posts (the live listing had 53 on 2026-11-23) */
  minPosts: 53,
  requestDelayMs: 1000,
  userAgent: 'blog-migration-script/1.0',
};

/** How content is written on the new site */
export const TARGET = {
  language: 'en',
  /**
   * URL of the blog listing on the new site; posts are at `{blogPath}/{slug}`. Must match
   * BLOG_ROOT in the env file. Links between posts are written as internal links to the item, so
   * they follow if the blog root moves later; only the verify step and unresolved links use this.
   */
  blogPath: '/insights/blog',
  /** Used when the source has no author (51 of 53 posts); the live JSON-LD already uses it */
  defaultAuthor: 'Digital Oil & Gas Solutions',
  faqHeading: 'Frequently asked questions',
  /**
   * The live site opens every link in a new tab, including links to its own pages. On the new
   * site, links to posts and site pages open in the same tab; external links and files keep
   * `target="_blank"`. Set to true to keep the old behavior.
   */
  siteLinksInNewTab: false,
  wordsPerMinute: 200,
};

/**
 * Sitecore field and item names. The load step checks the page fields against the reference
 * post before writing anything, so a wrong name stops the run instead of being skipped.
 */
export const SITECORE = {
  page: {
    title: 'Title',
    displayName: '__Display Name',
    summary: 'Summary',
    publishDate: 'Publish Date',
    readingTime: 'Reading Time',
    author: 'Author',
    categories: 'Categories',
    heroImage: 'Hero Image',
    /** The default SXA base page SEO fields, read by ArticleBody and the page metadata */
    metaTitle: 'baseMetadataTitle',
    metaDescription: 'baseMetadataDescription',
    keywords: 'baseMetadataKeywords',
  },
  layoutField: '__Final Renderings',
  category: { title: 'Title' },
  media: { alt: 'Alt' },
  richText: { text: 'Text' },
  faqList: { heading: 'Heading', showInContents: 'Show In Contents' },
  /** Accordion Item template, shared with the Accordion: Title = question, Description = answer */
  faqItem: { title: 'Title', description: 'Description' },
  /** Item names, so reruns find the same items */
  names: {
    dataFolder: 'Data',
    richText: (index: number) => `Text ${index}`,
    faqList: 'FAQ',
    faqItem: (index: number) => `Question ${index}`,
  },
  authUrl: 'https://auth.sitecorecloud.io/oauth/token',
  authAudience: 'https://api.sitecorecloud.io',
  authoringPath: '/sitecore/api/authoring/graphql/v1',
};
