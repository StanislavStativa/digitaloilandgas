import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Default as ArticleBody } from 'components/article/ArticleBody';
import { Default as ArticleContents } from 'components/article/ArticleContents';
import { Default as ArticleHeroImage } from 'components/article/ArticleHeroImage';
import { Default as ArticleMeta } from 'components/article/ArticleMeta';
import { getDictionaryLabels } from 'lib/dictionary';
import { HERO, makeArticleProps, richText } from './article.mockData';

jest.mock('lib/dictionary', () => ({
  getDictionaryLabels: jest.fn(async (_site: string, defaults: Record<string, string>) => defaults),
}));
// The real map imports every component; the source resolves '.sitecore/…' through tsconfig paths
jest.mock('../../../../.sitecore/component-map', () => ({ __esModule: true, default: {} }));
jest.mock('@sitecore-content-sdk/nextjs', () => jest.requireActual('../../mocks/contentSdkFields'));

const jsonLd = (container: HTMLElement) =>
  JSON.parse(container.querySelector('script[type="application/ld+json"]')?.textContent ?? 'null');

describe('ArticleHeroImage', () => {
  it("renders the page's Hero Image eagerly, with its alt text and the wrapper id/styles", () => {
    const { container } = render(<ArticleHeroImage {...makeArticleProps()} />);
    const image = screen.getByRole('img', { name: HERO.alt });
    expect(image).toHaveAttribute('src', HERO.src);
    expect(image).toHaveAttribute('loading', 'eager');
    expect(image).toHaveAttribute('fetchpriority', 'high');
    expect(container.firstChild).toHaveClass('component', 'article-hero-image', 'extra-style');
    expect(container.firstChild).toHaveAttribute('id', 'rid');
  });

  it('renders nothing on the live site without an image, and a hint in Pages', () => {
    const { container, unmount } = render(<ArticleHeroImage {...makeArticleProps({ fields: { 'Hero Image': { value: {} } } })} />);
    expect(container).toBeEmptyDOMElement();
    unmount();

    render(<ArticleHeroImage {...makeArticleProps({ isEditing: true, fields: { 'Hero Image': { value: {} } } })} />);
    expect(screen.getByText(/set the page's Hero Image field/)).toBeInTheDocument();
  });
});

describe('ArticleMeta', () => {
  const renderMeta = async (props = makeArticleProps()) => render(await ArticleMeta(props));

  it('renders the title as the H1 and "By: author | date | N min"', async () => {
    await renderMeta();
    expect(screen.getByRole('heading', { level: 1, name: 'What to automate first' })).toBeInTheDocument();
    const line = document.querySelector('.article-meta__line') as HTMLElement;
    expect(line).toHaveTextContent('By: Jane Doe | November 10, 2026 | 8 min');
    expect(within(line).getByText('November 10, 2026')).toHaveAttribute('dateTime', '2026-11-10T00:00:00.000Z');
  });

  it('leaves out empty parts and the empty Sitecore date on the live site', async () => {
    await renderMeta(
      makeArticleProps({ fields: { Author: { value: '' }, 'Publish Date': { value: '0001-01-01T00:00:00Z' } } }),
    );
    expect(document.querySelector('.article-meta__line')).toHaveTextContent(/^8 min$/);
  });

  it('uses dictionary patterns', async () => {
    (getDictionaryLabels as jest.Mock).mockResolvedValueOnce({ BlogBy: 'Von {author}', BlogReadingTime: '{minutes} Min.' });
    await renderMeta(makeArticleProps({ fields: { 'Publish Date': { value: '' } } }));
    expect(document.querySelector('.article-meta__line')).toHaveTextContent('Von Jane Doe | 8 Min.');
  });
});

describe('ArticleBody', () => {
  it('wraps the article placeholder in an <article>', () => {
    render(<ArticleBody {...makeArticleProps({ params: { DynamicPlaceholderId: '4' } })} />);
    const placeholder = screen.getByTestId('placeholder');
    expect(placeholder).toHaveAttribute('data-name', 'article-4');
    expect(placeholder.closest('article')).toBeInTheDocument();
  });

  it('emits BlogPosting structured data from the page fields and the article text', () => {
    const article = [richText('rt1', '<h2>One two</h2><p>three four five</p>'), richText('rt2', '<p>six&nbsp;seven</p>')];
    const { container } = render(<ArticleBody {...makeArticleProps({ article })} />);

    expect(jsonLd(container)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      mainEntityOfPage: { '@type': 'WebPage', '@id': 'http://localhost:3000/blog/what-to-automate-first' },
      url: 'http://localhost:3000/blog/what-to-automate-first',
      headline: 'What to automate first',
      description: 'Card summary',
      image: HERO.src,
      datePublished: '2026-11-10T00:00:00.000Z',
      dateModified: '2026-11-20T08:00:00.000Z',
      author: { '@type': 'Person', name: 'Jane Doe' },
      publisher: { '@type': 'Organization', name: 'Digital Oil & Gas Solutions', url: 'http://localhost:3000' },
      keywords: ['automation', 'tank monitoring'],
      wordCount: 7,
      inLanguage: 'en',
    });
  });

  it('uses the publisher as author without an Author, and no structured data in Pages', () => {
    const { container, unmount } = render(<ArticleBody {...makeArticleProps({ fields: { Author: { value: '' } } })} />);
    expect(jsonLd(container).author).toEqual({ '@type': 'Organization', name: 'Digital Oil & Gas Solutions', url: 'http://localhost:3000' });
    unmount();

    const editing = render(<ArticleBody {...makeArticleProps({ isEditing: true })} />);
    expect(jsonLd(editing.container)).toBeNull();
  });
});

describe('ArticleContents', () => {
  const article = [
    richText('rt1', '<h2>Summary</h2><h3>Detail</h3><h4>Too deep</h4>'),
    richText('rt2', '<h2>Next steps</h2>'),
  ];
  const renderContents = async (props = makeArticleProps({ article })) => render((await ArticleContents(props)) ?? <></>);

  it('renders the article outline as nested links, 3 levels by default', async () => {
    await renderContents();
    const nav = screen.getByRole('navigation', { name: 'Contents' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Summary', '#summary'],
      ['Detail', '#detail'],
      ['Too deep', '#too-deep'],
      ['Next steps', '#next-steps'],
    ]);
    expect(links[1].closest('ul')).toHaveClass('article-contents__sublist');
  });

  it('limits the depth with MaxDepth', async () => {
    await renderContents(makeArticleProps({ article, params: { MaxDepth: '1' } }));
    expect(within(screen.getByRole('navigation')).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Summary',
      'Next steps',
    ]);
  });

  it('toggles the list on small screens', async () => {
    await renderContents();
    const toggle = screen.getByRole('button', { name: 'Contents' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('navigation')).toHaveClass('is-open');
    expect(document.getElementById(toggle.getAttribute('aria-controls') as string)).toBeInTheDocument();
  });

  it('marks the section being read', async () => {
    const tops: Record<string, number> = { summary: -300, detail: 40, 'too-deep': 500, 'next-steps': 900 };
    document.body.innerHTML = Object.keys(tops)
      .map((id) => `<h2 id="${id}"></h2>`)
      .join('');
    Object.keys(tops).forEach((id) => {
      (document.getElementById(id) as HTMLElement).getBoundingClientRect = () => ({ top: tops[id] }) as DOMRect;
    });
    // Synchronous frames; 0 = "no frame pending", like after a real frame has run
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 0;
    });

    await act(async () => {
      await renderContents();
    });
    expect(screen.getByRole('link', { name: 'Detail' })).toHaveAttribute('aria-current', 'location');

    tops['next-steps'] = 100;
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByRole('link', { name: 'Next steps' })).toHaveAttribute('aria-current', 'location');
    expect(screen.getByRole('link', { name: 'Detail' })).not.toHaveAttribute('aria-current');
  });

  it('renders nothing on the live site without headings, and a hint in Pages', async () => {
    const live = await renderContents(makeArticleProps({ article: [richText('rt1', '<p>No headings</p>')] }));
    expect(live.container).toBeEmptyDOMElement();
    live.unmount();

    await renderContents(makeArticleProps({ isEditing: true }));
    expect(screen.getByText(/no headings yet/)).toBeInTheDocument();
  });
});
