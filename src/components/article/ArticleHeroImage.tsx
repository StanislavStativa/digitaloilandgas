import { Image as ContentSdkImage, ImageField } from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';
import { cn } from 'lib/utils';
import { ARTICLE_FIELDS, getRoute, imageSrc, routeField } from './article.utils';

/**
 * Article Hero Image: the current page's `_Article` "Hero Image" field at the top of a post.
 * No datasource, so it works in the shared Blog Post page design without per-post setup, and the
 * image stays editable inline in Pages. Loaded eagerly with high priority (it's the LCP image).
 */
export const Default = ({ params, page }: ComponentProps) => {
  const { styles, RenderingIdentifier: id } = params;
  const isEditing = Boolean(page?.mode?.isEditing);
  const field = routeField<ImageField>(getRoute(page), ARTICLE_FIELDS.heroImage);
  const hasImage = Boolean(imageSrc(field));

  if (!hasImage && !isEditing) return null;

  return (
    <div
      id={typeof id === 'string' ? id : undefined}
      className={cn('component article-hero-image', isEditing && 'is-editing', styles)}
    >
      <div className="component-content">
        {isEditing && !hasImage && (
          <span className="is-empty-hint">Article Hero Image: set the page&apos;s Hero Image field</span>
        )}
        {/* Decorative when the alt text is empty: the H1 below names the post */}
        <ContentSdkImage field={field} alt={field?.value?.alt ?? ''} loading="eager" fetchPriority="high" />
      </div>
    </div>
  );
};
