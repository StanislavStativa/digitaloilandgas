import { Image, Link, Text } from '@sitecore-content-sdk/nextjs';

interface BlogPostCardVariantFields {
  Title: { value: string };
  'Publish Date': { value: string };
  'Reading Time': { value: string };
  PostLink: { value: { href: string; text: string } };
  Thumbnail: { value: { src: string; alt: string } };
}

interface BlogPostCardVariantProps {
  fields?: BlogPostCardVariantFields;
  rendering?: {
    uid?: string;
    params?: Record<string, string>;
    dataSource?: string;
  };
}

const defaultFields: BlogPostCardVariantFields = {
  Title: {
    value: '',
  },
  'Publish Date': {
    value: '',
  },
  'Reading Time': {
    value: '',
  },
  PostLink: {
    value: {
      href: '',
      text: '',
    },
  },
  Thumbnail: {
    value: {
      src: '',
      alt: '',
    },
  },
};

const isIsoLikeDate = (value: string) => /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value);

const formatPublishDate = (value: string): string => {
  const trimmedValue = value.trim();

  if (!trimmedValue) return '';
  if (!isIsoLikeDate(trimmedValue)) return trimmedValue;

  const normalizedValue = trimmedValue.includes('T') ? trimmedValue : `${trimmedValue}T00:00:00Z`;
  const date = new Date(normalizedValue);

  if (Number.isNaN(date.getTime())) return trimmedValue;

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
};

export const BlogPostCardVariant = (props: BlogPostCardVariantProps) => {
  if (!props?.fields) return null;

  const { fields = { ...defaultFields } } = props;
  const params = props?.rendering?.params ?? {};

  const mergedFields: BlogPostCardVariantFields = {
    Title: fields.Title ?? defaultFields.Title,
    'Publish Date': fields['Publish Date'] ?? defaultFields['Publish Date'],
    'Reading Time': fields['Reading Time'] ?? defaultFields['Reading Time'],
    PostLink: fields.PostLink ?? defaultFields.PostLink,
    Thumbnail: fields.Thumbnail ?? defaultFields.Thumbnail,
  };

  const titleValue = mergedFields.Title?.value?.trim() ?? '';
  const publishDateValue = mergedFields['Publish Date']?.value?.trim() ?? '';
  const readingTimeValue = mergedFields['Reading Time']?.value?.trim() ?? '';
  const hasImage = Boolean(mergedFields.Thumbnail?.value?.src);
  const hasTitle = Boolean(titleValue);
  const formattedPublishDate = formatPublishDate(publishDateValue);
  const hasPublishDate = Boolean(formattedPublishDate);
  const hasReadingTime = Boolean(readingTimeValue);
  const hasLink = Boolean(mergedFields.PostLink?.value?.href);
  const variantName = params?.variantName ?? 'Variant';
  const formattedPublishDateField = { value: formattedPublishDate };

  return (
    <article
      className="flex w-full min-w-0 flex-col overflow-hidden rounded-[4px] border border-[rgba(27,26,31,0.14)] bg-[#F5F1EA]"
      data-component="BlogPostCardVariant"
      data-variant={variantName}
      data-rendering-id={props?.rendering?.uid}
      data-datasource={props?.rendering?.dataSource}
    >
      {hasImage ? (
        <section className="m-0 w-full p-0">
          <div className="m-0 aspect-[16/9] w-full overflow-hidden p-0">
            <Image
              field={mergedFields.Thumbnail}
              className="m-0 h-full w-full p-0 object-cover align-top"
            />
          </div>
          <div className="h-[3px] w-full bg-[#C9A227]" />
        </section>
      ) : null}

      <section className="flex w-full min-w-0 flex-col items-start gap-[10px] p-[20px_22px_22px]">
        {hasTitle ? (
          <header className="m-0 w-full min-w-0 p-0">
            <h3 className="m-0 line-clamp-3 p-0 text-[23px] font-bold leading-[1.25] text-[#1B1A1F] [font-family:Caladea,serif]">
              <Text field={mergedFields.Title} />
            </h3>
          </header>
        ) : null}

        {hasPublishDate || hasReadingTime ? (
          <p className="m-0 flex w-full min-w-0 flex-wrap items-center gap-[6px] p-0 text-[13px] font-normal leading-[1.4] text-[rgba(27,26,31,0.66)] [font-family:Poppins,sans-serif]">
            {hasPublishDate ? <Text field={formattedPublishDateField} /> : null}
            {hasPublishDate && hasReadingTime ? <span className="m-0 p-0">·</span> : null}
            {hasReadingTime ? <Text field={mergedFields['Reading Time']} /> : null}
          </p>
        ) : null}

        {hasLink ? (
          <footer className="m-0 mt-[6px] w-full min-w-0 p-0">
            <Link
              field={mergedFields.PostLink}
              className="m-0 inline underline decoration-current underline-offset-[4px] p-0 text-[14px] font-semibold leading-[1.4] text-[#9E2A20] [font-family:Poppins,sans-serif] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E2A20] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F1EA]"
            >
              Read the story
            </Link>
          </footer>
        ) : null}
      </section>
    </article>
  );
};

export const Default = BlogPostCardVariant;