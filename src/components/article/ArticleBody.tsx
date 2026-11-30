import { AppPlaceholder, Field, ImageField } from '@sitecore-content-sdk/nextjs';
import componentMap from '.sitecore/component-map';
import StructuredData from 'components/structured-data/StructuredData';
import { getArticleOutline } from 'lib/article-outline';
import { ComponentProps } from 'lib/component-props';
import { cn, getBaseUrl } from 'lib/utils';
import { buildBlogPostingJsonLd, ORGANIZATION_NAME } from 'src/lib/structured-data/schema';
import {
  ARTICLE_FIELDS,
  countWords,
  getRoute,
  imageSrc,
  routeField,
  splitKeywords,
  stripTags,
  textValue,
  toIsoDate,
} from './article.utils';

type ArticleBodyProps = ComponentProps & {
  params: ComponentProps['params'] & { DynamicPlaceholderId?: string };
};

/**
 * Article Body: the post's `<article>` with the `article-{*}` placeholder, where each post adds its
 * Rich Texts, FAQ and future article components. Everything in it forms the article outline:
 * Contents entries and heading ids (see lib/article-outline).
 *
 * Also emits the post's BlogPosting structured data from the page fields and that outline.
 */
export const Default = ({ params, rendering, page }: ArticleBodyProps) => {
  const { styles, RenderingIdentifier: id, DynamicPlaceholderId } = params;
  const isEditing = Boolean(page?.mode?.isEditing);
  const route = getRoute(page);

  let jsonLd = null;
  if (!isEditing && route) {
    const baseUrl = getBaseUrl();
    const itemPath = (page?.layout?.sitecore?.context as { itemPath?: string } | undefined)?.itemPath;
    const description =
      textValue(routeField<Field<string>>(route, ARTICLE_FIELDS.metaDescription)) ||
      stripTags(textValue(routeField<Field<string>>(route, ARTICLE_FIELDS.summary)));
    const datePublished = toIsoDate(routeField<Field<string>>(route, ARTICLE_FIELDS.publishDate)?.value);

    jsonLd = buildBlogPostingJsonLd({
      url: itemPath ? `${baseUrl}${itemPath}` : undefined,
      headline: textValue(routeField<Field<string>>(route, ARTICLE_FIELDS.title)) || undefined,
      description: description || undefined,
      image:
        imageSrc(routeField<ImageField>(route, ARTICLE_FIELDS.heroImage)) ??
        imageSrc(routeField<ImageField>(route, ARTICLE_FIELDS.teaserImage)),
      datePublished,
      // Item's last update (layout data `updated`), never before the publish date
      dateModified: [toIsoDate((route as { updated?: string }).updated), datePublished]
        .filter((value): value is string => !!value)
        .sort()
        .pop(),
      authorName: textValue(routeField<Field<string>>(route, ARTICLE_FIELDS.author)) || undefined,
      publisher: { name: ORGANIZATION_NAME, url: baseUrl },
      keywords: splitKeywords(textValue(routeField<Field<string>>(route, ARTICLE_FIELDS.metaKeywords))),
      wordCount: countWords(getArticleOutline(route).bodyHtml),
      inLanguage: page?.locale,
    });
  }

  return (
    <div id={typeof id === 'string' ? id : undefined} className={cn('component article-body', isEditing && 'is-editing', styles)}>
      <div className="component-content">
        <article className="article-body__content">
          <AppPlaceholder
            name={`article-${DynamicPlaceholderId ?? '1'}`}
            rendering={rendering}
            page={page}
            componentMap={componentMap}
          />
        </article>
      </div>
      {jsonLd && <StructuredData id="jsonld-blog-posting" data={jsonLd} />}
    </div>
  );
};
