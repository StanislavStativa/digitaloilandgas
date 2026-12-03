import React from 'react';
import { Text } from '@sitecore-content-sdk/nextjs';

type TextField = {
  value?: string;
};

type DateField = {
  value?: string;
};

type LinkedItemLike = {
  id?: string;
  name?: string;
  displayName?: string;
  fields?: {
    Name?: TextField;
    Title?: TextField;
  };
};

type DroplinkField = {
  value?: string;
  targetItem?: LinkedItemLike;
  item?: LinkedItemLike;
  targetItems?: LinkedItemLike[];
  items?: LinkedItemLike[];
  name?: string;
  displayName?: string;
};

interface BlogPostHeaderFields {
  Category: DroplinkField;
  Title: TextField;
  Author: DroplinkField;
  'Publish Date': DateField;
  'reading time': TextField;
}

interface BlogPostHeaderProps {
  fields?: BlogPostHeaderFields;
  rendering?: {
    uid?: string;
    params?: Record<string, string>;
    dataSource?: string;
  };
}

const defaultFields: BlogPostHeaderFields = {
  Category: { value: 'Category' },
  Title: { value: 'Blog Post Title' },
  Author: { value: 'Author' },
  'Publish Date': { value: '2026-10-07T00:00:00Z' },
  'reading time': { value: '5 min read' },
};

const isLikelyGuid = (value: string) => /^\{?[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}\}?$/i.test(value.trim());

const getLinkedItemName = (item?: LinkedItemLike): string => {
  if (!item) return '';
  return item.fields?.Name?.value || item.displayName || item.name || item.fields?.Title?.value || '';
};

const getDroplinkDisplayValue = (field?: DroplinkField): string => {
  if (!field) return '';

  const directValue = typeof field.value === 'string' ? field.value.trim() : '';
  if (directValue && !isLikelyGuid(directValue)) {
    return directValue;
  }

  const singleItemValue = getLinkedItemName(field.targetItem || field.item);
  if (singleItemValue) {
    return singleItemValue;
  }

  const multipleItems = field.targetItems || field.items || [];
  if (multipleItems.length > 0) {
    return multipleItems.map((item) => getLinkedItemName(item)).filter(Boolean).join(', ');
  }

  return field.displayName || field.name || '';
};

const formatPublishDate = (value?: string): string => {
  if (!value) return '';

  const trimmed = value.trim();
  const isoLikePattern = /^\d{4}-\d{2}-\d{2}(?:[Tt ].*)?$/;
  if (!isoLikePattern.test(trimmed)) {
    return trimmed;
  }

  const parsedDate = new Date(trimmed);
  if (Number.isNaN(parsedDate.getTime())) {
    return trimmed;
  }

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsedDate);
};

export const BlogPostHeader = (props: BlogPostHeaderProps) => {
  if (!props?.fields) return null;

  const fields: BlogPostHeaderFields = {
    ...defaultFields,
    ...props.fields,
    Category: { ...defaultFields.Category, ...props.fields.Category },
    Title: { ...defaultFields.Title, ...props.fields.Title },
    Author: { ...defaultFields.Author, ...props.fields.Author },
    'Publish Date': { ...defaultFields['Publish Date'], ...props.fields['Publish Date'] },
    'reading time': { ...defaultFields['reading time'], ...props.fields['reading time'] },
  };
  const params = props?.rendering?.params ?? {};

  const categoryField: TextField = {
    value: getDroplinkDisplayValue(fields.Category) || defaultFields.Category.value,
  };
  const authorField: TextField = {
    value: getDroplinkDisplayValue(fields.Author) || defaultFields.Author.value,
  };
  const publishDateField: TextField = {
    value: formatPublishDate(fields['Publish Date']?.value) || formatPublishDate(defaultFields['Publish Date'].value),
  };
  const readingTimeField: TextField = {
    value: fields['reading time']?.value || defaultFields['reading time'].value,
  };

  const metaItems = [
    { key: 'author', field: authorField, className: 'font-medium' },
    { key: 'publish-date', field: publishDateField, className: 'font-light' },
    { key: 'reading-time', field: readingTimeField, className: 'font-light' },
  ].filter((item) => Boolean(item.field.value?.trim()));

  const metaNodes = metaItems.map((item, index) => (
    <React.Fragment key={item.key}>
      {index > 0 ? <span aria-hidden="true" className="text-[#C9A227]">·</span> : null}
      <span className={item.className}>
        <Text field={item.field} />
      </span>
    </React.Fragment>
  ));

  return (
    <header
      id={props?.rendering?.uid}
      data-variant={params?.Variant || 'Variant'}
      data-source={props?.rendering?.dataSource || ''}
      className="border-b-[6px] border-b-[#9E2A20] bg-[#1B1A1F]"
    >
      <section className="mx-auto max-w-[860px] px-6 pb-8 pt-11 sm:px-8 md:px-10 md:pb-12 md:pt-[72px]">
        <article className="text-left">
          {categoryField.value?.trim() ? (
            <div className="inline-flex rounded-full bg-[#C9A227] px-[14px] py-[7px]">
              <span className="font-medium uppercase tracking-[0.14em] text-[#1B1A1F] text-[12px] leading-none">
                <Text field={categoryField} />
              </span>
            </div>
          ) : null}

          <h1 className="mt-[22px] mb-[20px] text-left font-bold leading-[1.12] text-[#F5F1EA] text-[32px] md:text-[52px]" style={{ fontFamily: 'Caladea, serif' }}>
            <Text field={fields.Title} />
          </h1>

          {metaNodes.length > 0 ? (
            <p className="flex flex-wrap items-center gap-2 text-[13px] leading-[1.4] text-[#C9A227] md:text-[15px]" style={{ fontFamily: 'Poppins, sans-serif' }}>
              {metaNodes}
            </p>
          ) : null}
        </article>
      </section>
    </header>
  );
};
export const Default = BlogPostHeader;