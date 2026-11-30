import { Field, RichTextField } from '@sitecore-content-sdk/nextjs';
import { ReactNode } from 'react';
import { CompatibleDatasource, ComponentProps, GraphQLField } from 'lib/component-props';

/**
 * "Accordion Item" child of the datasource. The FAQ shares the accordion's templates: an item's
 * Title is the question and its Description the answer.
 */
export interface FaqItem {
  id: string;
  title?: GraphQLField<Field<string>>;
  description?: GraphQLField<RichTextField>;
}

/**
 * Shape returned by the rendering's ComponentQuery (see docs/blog-implementation-plan.md, 3.2):
 * the "Accordion" datasource with its "Accordion Item" children.
 */
export interface FaqDatasource {
  heading?: GraphQLField<Field<string>>;
  /** Checkbox: add the heading to the article Contents */
  showInContents?: GraphQLField<Field<boolean | string>>;
  items?: { results?: FaqItem[] };
}

export interface FaqProps extends ComponentProps {
  fields?: CompatibleDatasource<FaqDatasource>;
}

/** One item (title + panel content), rendered on the server and passed to the client accordion */
export interface FaqAccordionItem {
  id: string;
  title: ReactNode;
  content: ReactNode;
}

export interface FaqAccordionProps {
  /** Prefix for the panel ids (unique per accordion on the page) */
  idPrefix: string;
  items: FaqAccordionItem[];
}
