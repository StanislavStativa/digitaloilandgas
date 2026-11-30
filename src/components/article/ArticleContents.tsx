import { getArticleOutline } from 'lib/article-outline';
import type { OutlineNode } from 'lib/article-outline/types';
import { ComponentProps } from 'lib/component-props';
import { getDictionaryLabels } from 'lib/dictionary';
import { cn } from 'lib/utils';
import { ArticleContentsNav } from './ArticleContentsNav';
import { getRoute } from './article.utils';

const LABEL_DEFAULTS = {
  BlogContents: 'Contents',
};

/** Levels shown when the MaxDepth parameter is empty */
const DEFAULT_MAX_DEPTH = 3;

type ArticleContentsProps = ComponentProps & {
  params: ComponentProps['params'] & {
    /** How many nesting levels to show (1–4); empty means 3 */
    MaxDepth?: string;
  };
};

const prune = (nodes: OutlineNode[], depth: number): OutlineNode[] =>
  nodes.map((node) => ({ ...node, children: depth > 1 ? prune(node.children, depth - 1) : [] }));

/**
 * Article Contents: one table of contents for the whole article, built from every component in the
 * Article Body placeholder (Rich Text h1–h4, FAQ headings, …; see lib/article-outline). The same
 * outline gives those components their heading ids, so the links always match.
 *
 * In Pages the list is built from the current field values, but headings get no ids there, so the
 * links don't scroll. The list updates after the page reloads.
 */
export const Default = async ({ params, page }: ArticleContentsProps) => {
  const { styles, RenderingIdentifier: id, MaxDepth } = params;
  const isEditing = Boolean(page?.mode?.isEditing);
  const labels = await getDictionaryLabels(page?.siteName, LABEL_DEFAULTS);

  const depth = Number.parseInt(MaxDepth ?? '', 10);
  const tree = prune(getArticleOutline(getRoute(page)).tree, depth >= 1 && depth <= 4 ? depth : DEFAULT_MAX_DEPTH);

  // Live site: no headings, no Contents
  if (!tree.length && !isEditing) return null;

  return (
    <div id={typeof id === 'string' ? id : undefined} className={cn('component article-contents', isEditing && 'is-editing', styles)}>
      <div className="component-content">
        {isEditing && (
          <span className="is-empty-hint">
            {tree.length
              ? 'Contents: built from the headings in the article (Rich Text H1–H4, FAQ with "Show In Contents"). Updates after reload'
              : 'Contents: no headings yet. Add H1–H4 headings to the article Rich Texts'}
          </span>
        )}
        {tree.length > 0 && <ArticleContentsNav label={labels.BlogContents} tree={tree} />}
      </div>
    </div>
  );
};
