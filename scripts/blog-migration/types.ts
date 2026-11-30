/** A post as the live listing page's payload describes it */
export interface SourceArticle {
  sys: { id: string };
  title: string;
  slug: string;
  summary: string;
  details: unknown;
  /** YYYY-MM-DD */
  date: string;
  articleImage: string;
  /** e.g. "8 min" */
  readingTime?: string | null;
  seo?: { title?: string | null; description?: string | null } | null;
  category?: string | null;
  relatedBlogPosts?: unknown[] | null;
  author?: string | null;
  dateModified?: string | null;
  keywords?: string[] | null;
  faq?: { question: string; answer: string }[] | null;
}

/** Manual corrections in overrides/{slug}.json, applied to the source before transforming */
export interface PostOverride {
  /** Fields that replace the listing's values */
  article?: Partial<Omit<SourceArticle, 'slug' | 'sys'>>;
  /** Replaces the inner HTML of the post page's article container */
  bodyHtml?: string;
  /** Leave this post out of the migration */
  skip?: boolean;
}

export type AssetUsage = 'hero' | 'image' | 'file';

export interface AssetRef {
  sourceUrl: string;
  /** Media item name, unique within the post */
  mediaName: string;
  /** File extension without the dot, for the uploaded file name */
  extension: string;
  usage: AssetUsage;
  alt?: string;
}

/**
 * blog: another post; internal: another page of the site; asset: a file copied to the Media
 * Library; external: another site; anchor: in-page link (removed); other: mailto:, tel:, …
 */
export type LinkKind = 'blog' | 'internal' | 'asset' | 'external' | 'anchor' | 'other';

/** A link in a post body, as found and as written */
export interface LinkRef {
  kind: LinkKind;
  /** The URL as it is in the migrated HTML (relative for site links) */
  href: string;
  /** The URL as it was on the live site */
  sourceHref: string;
  /** Link text (alt text for image links) */
  text: string;
  /** Target post, for `blog` links */
  slug?: string;
  /** Opens in a new tab */
  newTab?: boolean;
  /** Not in the migrated HTML (anchors, replaced embeds keep their own) */
  removed?: boolean;
}

export interface FaqItem {
  question: string;
  /** HTML */
  answer: string;
}

export type ArticleBlock =
  | { kind: 'richText'; html: string }
  | { kind: 'faq'; heading: string; items: FaqItem[] };

export interface MigratedPost {
  slug: string;
  language: string;
  sourceUrl: string;
  page: {
    title: string;
    /** Sitecore date, yyyyMMddT000000Z */
    publishDate: string;
    readingTime: number;
    author: string;
    /** Category slugs; mapped to item IDs at load time */
    categories: string[];
    /** Category display names by slug, for creating the category items */
    categoryTitles: Record<string, string>;
    heroImage: AssetRef;
    summary: string;
    metaTitle: string;
    metaDescription: string;
    keywords?: string;
  };
  article: ArticleBlock[];
  assets: AssetRef[];
  /** Every link in the body, in document order */
  links: LinkRef[];
  warnings: string[];
  stats: PostStats;
}

export interface PostStats {
  sourceWords: number;
  words: number;
  headings: string[];
  images: number;
  /** Counts by link kind; the links themselves are in `links` */
  linkCounts: Partial<Record<LinkKind, number>>;
  unknownTags: string[];
  faqSource: 'listing' | 'body' | 'none';
}
