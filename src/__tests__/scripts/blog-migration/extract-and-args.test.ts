/** @jest-environment node */
import { extractArticles, matchingBrace, validateArticle } from '../../../../scripts/blog-migration/extract/rsc-payload';
import { parseArgs, selectSlugs } from '../../../../scripts/blog-migration/lib/args';
import { checkDownload, extensionFor } from '../../../../scripts/blog-migration/download/manifest';
import type { SourceArticle } from '../../../../scripts/blog-migration/types';

/** Builds a page the way Next.js streams RSC data: the payload split over several push calls */
const page = (payload: string) => {
  const half = Math.floor(payload.length / 2);
  return [payload.slice(0, half), payload.slice(half)]
    .map((chunk) => `<script>self.__next_f.push([1,${JSON.stringify(chunk)}])</script>`)
    .join('\n');
};

const article = (slug: string): SourceArticle => ({
  sys: { id: slug },
  title: `Title with "quotes" and {braces}`,
  slug,
  summary: 'Summary',
  details: null,
  date: '2026-01-01',
  articleImage: 'https://example.com/a.webp',
  category: 'Business',
});

describe('extractArticles', () => {
  it('reads the articles array across push calls, ignoring braces inside strings', () => {
    const payload = `9:["$L13",["$","$L14",null,${JSON.stringify({ articles: [article('a'), article('b')] })}]]\n`;
    expect(extractArticles(`<html>${page(payload)}</html>`).map((a) => a.slug)).toEqual(['a', 'b']);
  });

  it('fails clearly when the payload is missing or changed', () => {
    expect(() => extractArticles('<html></html>')).toThrow('No self.__next_f payload');
    expect(() => extractArticles(page('{"posts":[]}'))).toThrow('"articles" not found');
  });

  it('finds the matching brace', () => {
    expect(matchingBrace('{"a":"}","b":{"c":1}} tail', 0)).toBe(20);
    expect(() => matchingBrace('{"a":1', 0)).toThrow('Unbalanced');
  });

  it('validates required fields', () => {
    expect(validateArticle(article('ok'))).toEqual([]);
    expect(validateArticle({ ...article('Bad Slug'), title: '', category: null })).toEqual([
      'invalid slug "Bad Slug"',
      'no title',
      'no category',
    ]);
  });
});

describe('parseArgs', () => {
  it('runs steps in pipeline order and expands aliases', () => {
    expect(parseArgs(['load:layout', 'transform', 'load:pages']).steps).toEqual(['transform', 'load:pages', 'load:layout']);
    expect(parseArgs(['load']).steps).toEqual(['load:categories', 'load:assets', 'load:pages', 'load:content', 'load:layout']);
    expect(parseArgs(['all']).steps).toEqual(['extract', 'transform', 'download', ...parseArgs(['load']).steps]);
    expect(parseArgs(['download', 'extract']).steps).toEqual(['extract', 'download']);
  });

  it('reads options', () => {
    expect(parseArgs(['load', '--env', 'prod', '--only', 'a, b', '--limit', '3', '--dry-run', '--force'])).toMatchObject({
      env: 'prod',
      only: ['a', 'b'],
      limit: 3,
      dryRun: true,
      force: true,
      refresh: false,
    });
    expect(parseArgs(['verify', '--target-url', 'https://x.test/']).targetUrl).toBe('https://x.test');
  });

  it('rejects unknown steps, options and bad values', () => {
    expect(() => parseArgs(['publish'])).toThrow('Unknown step');
    expect(() => parseArgs(['load', '--fast'])).toThrow('Unknown option');
    expect(() => parseArgs(['load', '--limit', '0'])).toThrow('positive integer');
    expect(() => parseArgs(['load', '--env'])).toThrow('needs a value');
    expect(() => parseArgs(['load', '--env', '../x'])).toThrow('--env');
  });

  it('selects slugs with --only and --limit', () => {
    expect(selectSlugs(['a', 'b', 'c'], { only: ['c', 'a'] })).toEqual(['a', 'c']);
    expect(selectSlugs(['a', 'b', 'c'], { limit: 2 })).toEqual(['a', 'b']);
    expect(() => selectSlugs(['a'], { only: ['z'] })).toThrow('Unknown slug');
  });
});

describe('download checks', () => {
  it('keeps the URL extension, or derives one from the content type', () => {
    expect(extensionFor('webp', 'image/png')).toBe('webp');
    expect(extensionFor('', 'image/jpeg; charset=binary')).toBe('jpg');
    expect(extensionFor('', 'application/x-unknown')).toBe('bin');
  });

  it('rejects empty files, error pages and non-images where an image is expected', () => {
    expect(checkDownload('image', 'image/png', 100)).toBeUndefined();
    expect(checkDownload('file', 'application/pdf', 100)).toBeUndefined();
    expect(checkDownload('hero', 'image/webp', 0)).toBe('empty file');
    expect(checkDownload('file', 'text/html; charset=utf-8', 100)).toContain('HTML page');
    expect(checkDownload('image', 'application/pdf', 100)).toBe('expected an image, got application/pdf');
  });
});
