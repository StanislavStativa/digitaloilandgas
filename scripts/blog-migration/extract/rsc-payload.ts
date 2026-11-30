/**
 * Reads the `articles` array the live listing page embeds in its React Server Components payload.
 * The payload is a series of `self.__next_f.push([1, "…"])` scripts whose string arguments,
 * joined, form the flight data. This depends on the live site's internals, so every
 * failure throws with a clear message instead of returning partial data.
 */
import type { SourceArticle } from '../types';

const PUSH = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
const MARKER = '{"articles":';

export function readFlightData(html: string): string {
  let flight = '';
  for (const match of html.matchAll(PUSH)) flight += JSON.parse(match[1]) as string;
  if (!flight) throw new Error('No self.__next_f payload found in the listing page');
  return flight;
}

/** Index of the `}` closing the object that starts at `start`, skipping over strings */
export function matchingBrace(text: string, start: number): number {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      for (i++; i < text.length && text[i] !== '"'; i++) if (text[i] === '\\') i++;
    } else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  throw new Error('Unbalanced braces in the listing payload');
}

export function extractArticles(html: string): SourceArticle[] {
  const flight = readFlightData(html);
  const start = flight.indexOf(MARKER);
  if (start < 0) throw new Error(`"articles" not found in the listing payload (looked for ${MARKER})`);

  const { articles } = JSON.parse(flight.slice(start, matchingBrace(flight, start) + 1)) as {
    articles: SourceArticle[];
  };
  if (!Array.isArray(articles)) throw new Error('"articles" in the listing payload is not an array');
  return articles;
}

/** Problems that would make the data unusable; an empty list means the article is fine */
export function validateArticle(article: SourceArticle): string[] {
  const problems: string[] = [];
  if (!article.slug || !/^[a-z0-9-]+$/.test(article.slug)) problems.push(`invalid slug "${article.slug}"`);
  if (!article.title) problems.push('no title');
  if (!article.date || !/^\d{4}-\d{2}-\d{2}/.test(article.date)) problems.push(`invalid date "${article.date}"`);
  if (!article.summary) problems.push('no summary');
  if (!article.articleImage) problems.push('no image');
  if (!article.category) problems.push('no category');
  return problems;
}
