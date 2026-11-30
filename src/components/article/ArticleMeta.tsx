import { Fragment, ReactNode } from 'react';
import { DateField, Field, Text } from '@sitecore-content-sdk/nextjs';
import { formatPostDate } from 'components/blog-list/blog-list.utils';
import { ComponentProps } from 'lib/component-props';
import { getDictionaryLabels } from 'lib/dictionary';
import { cn } from 'lib/utils';
import { ARTICLE_FIELDS, getRoute, routeField, textValue, toIsoDate, toPositiveInt } from './article.utils';

const LABEL_DEFAULTS = {
  BlogBy: 'By: {author}',
  BlogReadingTime: '{minutes} min',
};

/** "By: {author}" + an editable field → "By: " <field> "" */
const withPlaceholder = (pattern: string, name: string, content: ReactNode): ReactNode => {
  const [before, ...rest] = pattern.split(`{${name}}`);
  return rest.length ? (
    <>
      {before}
      {content}
      {rest.join(`{${name}}`)}
    </>
  ) : (
    <>
      {pattern} {content}
    </>
  );
};

/**
 * Shown in Pages when Publish Date is empty. The SDK's default placeholder spreads every DateField prop
 * (including `render`) onto a DOM <span>, which breaks in a server component ("Functions cannot be passed
 * directly to Client Components"). A custom component receives those props instead and ignores them.
 */
const EmptyDatePlaceholder = () => <span>[No date]</span>;

/**
 * Article Meta: the post title as the page's H1, then "By: {Author} | {Publish Date} | {N} min".
 * Reads the current page's own fields (no datasource), so it needs no per-post setup and every part
 * stays editable inline in Pages. On the live site, empty parts are left out.
 */
export const Default = async ({ params, page }: ComponentProps) => {
  const { styles, RenderingIdentifier: id } = params;
  const isEditing = Boolean(page?.mode?.isEditing);
  const route = getRoute(page);
  const locale = page?.locale ?? 'en';
  const labels = await getDictionaryLabels(page?.siteName, LABEL_DEFAULTS);

  const title = routeField<Field<string>>(route, ARTICLE_FIELDS.title);
  const author = routeField<Field<string>>(route, ARTICLE_FIELDS.author);
  const date = routeField<Field<string>>(route, ARTICLE_FIELDS.publishDate);
  const readingTime = routeField<Field<number | string>>(route, ARTICLE_FIELDS.readingTime);

  const isoDate = toIsoDate(date?.value);
  const minutes = toPositiveInt(readingTime?.value);

  const parts: Array<{ key: string; content: ReactNode }> = [];
  if (isEditing || textValue(author)) {
    parts.push({ key: 'author', content: withPlaceholder(labels.BlogBy, 'author', <Text field={author} />) });
  }
  if (isEditing) {
    parts.push({
      key: 'date',
      content: date && (
        <DateField
          field={date}
          render={(value) => (value ? formatPostDate(value.toISOString(), locale) : '')}
          emptyFieldEditingComponent={EmptyDatePlaceholder}
        />
      ),
    });
  } else if (isoDate) {
    parts.push({ key: 'date', content: <time dateTime={isoDate}>{formatPostDate(isoDate, locale)}</time> });
  }
  if (isEditing || minutes) {
    parts.push({
      key: 'minutes',
      content: withPlaceholder(labels.BlogReadingTime, 'minutes', isEditing ? <Text field={readingTime} /> : minutes),
    });
  }

  return (
    <div id={typeof id === 'string' ? id : undefined} className={cn('component article-meta', isEditing && 'is-editing', styles)}>
      <div className="component-content">
        <Text tag="h1" field={title} className="article-meta__title" />
        {parts.length > 0 && (
          <p className="article-meta__line">
            {parts.map((part, index) => (
              <Fragment key={part.key}>
                {index > 0 && <span aria-hidden="true"> | </span>}
                <span className="article-meta__part">{part.content}</span>
              </Fragment>
            ))}
          </p>
        )}
      </div>
    </div>
  );
};
