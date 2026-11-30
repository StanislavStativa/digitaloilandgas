import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { Default as Faq } from 'components/faq/Faq';
import { FaqProps } from 'components/faq/faq.props';

jest.mock('lib/dictionary', () => ({
  getDictionaryLabels: jest.fn(async (_site: string, defaults: Record<string, string>) => defaults),
}));
jest.mock('@sitecore-content-sdk/nextjs', () => jest.requireActual('../../mocks/contentSdkFields'));

const item = (n: number, question = `Question ${n}?`, answer = `<p>Answer ${n}</p>`) => ({
  id: `item${n}`,
  title: { jsonValue: { value: question } },
  description: { jsonValue: { value: answer } },
});

const makeProps = (
  options: {
    heading?: string;
    showInContents?: boolean;
    items?: ReturnType<typeof item>[];
    isEditing?: boolean;
    noDatasource?: boolean;
    inArticle?: boolean;
  } = {},
): FaqProps => {
  const datasource = {
    heading: { jsonValue: { value: options.heading ?? 'Frequently asked questions' } },
    showInContents: { jsonValue: { value: options.showInContents ?? true } },
    items: { results: options.items ?? [item(1), item(2), item(3)] },
  };
  const rendering = { uid: 'faq1', componentName: 'Faq', fields: { data: { datasource } } };
  return {
    rendering,
    params: { styles: 'extra-style' },
    fields: options.noDatasource ? undefined : { data: { datasource } },
    page: {
      mode: { isEditing: Boolean(options.isEditing), isPreview: false },
      siteName: 'site',
      locale: 'en',
      layout: {
        sitecore: {
          route: {
            fields: {},
            placeholders: options.inArticle === false ? { 'headless-main': [rendering] } : { 'article-{*}': [rendering] },
          },
        },
      },
    },
  } as unknown as FaqProps;
};

const renderFaq = async (props = makeProps()) => render((await Faq(props)) ?? <></>);

describe('Faq', () => {
  it('renders the heading and the questions as an accordion with the first answer open', async () => {
    await renderFaq();

    expect(screen.getByRole('heading', { level: 2, name: 'Frequently asked questions' })).toBeInTheDocument();
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-expanded'))).toEqual(['true', 'false', 'false']);
    expect(buttons[0].closest('h3')).toBeInTheDocument();

    const panel = document.getElementById(buttons[1].getAttribute('aria-controls') as string) as HTMLElement;
    expect(panel).not.toBeVisible();
    expect(panel).toHaveTextContent('Answer 2'); // closed answers stay in the HTML
  });

  it('opens and closes answers independently', async () => {
    await renderFaq();
    const [first, second] = screen.getAllByRole('button');

    fireEvent.click(second);
    expect(second).toHaveAttribute('aria-expanded', 'true');
    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Answer 2')).toBeVisible();

    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'false');
  });

  it('gets its Contents id inside an article, and no id outside one (without a RenderingIdentifier)', async () => {
    const { container, unmount } = await renderFaq();
    expect(container.querySelector('section')).toHaveAttribute('id', 'frequently-asked-questions');
    expect(container.querySelector('section')).toHaveClass('component', 'faq-component', 'extra-style');
    unmount();

    const outside = await renderFaq(makeProps({ inArticle: false }));
    expect(outside.container.querySelector('section')).not.toHaveAttribute('id');
  });

  it('emits FAQPage structured data with every complete pair', async () => {
    const { container } = await renderFaq(makeProps({ items: [item(1), item(2, '')] }));
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')?.textContent ?? 'null');
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [{ '@type': 'Question', name: 'Question 1?', acceptedAnswer: { '@type': 'Answer', text: '<p>Answer 1</p>' } }],
    });
    // The incomplete item is skipped on the live site
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('falls back to the dictionary heading, and renders nothing without items on the live site', async () => {
    const { unmount } = await renderFaq(makeProps({ heading: '' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Frequently asked questions' })).toBeInTheDocument();
    unmount();

    const empty = await renderFaq(makeProps({ items: [] }));
    expect(empty.container).toBeEmptyDOMElement();
  });

  it('in Pages: every answer open, no accordion buttons, no structured data, and hints', async () => {
    const { container, unmount } = await renderFaq(makeProps({ isEditing: true, items: [item(1), item(2, '')] }));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Answer 1')).toBeVisible();
    expect(container.querySelectorAll('.faq__item')).toHaveLength(2);
    expect(container.querySelector('script[type="application/ld+json"]')).toBeNull();
    expect(screen.getByText(/add or reorder questions/)).toBeInTheDocument();
    unmount();

    await renderFaq(makeProps({ isEditing: true, noDatasource: true }));
    expect(screen.getByText(/select or create an Accordion datasource/)).toBeInTheDocument();
  });
});
