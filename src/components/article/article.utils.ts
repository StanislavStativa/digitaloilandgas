/**
 * Helpers for the components that read the current page's own `_Article` / `_Teaser` fields
 * (Article Hero Image, Article Meta, Article Body). Pure, no I/O.
 */
import { Field, ImageField, Page, RouteData } from '@sitecore-content-sdk/nextjs';

/** Layout-data field names of the page templates (item field names, not GraphQL names) */
export const ARTICLE_FIELDS = {
  title: 'Title',
  heroImage: 'Hero Image',
  teaserImage: 'Teaser Image',
  publishDate: 'Publish Date',
  readingTime: 'Reading Time',
  author: 'Author',
  summary: 'Summary',
  relatedPosts: 'Related Posts',
  categories: 'Categories',
  metaDescription: 'baseMetadataDescription',
  metaKeywords: 'baseMetadataKeywords',
} as const;

export const getRoute = (page: Page | undefined): RouteData | undefined => page?.layout?.sitecore?.route ?? undefined;

/** A page field by item field name, typed by the caller */
export const routeField = <T = Field>(route: RouteData | undefined, name: string): T | undefined =>
  (route?.fields as Record<string, unknown> | undefined)?.[name] as T | undefined;

export const textValue = (field: { value?: unknown } | undefined): string => {
  const value = field?.value;
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
};

export const imageSrc = (field: ImageField | undefined): string | undefined => {
  const src = field?.value?.src;
  return typeof src === 'string' && src ? src : undefined;
};

/** Date field value → ISO string. Sitecore's empty date ("0001-01-01…") and invalid values → undefined */
export const toIsoDate = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || !value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) || date.getUTCFullYear() <= 1 ? undefined : date.toISOString();
};

/** Integer field value → positive number, else undefined */
export const toPositiveInt = (value: unknown): number | undefined => {
  const number = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : undefined;
};

/** Multilist field in layout data (an array of items) → their ids */
export const multilistIds = (field: unknown): string[] =>
  Array.isArray(field) ? field.map((item) => (item as { id?: string })?.id).filter((id): id is string => !!id) : [];

/** Rich text → plain text: tags removed, `&nbsp;` as a space, other entities dropped */
export const stripTags = (html: string): string =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&[#a-z0-9]+;/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

export const countWords = (htmls: string[]): number =>
  htmls.reduce((total, html) => {
    const text = stripTags(html);
    return total + (text ? text.split(' ').length : 0);
  }, 0);

/** "a, b ,,c" → ["a", "b", "c"] */
export const splitKeywords = (value: string): string[] =>
  value
    .split(/[,;]/)
    .map((keyword) => keyword.trim())
    .filter(Boolean);
