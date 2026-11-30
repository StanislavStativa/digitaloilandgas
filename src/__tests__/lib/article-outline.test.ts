import type { RouteData } from '@sitecore-content-sdk/nextjs';
import {
  addHeadingIds,
  createIdRegistry,
  findHeadings,
  getArticleOutline,
  isArticlePlaceholder,
  slugify,
} from 'lib/article-outline';

const richText = (uid: string, html: string) => ({ uid, componentName: 'RichText', fields: { Text: { value: html } } });

const faq = (uid: string, heading: string, showInContents: boolean | string = true, params = {}) => ({
  uid,
  componentName: 'Faq',
  params,
  fields: { data: { datasource: { heading: { jsonValue: { value: heading } }, showInContents: { jsonValue: { value: showInContents } } } } },
});

const makeRoute = (placeholders: Record<string, unknown[]>) => ({ name: 'post', placeholders }) as unknown as RouteData;

/** Header + a column splitter whose main column holds Article Body, as in the Blog Post page design */
const postRoute = (article: unknown[], extra: unknown[] = []) =>
  makeRoute({
    'headless-header': [richText('header-text', '<h2>Not in the article</h2>')],
    'headless-main': [
      {
        uid: 'splitter',
        componentName: 'ColumnSplitter',
        placeholders: {
          'column-1-{*}': [{ uid: 'body', componentName: 'ArticleBody', placeholders: { 'article-{*}': article } }],
          'column-2-{*}': [{ uid: 'contents', componentName: 'ArticleContents' }, ...extra],
        },
      },
    ],
  });

describe('slugify', () => {
  it('lowercases and joins words with dashes, as on the old site', () => {
    expect(slugify('Pump & Equipment Control: remote control')).toBe('pump-equipment-control-remote-control');
    expect(slugify('Step 1: remote production')).toBe('step-1-remote-production');
    expect(slugify('  -- Why? --  ')).toBe('why');
  });

  it('keeps non-Latin letters and diacritics', () => {
    expect(slugify('Größe der Förderung')).toBe('größe-der-förderung');
    expect(slugify('Добыча нефти')).toBe('добыча-нефти');
  });
});

describe('createIdRegistry', () => {
  it('numbers duplicates from 2, skips reserved ids, and falls back for empty slugs', () => {
    const registry = createIdRegistry();
    registry.reserve('summary-2');
    expect(['Summary', 'Summary', 'Summary', '—'].map((text) => registry.claim(text))).toEqual([
      'summary',
      'summary-3',
      'summary-4',
      'section',
    ]);
  });
});

describe('findHeadings / addHeadingIds', () => {
  const html = '<p>Intro</p><h2 class="x">Costs &amp; <strong>savings</strong></h2><h3 id="kept">Kept</h3><h5>Too deep</h5><h4> </h4>';

  it('finds h1–h4 with decoded text content, existing ids, and skips empty ones', () => {
    expect(findHeadings(html).map(({ level, text, id }) => ({ level, text, id }))).toEqual([
      { level: 2, text: 'Costs & savings', id: undefined },
      { level: 3, text: 'Kept', id: 'kept' },
    ]);
  });

  it('inserts ids without touching the rest of the HTML, keeping existing ids', () => {
    const headings = findHeadings(html);
    expect(addHeadingIds(html, headings, ['costs-savings', 'kept'])).toBe(html.replace('<h2 class="x">', '<h2 id="costs-savings" class="x">'));
  });

  it('handles uppercase tags and attributes with ">" in them', () => {
    const source = '<H2 title="a > b">Title</H2>';
    const headings = findHeadings(source);
    expect(addHeadingIds(source, headings, ['title'])).toBe('<H2 id="title" title="a > b">Title</H2>');
  });
});

describe('getArticleOutline', () => {
  it('builds one tree from every Rich Text and FAQ in the article placeholder, in document order', () => {
    const route = postRoute([
      richText('rt1', '<h2>Summary</h2><p>x</p><h3>Detail</h3>'),
      richText('rt2', '<h2>Next</h2><h4>Deep</h4>'),
      faq('faq1', 'Frequently asked questions'),
    ]);
    const { tree, entries } = getArticleOutline(route);

    expect(entries.map((entry) => [entry.id, entry.level, entry.renderingUid])).toEqual([
      ['summary', 2, 'rt1'],
      ['detail', 3, 'rt1'],
      ['next', 2, 'rt2'],
      ['deep', 4, 'rt2'],
      ['frequently-asked-questions', 2, 'faq1'],
    ]);
    // Skipped level: h4 nests under the nearest higher heading
    expect(tree.map((node) => [node.id, node.children.map((child) => child.id)])).toEqual([
      ['summary', ['detail']],
      ['next', ['deep']],
      ['frequently-asked-questions', []],
    ]);
  });

  it('ignores components outside article placeholders (header, sidebar)', () => {
    const route = postRoute([richText('rt1', '<h2>Inside</h2>')], [richText('aside', '<h2>Sidebar</h2>')]);
    const { entries, byRendering } = getArticleOutline(route);
    expect(entries.map((entry) => entry.text)).toEqual(['Inside']);
    expect(byRendering.has('aside')).toBe(false);
    expect(byRendering.has('header-text')).toBe(false);
  });

  it('dedupes ids across components and keeps ids typed in the editor', () => {
    const route = postRoute([
      richText('rt1', '<h2>Overview</h2>'),
      richText('rt2', '<h2>Overview</h2><h2 id="overview-2">Typed</h2>'),
    ]);
    const { entries, byRendering } = getArticleOutline(route);
    expect(entries.map((entry) => entry.id)).toEqual(['overview', 'overview-3', 'overview-2']);
    expect(byRendering.get('rt2')?.html).toBe('<h2 id="overview-3">Overview</h2><h2 id="overview-2">Typed</h2>');
  });

  it('starts below H1 and with H1 in the body', () => {
    const route = postRoute([richText('rt1', '<h3>Low</h3><h1>Top</h1><h2>Child</h2>')]);
    expect(getArticleOutline(route).tree.map((node) => [node.text, node.children.map((child) => child.text)])).toEqual([
      ['Low', []],
      ['Top', ['Child']],
    ]);
  });

  it('FAQ: no entry when "Show In Contents" is unchecked; ContentsLevel changes the level', () => {
    const route = postRoute([
      faq('hidden', 'Hidden FAQ', false),
      faq('level3', 'Level three', '1', { ContentsLevel: '3' }),
    ]);
    const { entries, byRendering } = getArticleOutline(route);
    expect(entries.map((entry) => [entry.text, entry.level])).toEqual([['Level three', 3]]);
    expect(byRendering.get('hidden')?.entries).toEqual([]);
  });

  it('collects the article Rich Text HTML; an article without headings gives an empty tree', () => {
    const outline = getArticleOutline(postRoute([richText('rt1', '<p>Only text</p>')]));
    expect(outline.tree).toEqual([]);
    expect(outline.bodyHtml).toEqual(['<p>Only text</p>']);
    expect(outline.byRendering.get('rt1')?.html).toBe('<p>Only text</p>');
  });

  it('returns the same result for the same route, and an empty one without a route', () => {
    const route = postRoute([richText('rt1', '<h2>A</h2>')]);
    expect(getArticleOutline(route)).toBe(getArticleOutline(route));
    expect(getArticleOutline(undefined).entries).toEqual([]);
  });

  it('matches article and dynamic article placeholders only', () => {
    expect(['article', 'article-{*}', 'article-3', 'articles', 'container-{*}'].map(isArticlePlaceholder)).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
  });
});
