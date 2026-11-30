/** Maps one source post (listing data + body) to the Sitecore content model. Pure. */
import { SOURCE, TARGET } from '../config';
import { countWords, escapeText, htmlToText, normalizeSpace, textOf, type Node } from '../lib/html';
import { slugify } from '../lib/ids';
import { validateArticle } from '../extract/rsc-payload';
import type { ArticleBlock, AssetRef, AssetUsage, LinkKind, MigratedPost, SourceArticle } from '../types';
import { extractBodyFaq, findFaqHeading } from './faq';
import { assetName } from './links';
import { sanitizeArticle, type SanitizeContext } from './sanitize';

/** `2026-11-10` → `20261110T000000Z` */
export function toSitecoreDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) throw new Error(`Invalid date: ${date}`);
  return `${match[1]}${match[2]}${match[3]}T000000Z`;
}

/** `"8 min"` → 8; falls back to the word count */
export function toReadingTime(value: string | null | undefined, words: number): number {
  const minutes = Number(/(\d+)/.exec(value ?? '')?.[1]);
  return minutes > 0 ? minutes : Math.max(1, Math.ceil(words / TARGET.wordsPerMinute));
}

class AssetCollector {
  private readonly byUrl = new Map<string, AssetRef>();
  private readonly names = new Set<string>();

  add = (sourceUrl: string, usage: AssetUsage, alt?: string): void => {
    const existing = this.byUrl.get(sourceUrl);
    if (existing) {
      if (!existing.alt && alt) existing.alt = alt;
      return;
    }
    const { name, extension } = assetName(sourceUrl);
    let mediaName = name;
    for (let n = 2; this.names.has(mediaName); n++) mediaName = `${name}-${n}`;
    this.names.add(mediaName);
    this.byUrl.set(sourceUrl, { sourceUrl, mediaName, extension, usage, ...(alt ? { alt } : {}) });
  };

  get list(): AssetRef[] {
    return [...this.byUrl.values()];
  }
}

const headingOutline = (html: string): string[] =>
  [...html.matchAll(/<h([2-4])>([\s\S]*?)<\/h\1>/g)].map(
    ([, level, inner]) => `${'  '.repeat(Number(level) - 2)}h${level} ${htmlToText(inner)}`,
  );

/**
 * @param body The element holding the post body (its children are the content)
 * @param knownSlugs Every post slug, to flag links to posts that don't exist
 */
export function mapPost(source: SourceArticle, body: Node, knownSlugs: ReadonlySet<string>): MigratedPost {
  const problems = validateArticle(source);
  if (problems.length) throw new Error(problems.join(', '));

  const warnings: string[] = [];
  const assets = new AssetCollector();
  const title = normalizeSpace(source.title);
  assets.add(source.articleImage, 'hero', title);

  const ctx: SanitizeContext = {
    title,
    knownSlugs,
    warnings,
    unknownTags: new Set(),
    links: [],
    addAsset: assets.add,
  };
  let html = sanitizeArticle(body, ctx);
  if (!html) warnings.push('empty body');

  // FAQ: the listing's structured FAQ wins; otherwise look for one in the body
  const article: ArticleBlock[] = [];
  let faqSource: MigratedPost['stats']['faqSource'] = 'none';
  let faqBlock: ArticleBlock | undefined;
  if (source.faq?.length) {
    faqSource = 'listing';
    faqBlock = {
      kind: 'faq',
      heading: TARGET.faqHeading,
      items: source.faq.map((f) => ({
        question: normalizeSpace(f.question),
        answer: `<p>${escapeText(normalizeSpace(f.answer))}</p>`,
      })),
    };
    const inBody = findFaqHeading(html);
    if (inBody) warnings.push(`FAQ comes from the listing data, but the body also has an FAQ heading "${inBody}"`);
  } else {
    const result = extractBodyFaq(html);
    if (result.warning) warnings.push(result.warning);
    if (result.faq) {
      faqSource = 'body';
      html = result.html;
      faqBlock = { kind: 'faq', ...result.faq };
    }
  }
  if (html) article.push({ kind: 'richText', html });
  if (faqBlock) article.push(faqBlock);

  // Content check: the cleaned body (plus an FAQ taken from it) should have the same words
  const sourceWords = countWords(textOf(body));
  const faqWords =
    faqSource === 'body' && faqBlock?.kind === 'faq'
      ? countWords(`${faqBlock.heading} ${faqBlock.items.map((i) => `${i.question} ${htmlToText(i.answer)}`).join(' ')}`)
      : 0;
  const bodyWords = countWords(htmlToText(html));
  const words = bodyWords + faqWords;
  if (sourceWords && Math.abs(words - sourceWords) / sourceWords > 0.02) {
    warnings.push(`word count changed from ${sourceWords} to ${words}; check that no content was lost`);
  }

  const markdown = htmlToText(html).match(/\S{0,25}\*\*\S{0,25}/g);
  if (markdown) warnings.push(`leftover Markdown "**" in the text: ${markdown.slice(0, 3).map((m) => `"${m}"`).join(', ')}`);
  if (ctx.unknownTags.size) warnings.push(`unknown tags unwrapped: ${[...ctx.unknownTags].join(', ')}`);
  if (!source.seo?.title) warnings.push('no SEO title; using the post title');
  if (!source.seo?.description) warnings.push('no meta description; using the summary');

  const category = normalizeSpace(source.category ?? '');
  const categorySlug = slugify(category);
  const summary = normalizeSpace(source.summary);

  return {
    slug: source.slug,
    language: TARGET.language,
    sourceUrl: SOURCE.baseUrl + SOURCE.postPath(source.slug),
    page: {
      title,
      publishDate: toSitecoreDate(source.date),
      readingTime: toReadingTime(source.readingTime, bodyWords),
      author: normalizeSpace(source.author ?? '') || TARGET.defaultAuthor,
      categories: [categorySlug],
      categoryTitles: { [categorySlug]: category },
      heroImage: assets.list[0],
      summary: escapeText(summary),
      metaTitle: normalizeSpace(source.seo?.title ?? '') || title,
      metaDescription: normalizeSpace(source.seo?.description ?? '') || summary,
      ...(source.keywords?.length ? { keywords: source.keywords.map(normalizeSpace).join(', ') } : {}),
    },
    article,
    assets: assets.list,
    links: ctx.links,
    warnings,
    stats: {
      sourceWords,
      words,
      headings: headingOutline(html),
      images: assets.list.filter((a) => a.usage === 'image').length,
      linkCounts: ctx.links.reduce<Partial<Record<LinkKind, number>>>(
        (counts, l) => ({ ...counts, [l.kind]: (counts[l.kind] ?? 0) + 1 }),
        {},
      ),
      unknownTags: [...ctx.unknownTags],
      faqSource,
    },
  };
}
