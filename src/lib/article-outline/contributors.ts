import type { ComponentRendering } from '@sitecore-content-sdk/nextjs';
import type { FaqDatasource } from 'components/faq/faq.props';
import { getDatasource, getFieldValue } from 'lib/component-props';
import { readCheckbox } from 'lib/utils';
import { addHeadingIds, findHeadings } from './html-headings';
import type { Contribution } from './types';

type Contributor = (rendering: ComponentRendering) => Contribution;

/** Level of a component's single entry: rendering parameter `ContentsLevel` (1–4), else `fallback` */
const contentsLevel = (rendering: ComponentRendering, fallback: number): number => {
  const level = Number.parseInt(String(rendering.params?.ContentsLevel ?? ''), 10);
  return level >= 1 && level <= 4 ? level : fallback;
};

const fieldValue = (rendering: ComponentRendering, name: string): unknown =>
  (rendering.fields as Record<string, { value?: unknown } | undefined> | undefined)?.[name]?.value;

/**
 * Components that add entries to the article outline, by component name.
 * A new article component adds itself here with a function that returns `{ text, level }` entries;
 * components without a contributor are skipped.
 */
export const contributors: Record<string, Contributor> = {
  /** One entry per h1–h4 in its Text field, at the heading's level */
  RichText: (rendering) => {
    const value = fieldValue(rendering, 'Text');
    const html = typeof value === 'string' ? value : '';
    if (!html) return { entries: [] };

    const headings = findHeadings(html);
    return {
      entries: headings.map(({ text, level, id }) => ({ text, level, fixedId: id })),
      render: (ids) => addHeadingIds(html, headings, ids),
      bodyHtml: html,
    };
  },

  /** One entry (its Heading) when "Show In Contents" is checked; level 2 unless `ContentsLevel` says otherwise */
  Faq: (rendering) => {
    const datasource = getDatasource(rendering.fields as FaqDatasource | undefined) as FaqDatasource | undefined;
    const heading = getFieldValue(datasource?.heading)?.value;
    const show = readCheckbox(getFieldValue(datasource?.showInContents)?.value, false);
    const text = typeof heading === 'string' ? heading.trim() : '';
    return { entries: show && text ? [{ text, level: contentsLevel(rendering, 2) }] : [] };
  },
};
