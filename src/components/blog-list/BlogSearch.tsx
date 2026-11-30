import { SearchIcon } from 'components/icons/SearchIcon';
import { getDictionaryLabels } from 'lib/dictionary';
import { cn } from 'lib/utils';
import { BlogListProps } from './blog-list.props';
import { getBlogIndex } from './blog-list.queries';

const LABEL_DEFAULTS = {
  BlogSearch: 'Search',
};

/** "/blog/my-post" → "/blog" */
const parentPath = (path: string | undefined): string | undefined => {
  const parent = path?.replace(/\/+$/, '').replace(/\/[^/]*$/, '');
  return parent === undefined ? undefined : parent || '/';
};

/**
 * Blog Search: the search box of the post sidebar. A plain GET form to the blog page (`?q=…`), whose
 * listing reads `q` on arrival and filters in the browser. Works without JavaScript.
 *
 * Datasource: the blog root page, as for Blog List (its URL comes from the same cached index).
 * Without one, it searches the parent of the current page, which is the blog page for a post.
 */
export const Default = async ({ params, rendering, page }: BlogListProps) => {
  const { styles, RenderingIdentifier: id } = params;
  const isEditing = Boolean(page?.mode?.isEditing);
  const root = rendering?.dataSource ?? '';
  const site = page?.siteName;
  const locale = page?.locale ?? 'en';

  const [index, labels] = await Promise.all([
    root && site
      ? getBlogIndex({ site, language: locale, root, cached: !isEditing && !page?.mode?.isPreview })
      : Promise.resolve(undefined),
    getDictionaryLabels(site, LABEL_DEFAULTS),
  ]);
  const itemPath = (page?.layout?.sitecore?.context as { itemPath?: string } | undefined)?.itemPath;
  const action = index?.rootUrl ?? parentPath(itemPath);

  if (!action && !isEditing) return null;

  const inputId = `blog-search-${rendering?.uid ?? 'input'}`;

  return (
    <div
      id={typeof id === 'string' ? id : undefined}
      className={cn('component blog-list-component blog-search-component', isEditing && 'is-editing', styles)}
    >
      <div className="component-content">
        {isEditing && !root && (
          <span className="is-empty-hint">Blog Search: select the blog page as the datasource (now: the parent page)</span>
        )}
        <form role="search" className="blog-listing__search" action={action} method="get">
          <label htmlFor={inputId} className="blog-listing__sr-only">
            {labels.BlogSearch}
          </label>
          <input
            id={inputId}
            name="q"
            type="search"
            className="blog-listing__search-input"
            placeholder={labels.BlogSearch}
            maxLength={100}
            autoComplete="off"
          />
          <button type="submit" className="blog-listing__search-button" aria-label={labels.BlogSearch}>
            <SearchIcon />
          </button>
        </form>
      </div>
    </div>
  );
};
