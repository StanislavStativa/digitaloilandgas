import React, { JSX } from 'react';
import { RichText as ContentSdkRichText } from '@sitecore-content-sdk/nextjs';
import { getArticleOutline } from 'lib/article-outline';
import { RichTextProps } from './rich-text.props';

export const Default = ({ params, fields, rendering, page }: RichTextProps): JSX.Element => {
  const { RenderingIdentifier, styles } = params;

  // In an Article Body placeholder (live site only): the same HTML with ids on its h1–h4, matching the
  // article Contents. Pages keeps the original field, so inline editing is unaffected.
  const outline =
    !page?.mode?.isEditing && rendering?.uid
      ? getArticleOutline(page?.layout?.sitecore?.route).byRendering.get(rendering.uid)
      : undefined;
  const field = fields?.Text && outline?.html !== undefined ? { ...fields.Text, value: outline.html } : fields?.Text;

  return (
    <div className={`component rich-text ${styles}`} id={RenderingIdentifier}>
      <div className="component-content">
        {fields ? <ContentSdkRichText field={field} /> : <span className="is-empty-hint">Rich text</span>}
      </div>
    </div>
  );
};
