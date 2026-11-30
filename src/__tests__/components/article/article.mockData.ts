import type { ComponentProps } from 'lib/component-props';

export const HERO = { src: '/hero.webp', alt: 'Pump jacks', width: '1920', height: '320' };

/** Layout-data fields of a Blog Post page, as Edge returns them */
export const makePostFields = (overrides: Record<string, unknown> = {}) => ({
  Title: { value: 'What to automate first' },
  Author: { value: 'Jane Doe' },
  'Publish Date': { value: '2026-11-10T00:00:00Z' },
  'Reading Time': { value: 8 },
  'Hero Image': { value: HERO },
  'Teaser Image': { value: {} },
  Summary: { value: '<p>Card <b>summary</b></p>' },
  baseMetadataDescription: { value: '' },
  baseMetadataKeywords: { value: 'automation, tank monitoring' },
  Categories: [{ id: '{BBBB-0002}' }],
  'Related Posts': [],
  ...overrides,
});

export const richText = (uid: string, html: string) => ({ uid, componentName: 'RichText', fields: { Text: { value: html } } });

/** Header + splitter: main column with Article Body (its placeholder holds `article`), sidebar with Contents */
export const makePlaceholders = (article: unknown[] = []) => ({
  'headless-main': [
    {
      uid: 'splitter',
      componentName: 'ColumnSplitter',
      placeholders: {
        'column-1-{*}': [{ uid: 'body', componentName: 'ArticleBody', placeholders: { 'article-{*}': article } }],
        'column-2-{*}': [{ uid: 'contents', componentName: 'ArticleContents' }],
      },
    },
  ],
});

export const makeArticleProps = (
  options: {
    isEditing?: boolean;
    fields?: Record<string, unknown>;
    article?: unknown[];
    params?: Record<string, string>;
    uid?: string;
  } = {},
): ComponentProps =>
  ({
    rendering: { componentName: 'Test', uid: options.uid ?? 'self' },
    params: { RenderingIdentifier: 'rid', styles: 'extra-style', ...options.params },
    page: {
      mode: { isEditing: Boolean(options.isEditing), isPreview: false },
      siteName: 'site',
      locale: 'en',
      layout: {
        sitecore: {
          context: { itemPath: '/blog/what-to-automate-first' },
          route: {
            itemId: '{AAAA-0001}',
            updated: '2026-11-20T08:00:00Z',
            fields: makePostFields(options.fields),
            placeholders: makePlaceholders(options.article),
          },
        },
      },
    },
  }) as unknown as ComponentProps;
