import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { Default as BlogSearch } from 'components/blog-list/BlogSearch';
import { BlogListProps } from 'components/blog-list/blog-list.props';
import { getBlogIndex } from 'components/blog-list/blog-list.queries';

jest.mock('components/blog-list/blog-list.queries', () => ({ getBlogIndex: jest.fn() }));
jest.mock('lib/dictionary', () => ({
  getDictionaryLabels: jest.fn(async (_site: string, defaults: Record<string, string>) => defaults),
}));

const index = getBlogIndex as jest.Mock;

const makeProps = (options: { dataSource?: string; isEditing?: boolean; itemPath?: string } = {}): BlogListProps =>
  ({
    rendering: { componentName: 'BlogSearch', uid: 'search1', dataSource: options.dataSource ?? '{ROOT}' },
    params: { styles: 'extra-style' },
    page: {
      mode: { isEditing: Boolean(options.isEditing), isPreview: false },
      siteName: 'site',
      locale: 'en',
      layout: { sitecore: { context: { itemPath: options.itemPath ?? '/blog/my-post' } } },
    },
  }) as unknown as BlogListProps;

const renderSearch = async (props = makeProps()) => render((await BlogSearch(props)) ?? <></>);

describe('BlogSearch', () => {
  beforeEach(() => index.mockResolvedValue({ rootUrl: '/en/blog', posts: [] }));

  it('is a GET form to the blog page with a labelled "q" search box', async () => {
    const { container } = await renderSearch();

    const form = screen.getByRole('search');
    expect(form).toHaveAttribute('action', '/en/blog');
    expect(form).toHaveAttribute('method', 'get');
    expect(screen.getByRole('searchbox', { name: 'Search' })).toHaveAttribute('name', 'q');
    expect(screen.getByRole('button', { name: 'Search' })).toHaveAttribute('type', 'submit');
    expect(container.firstChild).toHaveClass('blog-search-component', 'extra-style');
    expect(index).toHaveBeenCalledWith({ site: 'site', language: 'en', root: '{ROOT}', cached: true });
  });

  it('searches the parent page without a datasource, with a hint in Pages', async () => {
    const { unmount } = await renderSearch(makeProps({ dataSource: '' }));
    expect(screen.getByRole('search')).toHaveAttribute('action', '/blog');
    expect(index).not.toHaveBeenCalled();
    unmount();

    await renderSearch(makeProps({ dataSource: '', isEditing: true }));
    expect(screen.getByText(/select the blog page as the datasource/)).toBeInTheDocument();
    expect(index).not.toHaveBeenCalled();
  });

  it('uses the uncached index in Pages', async () => {
    await renderSearch(makeProps({ isEditing: true }));
    expect(index).toHaveBeenCalledWith(expect.objectContaining({ cached: false }));
  });
});
