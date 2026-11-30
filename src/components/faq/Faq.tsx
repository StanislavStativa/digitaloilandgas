import { RichText, Text } from '@sitecore-content-sdk/nextjs';
import StructuredData from 'components/structured-data/StructuredData';
import { getArticleOutline } from 'lib/article-outline';
import { getDatasource, getFieldValue } from 'lib/component-props';
import { getDictionaryLabels } from 'lib/dictionary';
import { cn } from 'lib/utils';
import { buildFaqPageJsonLd } from 'src/lib/structured-data/schema';
import { FaqAccordion } from './FaqAccordion';
import { FaqItem, FaqProps } from './faq.props';

const LABEL_DEFAULTS = {
  /** Heading when the datasource's Heading is empty */
  BlogFaq: 'Frequently asked questions',
};

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const isComplete = (item: FaqItem) =>
  Boolean(text(getFieldValue(item.title)?.value) && text(getFieldValue(item.description)?.value));

/**
 * FAQ: an accordion of the "Accordion Item" children of its "Accordion" datasource (ComponentQuery).
 * It uses the accordion's templates (item Title = question, Description = answer), so a future
 * Accordion rendering can take its place, or the FAQ can become its variant, with no datasource changes.
 * - In the article placeholder with "Show In Contents" checked, its heading is a Contents entry and the
 *   section gets that entry's id.
 * - Emits FAQPage structured data from the same items.
 * - In Pages every answer is open and every field is editable inline.
 */
export const Default = async ({ fields, params, rendering, page }: FaqProps) => {
  const { styles, RenderingIdentifier } = params;
  const isEditing = Boolean(page?.mode?.isEditing);
  const datasource = getDatasource(fields);
  const labels = await getDictionaryLabels(page?.siteName, LABEL_DEFAULTS);

  // Live site: only complete pairs. Pages: every item, so empty fields stay editable
  const items = (datasource?.items?.results ?? []).filter((item) => item && (isEditing || isComplete(item)));
  if (!items.length && !isEditing) return null;

  const outline = rendering?.uid ? getArticleOutline(page?.layout?.sitecore?.route).byRendering.get(rendering.uid) : undefined;
  const sectionId = outline?.entries[0]?.id ?? (typeof RenderingIdentifier === 'string' ? RenderingIdentifier : undefined);
  const headingField = getFieldValue(datasource?.heading);
  const idPrefix = `faq-${rendering?.uid ?? 'list'}`;

  const faqJsonLd = isEditing
    ? null
    : buildFaqPageJsonLd({
        // Google accepts basic HTML in an Answer's text
        mainEntity: items.map((item) => ({
          question: text(getFieldValue(item.title)?.value),
          answer: text(getFieldValue(item.description)?.value),
        })),
      });

  return (
    <section id={sectionId} className={cn('component faq-component', isEditing && 'is-editing', styles)}>
      <div className="component-content">
        <h2 className="faq__heading">
          {isEditing || text(headingField?.value) ? <Text field={headingField} /> : labels.BlogFaq}
        </h2>

        {isEditing && (
          <span className="is-empty-hint">
            {!datasource
              ? 'FAQ: select or create an Accordion datasource'
              : items.length
                ? 'FAQ: add or reorder questions as Accordion Item children of the datasource (Title = question, Description = answer). "Show In Contents" adds the heading to the article Contents'
                : 'FAQ: add Accordion Item children to the datasource (Title = question, Description = answer)'}
          </span>
        )}

        {isEditing ? (
          // Pages: every answer open and editable
          <div className="faq__items">
            {items.map((item) => (
              <div key={item.id} className="faq__item">
                <h3 className="faq__question">
                  <Text tag="span" field={getFieldValue(item.title)} className="faq__question-text" />
                </h3>
                <RichText field={getFieldValue(item.description)} className="faq__answer" />
              </div>
            ))}
          </div>
        ) : (
          <FaqAccordion
            idPrefix={idPrefix}
            items={items.map((item) => ({
              id: item.id,
              title: text(getFieldValue(item.title)?.value),
              content: <RichText field={getFieldValue(item.description)} />,
            }))}
          />
        )}
      </div>

      {faqJsonLd && <StructuredData id={`jsonld-${idPrefix}`} data={faqJsonLd} />}
    </section>
  );
};
