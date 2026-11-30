import type { JsonLdValue } from 'src/lib/structured-data/jsonld';

/** Publisher name in structured data (WebSite, Organization, BlogPosting) */
export const ORGANIZATION_NAME = 'Digital Oil & Gas Solutions';

export interface WebSiteSchema {
  '@context': 'https://schema.org';
  '@type': 'WebSite';
  name: string;
  url: string;
  description?: string;
  potentialAction?: {
    '@type': 'SearchAction';
    target: string;
    'query-input': string;
  };
}

export interface OrganizationSchema {
  '@context': 'https://schema.org';
  '@type': 'Organization';
  name: string;
  url: string;
  logo?: string;
  description?: string;
}

export function generateWebSiteSchema(
  siteName: string,
  siteUrl: string,
  description?: string
): JsonLdValue {
  const schema: { [key: string]: JsonLdValue } = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: siteName,
    url: siteUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteUrl}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    } as JsonLdValue,
  };

  if (description) {
    schema.description = description as JsonLdValue;
  }

  return schema as JsonLdValue;
}

export function generateOrganizationSchema(
  name: string,
  url: string,
  logo?: string,
  description?: string
): JsonLdValue {
  const schema: { [key: string]: JsonLdValue } = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url,
  };

  if (logo) {
    schema.logo = logo as JsonLdValue;
  }
  if (description) {
    schema.description = description as JsonLdValue;
  }

  return schema as JsonLdValue;
}

export type ArticleJsonLd = {
  '@context': 'https://schema.org';
  '@type': 'Article';
  headline?: string;
  articleBody?: string;
  inLanguage?: string;
};

export type ProductJsonLd = {
  '@context': 'https://schema.org';
  '@type': 'Product';
  name?: string;
  description?: string;
  image?: string | string[];
  url?: string;
};

export type PlaceJsonLd = {
  '@context': 'https://schema.org';
  '@type': 'Place';
  name?: string;
  address?: JsonLdValue;
  geo?: JsonLdValue;
  url?: string;
};

export type FaqPageJsonLd = {
  '@context': 'https://schema.org';
  '@type': 'FAQPage';
  mainEntity: Array<{
    '@type': 'Question';
    name: string;
    acceptedAnswer: { '@type': 'Answer'; text: string };
  }>;
};

const stripHtml = (html: string): string =>
  html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script[^>]*>/gi, ' ')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const extractFaqEntriesFromHtml = (html?: string): Array<{ question: string; answer: string }> => {
  if (!html) return [];

  const entries: Array<{ question: string; answer: string }> = [];
  const detailsRe =
    /<details[\s\S]*?>[\s\S]*?<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;
  const strip = (v: string) =>
    v
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  let match: RegExpExecArray | null;
  while ((match = detailsRe.exec(html)) !== null) {
    const question = strip(match[1] ?? '');
    const answer = strip(match[2] ?? '');
    if (question && answer) entries.push({ question, answer });
  }

  return entries;
};

const extractAddressTextFromHtml = (html?: string): string | undefined => {
  if (!html) return undefined;
  const match = /<address[^>]*>([\s\S]*?)<\/address>/i.exec(html);
  if (!match?.[1]) return undefined;
  const addressText = match[1]
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return addressText || undefined;
};

export function buildArticleJsonLd(input: {
  headline?: string;
  articleBodyHtml?: string;
  inLanguage?: string;
}): ArticleJsonLd {
  const articleBody = input.articleBodyHtml ? stripHtml(input.articleBodyHtml) : undefined;

  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.headline,
    articleBody,
    inLanguage: input.inLanguage,
  };
}

export type BlogPostingJsonLd = {
  '@context': 'https://schema.org';
  '@type': 'BlogPosting';
  [key: string]: JsonLdValue;
};

/**
 * BlogPosting for a blog post page, with the fields the old site published. Empty values are left
 * out. `author` is a Person when the post has an Author, otherwise the publisher organization.
 * No articleBody (the text is already on the page); `wordCount` instead.
 */
export function buildBlogPostingJsonLd(input: {
  url?: string;
  headline?: string;
  description?: string;
  image?: string;
  datePublished?: string;
  dateModified?: string;
  authorName?: string;
  publisher: { name: string; url?: string };
  keywords?: string[];
  wordCount?: number;
  inLanguage?: string;
}): BlogPostingJsonLd {
  const publisher: JsonLdValue = {
    '@type': 'Organization',
    name: input.publisher.name,
    ...(input.publisher.url && { url: input.publisher.url }),
  };
  const fields: Record<string, JsonLdValue | undefined> = {
    mainEntityOfPage: input.url ? { '@type': 'WebPage', '@id': input.url } : undefined,
    url: input.url,
    headline: input.headline,
    description: input.description,
    image: input.image,
    datePublished: input.datePublished,
    dateModified: input.dateModified ?? input.datePublished,
    author: input.authorName ? { '@type': 'Person', name: input.authorName } : publisher,
    publisher,
    keywords: input.keywords?.length ? input.keywords : undefined,
    wordCount: input.wordCount || undefined,
    inLanguage: input.inLanguage,
  };

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    ...(Object.fromEntries(
      Object.entries(fields).filter(([, value]) => value !== undefined && value !== ''),
    ) as Record<string, JsonLdValue>),
  };
}

export function buildProductJsonLd(input: {
  name?: string;
  descriptionHtml?: string;
  image?: string | string[];
  url?: string;
}): ProductJsonLd {
  const description = input.descriptionHtml ? stripHtml(input.descriptionHtml) : undefined;

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: input.name,
    description,
    image: input.image,
    url: input.url,
  };
}

export function buildPlaceJsonLd(input: {
  name?: string;
  html?: string;
  address?: JsonLdValue;
  geo?: JsonLdValue;
  url?: string;
}): PlaceJsonLd | null {
  const addressText = extractAddressTextFromHtml(input.html);
  const address = input.address ?? (addressText ? { '@type': 'PostalAddress', streetAddress: addressText } : undefined);

  if (!address) {
    return null;
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'Place',
    name: input.name,
    address,
    geo: input.geo,
    url: input.url,
  };
}

export function buildFaqPageJsonLd(input: {
  html?: string;
  mainEntity?: Array<{ question: string; answer: string }>;
}): FaqPageJsonLd | null {
  const faqEntries = input.mainEntity ?? extractFaqEntriesFromHtml(input.html);
  
  if (faqEntries.length === 0) {
    return null;
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqEntries.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: answer,
      },
    })),
  };
}
 