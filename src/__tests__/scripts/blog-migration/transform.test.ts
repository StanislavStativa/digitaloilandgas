/** @jest-environment node */
import { parseFragment } from 'parse5';
import { assetName, classifyHref, stripLocale } from '../../../../scripts/blog-migration/transform/links';
import { sanitizeArticle, youTubeWatchUrl, type SanitizeContext } from '../../../../scripts/blog-migration/transform/sanitize';
import { extractBodyFaq, findFaqHeading } from '../../../../scripts/blog-migration/transform/faq';
import { mapPost, toReadingTime, toSitecoreDate } from '../../../../scripts/blog-migration/transform/map';
import { buildLinksCsv } from '../../../../scripts/blog-migration/transform/report';
import type { SourceArticle } from '../../../../scripts/blog-migration/types';

const BLOB = 'https://dogssitestorage.blob.core.windows.net/assets/blogs';

const context = (overrides: Partial<SanitizeContext> = {}): SanitizeContext & { assets: [string, string, string?][] } => {
  const assets: [string, string, string?][] = [];
  return {
    title: 'Post title',
    knownSlugs: new Set(['known-post']),
    warnings: [],
    unknownTags: new Set(),
    links: [],
    addAsset: (url, usage, alt) => assets.push([url, usage, alt]),
    assets,
    ...overrides,
  };
};

const clean = (html: string, ctx = context()) => sanitizeArticle(parseFragment(html), ctx);

describe('links', () => {
  it('strips the locale prefixes', () => {
    expect(stripLocale('/en/what-we-do')).toBe('/what-we-do');
    expect(stripLocale('/es/blog/x')).toBe('/blog/x');
    expect(stripLocale('/en')).toBe('/');
    expect(stripLocale('/english')).toBe('/english');
  });

  it('rewrites links to posts, including old and Spanish URLs', () => {
    expect(classifyHref('https://www.digitaloilandgas.solutions/en/blog/known-post')).toEqual({
      kind: 'blog',
      href: '/insights/blog/known-post',
      slug: 'known-post',
    });
    expect(classifyHref('/es/blog/known-post/').href).toBe('/insights/blog/known-post');
    expect(classifyHref('https://digitaloilandgas.solutions/insights/blog/known-post').href).toBe('/insights/blog/known-post');
  });

  it('points links to the blog listing at the new listing', () => {
    expect(classifyHref('https://www.digitaloilandgas.solutions/blog')).toEqual({ kind: 'internal', href: '/insights/blog' });
    expect(classifyHref('/en/blog/').href).toBe('/insights/blog');
  });

  it('makes site links relative and drops the old navigation flag', () => {
    expect(classifyHref('https://www.digitaloilandgas.solutions/en/what-we-do/field-data-capture-iot?fullNav=true')).toEqual({
      kind: 'internal',
      href: '/what-we-do/field-data-capture-iot',
    });
    expect(classifyHref('https://www.digitaloilandgas.solutions/en/what-we-do/scada-lite?x=1#fdca-section').href).toBe(
      '/what-we-do/scada-lite?x=1#fdca-section',
    );
  });

  it('treats storage files and files on the old site as assets', () => {
    expect(classifyHref(`${BLOB}/a%20b.pdf`)).toEqual({ kind: 'asset', href: `${BLOB}/a%20b.pdf` });
    // The old site links /assets/… on its own host, where it 404s; the file is in the storage account
    expect(classifyHref('/assets/use-cases/pdf/report.pdf')).toEqual({
      kind: 'asset',
      href: 'https://dogssitestorage.blob.core.windows.net/assets/use-cases/pdf/report.pdf',
    });
    expect(classifyHref('/files/report.pdf').href).toBe('https://www.digitaloilandgas.solutions/files/report.pdf');
  });

  it('keeps external links, anchors and mail links', () => {
    expect(classifyHref('https://www.ipaa.org/x/').kind).toBe('external');
    expect(classifyHref('#faq').kind).toBe('anchor');
    expect(classifyHref('mailto:a@b.c').kind).toBe('other');
  });

  it('derives media names from file names', () => {
    expect(assetName(`${BLOB}/What%20Should%20an%20Operator%20Automate%20First%20-%2002.webp`)).toEqual({
      name: 'what-should-an-operator-automate-first-02',
      extension: 'webp',
    });
  });
});

describe('sanitizeArticle', () => {
  it('drops classes and heading ids and unwraps span-wrapped list items', () => {
    const html = clean(
      '<h2 class="text-title-h4" id="summary">Summary</h2><ul class="list-disc"><span class="x"><li class="y">One</li></span><span><li>Two</li></span></ul>',
    );
    expect(html).toBe('<h2>Summary</h2>\n<ul>\n<li>One</li>\n<li>Two</li>\n</ul>');
  });

  it('keeps inline formatting and normalizes whitespace', () => {
    expect(clean('<p class="a">  Hello\n   <b>bold</b>&nbsp;and <i>it</i>  </p>')).toBe('<p>Hello <strong>bold</strong> and <em>it</em></p>');
  });

  it('rewrites links and secures new-tab links', () => {
    const ctx = context();
    const html = clean(
      '<p><a href="https://www.digitaloilandgas.solutions/en/what-we-do/well-manager" class="x">WM</a> <a href="https://example.com" target="_blank" rel="nofollow">ext</a></p>',
      ctx,
    );
    expect(html).toBe(
      '<p><a href="/what-we-do/well-manager">WM</a> <a href="https://example.com/" target="_blank" rel="noopener noreferrer">ext</a></p>',
    );
    expect(ctx.links).toEqual([
      {
        kind: 'internal',
        href: '/what-we-do/well-manager',
        sourceHref: 'https://www.digitaloilandgas.solutions/en/what-we-do/well-manager',
        text: 'WM',
      },
      { kind: 'external', href: 'https://example.com/', sourceHref: 'https://example.com', text: 'ext', newTab: true },
    ]);
  });

  it('opens site links in the same tab and external links in a new one', () => {
    const ctx = context();
    expect(clean('<p><a href="/en/blog/known-post" target="_blank">post</a> <a href="https://x.test/" target="_blank">ext</a></p>', ctx)).toBe(
      '<p><a href="/insights/blog/known-post">post</a> <a href="https://x.test/" target="_blank" rel="noopener noreferrer">ext</a></p>',
    );
    expect(ctx.links.map((l) => Boolean(l.newTab))).toEqual([false, true]);
  });

  it('records every link, including removed anchors, post links and image links', () => {
    const ctx = context();
    clean(
      '<p><a href="#top">Top</a> <a href="/es/blog/known-post">Other <em>post</em></a> <a href="https://x.test/"><img src="https://x.test/i.png" alt="Logo"></a></p>',
      ctx,
    );
    expect(ctx.links.map(({ kind, href, text, slug, removed }) => ({ kind, href, text, slug, removed }))).toEqual([
      { kind: 'anchor', href: '#top', text: 'Top', slug: undefined, removed: true },
      { kind: 'blog', href: '/insights/blog/known-post', text: 'Other post', slug: 'known-post', removed: undefined },
      { kind: 'external', href: 'https://x.test/', text: 'Logo', slug: undefined, removed: undefined },
    ]);
  });

  it('collects images and linked files as assets', () => {
    const ctx = context();
    const html = clean(
      `<div class="blog-image"><img src="${BLOB}/a.webp" alt=" Diagram " class="rounded"></div><p><a href="${BLOB}/doc.pdf">PDF</a></p>`,
      ctx,
    );
    expect(html).toBe(`<img src="${BLOB}/a.webp" alt="Diagram">\n<p><a href="${BLOB}/doc.pdf">PDF</a></p>`);
    expect(ctx.assets).toEqual([
      [`${BLOB}/a.webp`, 'image', 'Diagram'],
      [`${BLOB}/doc.pdf`, 'file', undefined],
    ]);
  });

  it('reads the real file behind next/image URLs and warns about missing alt text', () => {
    const ctx = context();
    clean(`<p><img src="/_next/image?url=${encodeURIComponent(`${BLOB}/b.png`)}&w=1080"></p>`, ctx);
    expect(ctx.assets[0][0]).toBe(`${BLOB}/b.png`);
    expect(ctx.warnings.join()).toContain('without alt text');
  });

  it('removes in-page anchors, the repeated title and empty elements', () => {
    const ctx = context();
    const html = clean('<h1>Post title</h1><p><a href="#x">jump</a></p><p> </p><h3></h3><p>Text</p>', ctx);
    expect(html).toBe('<p>jump</p>\n<p>Text</p>');
    expect(ctx.warnings).toEqual(expect.arrayContaining([expect.stringContaining('in-page link'), 'empty <h3> removed']));
  });

  it('demotes other h1s and h5/h6, and reports unknown tags', () => {
    const ctx = context();
    expect(clean('<h1>Other</h1><h5>Deep</h5><p><mark>m</mark></p>', ctx)).toBe('<h2>Other</h2>\n<h4>Deep</h4>\n<p>m</p>');
    expect([...ctx.unknownTags]).toEqual(['mark']);
  });

  it('replaces YouTube embeds with a link and drops other embeds with a warning', () => {
    const ctx = context();
    const html = clean(
      '<div><iframe src="https://www.youtube.com/embed/9a7oyhsnGCM?rel=0"></iframe></div><iframe src="https://maps.example/x"></iframe>',
      ctx,
    );
    expect(html).toBe(
      '<p><a href="https://www.youtube.com/watch?v=9a7oyhsnGCM" target="_blank" rel="noopener noreferrer">Watch the video on YouTube</a></p>',
    );
    expect(ctx.warnings).toHaveLength(2);
    expect(youTubeWatchUrl('https://youtu.be/abcdefg')).toBe('https://www.youtube.com/watch?v=abcdefg');
  });

  it('wraps loose top-level text in paragraphs without splitting nested blocks', () => {
    expect(clean('<div>Loose <strong>text</strong><ul><li><p>a</p></li></ul>more</div>')).toBe(
      '<p>Loose <strong>text</strong></p>\n<ul>\n<li><p>a</p></li>\n</ul>\n<p>more</p>',
    );
  });

  it('keeps tables with their span attributes', () => {
    expect(clean('<table class="t"><tbody><tr><td colspan="2" style="x">A</td></tr></tbody></table>')).toBe(
      '<table>\n<tbody>\n<tr>\n<td colspan="2">A</td>\n</tr>\n</tbody>\n</table>',
    );
  });
});

describe('FAQ in the body', () => {
  it('extracts questions under sub-headings', () => {
    const result = extractBodyFaq(
      '<p>Intro</p>\n<h2>FAQ</h2>\n<h3>Why?</h3>\n<p>Because.</p>\n<h3>How?</h3>\n<p>Like <strong>this</strong>.</p>\n<h2>Next</h2>\n<p>End</p>',
    );
    expect(result.faq).toEqual({
      heading: 'FAQ',
      items: [
        { question: 'Why?', answer: '<p>Because.</p>' },
        { question: 'How?', answer: '<p>Like <strong>this</strong>.</p>' },
      ],
    });
    expect(result.html).toBe('<p>Intro</p>\n<h2>Next</h2>\n<p>End</p>');
  });

  it('extracts bold questions', () => {
    const result = extractBodyFaq('<h2>Frequently asked questions</h2><p><strong>One?</strong></p><p>A1</p><p><strong>Two?</strong></p><p>A2</p>');
    expect(result.faq?.items.map((i) => i.question)).toEqual(['One?', 'Two?']);
    expect(result.html).toBe('');
  });

  it('leaves unclear structures in the body with a warning', () => {
    const html = '<h2>FAQ</h2><p>Some text without questions.</p>';
    expect(extractBodyFaq(html)).toEqual({ html, warning: expect.stringContaining('kept in the body') });
    expect(extractBodyFaq('<h2>Other</h2>')).toEqual({ html: '<h2>Other</h2>' });
    expect(findFaqHeading('<h3>FAQs about X</h3>')).toBe('FAQs about X');
  });
});

describe('mapPost', () => {
  const source: SourceArticle = {
    sys: { id: 'my-post' },
    title: 'My  post',
    slug: 'my-post',
    summary: 'Cards & more',
    details: null,
    date: '2026-11-10',
    articleImage: `${BLOB}/Hero%20Image.webp`,
    readingTime: '8 min',
    seo: { title: 'SEO title', description: 'SEO description' },
    category: 'Industry insights',
    author: null,
    keywords: ['a', 'b'],
    faq: [{ question: 'Q?', answer: 'A & B' }],
  };
  const body = () => parseFragment('<h2>Heading</h2><p>Some body text here.</p>');

  it('maps the listing fields', () => {
    const post = mapPost(source, body(), new Set(['my-post']));
    expect(post.page).toEqual({
      title: 'My post',
      publishDate: '20261110T000000Z',
      readingTime: 8,
      author: 'Digital Oil & Gas Solutions',
      categories: ['industry-insights'],
      categoryTitles: { 'industry-insights': 'Industry insights' },
      heroImage: { sourceUrl: source.articleImage, mediaName: 'hero-image', extension: 'webp', usage: 'hero', alt: 'My post' },
      summary: 'Cards &amp; more',
      metaTitle: 'SEO title',
      metaDescription: 'SEO description',
      keywords: 'a, b',
    });
    expect(post.article).toEqual([
      { kind: 'richText', html: '<h2>Heading</h2>\n<p>Some body text here.</p>' },
      { kind: 'faq', heading: 'Frequently asked questions', items: [{ question: 'Q?', answer: '<p>A &amp; B</p>' }] },
    ]);
    expect(post.stats).toMatchObject({ sourceWords: 5, words: 5, faqSource: 'listing', headings: ['h2 Heading'] });
    expect(post.warnings).toEqual([]);
  });

  it('falls back for missing SEO fields and reading time', () => {
    const post = mapPost({ ...source, seo: null, readingTime: null, faq: null }, body(), new Set());
    expect(post.page.metaTitle).toBe('My post');
    expect(post.page.metaDescription).toBe('Cards & more');
    expect(post.page.readingTime).toBe(1);
    expect(post.warnings).toHaveLength(2);
  });

  it('rejects incomplete source data', () => {
    expect(() => mapPost({ ...source, date: 'soon' }, body(), new Set())).toThrow('invalid date');
  });

  it('keeps the links and counts them by kind', () => {
    const post = mapPost(
      source,
      parseFragment('<p><a href="/en/blog/my-post">a</a> <a href="https://x.test">b</a> <a href="https://y.test">c</a></p>'),
      new Set(['my-post']),
    );
    expect(post.links.map((l) => l.href)).toEqual(['/insights/blog/my-post', 'https://x.test/', 'https://y.test/']);
    expect(post.stats.linkCounts).toEqual({ blog: 1, external: 2 });
  });

  it('writes all links as CSV, quoting where needed', () => {
    const post = mapPost(source, parseFragment('<p><a href="https://x.test/?a=1,2">Say "hi"</a></p>'), new Set());
    const csv = buildLinksCsv([post]);
    expect(csv.startsWith('﻿post,kind,href,source_href,text,new_tab,removed\r\n')).toBe(true);
    expect(csv).toContain('my-post,external,"https://x.test/?a=1,2","https://x.test/?a=1,2","Say ""hi""",,\r\n');
  });

  it('converts dates and reading times', () => {
    expect(toSitecoreDate('2021-04-12')).toBe('20210412T000000Z');
    expect(toReadingTime('15 min', 0)).toBe(15);
    expect(toReadingTime(undefined, 401)).toBe(3);
  });
});
