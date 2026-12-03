import { Image, Link, Text } from '@sitecore-content-sdk/nextjs';

interface FeaturedBlogPostHighlightCardFields {
  Title: { value: string };
  Thumbnail: { value: { src: string; alt: string } };
  Summary: { value: string };
  'Publish Date': { value: string };
  'Reading Time': { value: string };
}

interface FeaturedBlogPostHighlightCardProps {
  fields?: FeaturedBlogPostHighlightCardFields;
  rendering?: {
    uid?: string;
    params?: Record<string, string>;
    dataSource?: string;
  };
}

const defaultFields: FeaturedBlogPostHighlightCardFields = {
  Title: { value: '' },
  Thumbnail: { value: { src: '', alt: '' } },
  Summary: { value: '' },
  'Publish Date': { value: '' },
  'Reading Time': { value: '' },
};

const formatPublishDate = (value?: string): string => {
  if (!value) return '';

  const isoDatePattern = /^\d{4}-\d{2}-\d{2}(T.*)?$/;
  if (!isoDatePattern.test(value)) return value;

  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) return value;

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsedDate);
};

export const FeaturedBlogPostHighlightCard = (props: FeaturedBlogPostHighlightCardProps) => {
  if (!props?.fields) return null;

  const { fields = defaultFields } = props;
  const params = props?.rendering?.params ?? {};

  const mergedFields: FeaturedBlogPostHighlightCardFields = {
    ...defaultFields,
    ...fields,
    Title: fields.Title ?? defaultFields.Title,
    Thumbnail: fields.Thumbnail ?? defaultFields.Thumbnail,
    Summary: fields.Summary ?? defaultFields.Summary,
    'Publish Date': fields['Publish Date'] ?? defaultFields['Publish Date'],
    'Reading Time': fields['Reading Time'] ?? defaultFields['Reading Time'],
  };

  const formattedPublishDate = formatPublishDate(mergedFields['Publish Date']?.value);
  const hasImage = Boolean(mergedFields.Thumbnail?.value?.src);
  const hasTitle = Boolean(mergedFields.Title?.value);
  const hasSummary = Boolean(mergedFields.Summary?.value);
  const hasPublishDate = Boolean(formattedPublishDate);
  const hasReadingTime = Boolean(mergedFields['Reading Time']?.value);
  const hasMeta = hasPublishDate || hasReadingTime;
  const variantName = params?.Variant ?? 'Variant';

  return (
    <article
      id={props?.rendering?.uid}
      data-variant={variantName}
      data-datasource={props?.rendering?.dataSource}
      className="overflow-hidden rounded-[4px] bg-[#1B1A1F]"
      aria-label="Featured story"
    >
      <section className="flex flex-col md:flex-row">
        {hasImage ? (
          <section className="w-full md:w-[55%]">
            <div className="aspect-[16/9] w-full md:h-full md:aspect-auto">
              <Image
                field={mergedFields.Thumbnail}
                className="h-full w-full object-cover"
              />
            </div>
          </section>
        ) : null}

        <section className="flex w-full md:w-[45%]">
          <div className="flex w-full flex-col justify-center gap-[14px] px-[22px] py-[24px] md:px-[44px] md:py-[40px] text-left">
            <p
              className="m-0 font-[Poppins] text-[12px] font-medium uppercase tracking-[0.18em] text-[#C9A227]"
              aria-label="Featured story label"
            >
              Featured story
            </p>

            {hasTitle ? (
              <h2 className="m-0 font-[Caladea] text-[26px] font-bold leading-[1.15] text-[#F5F1EA] md:text-[36px]">
                <Text field={mergedFields.Title} />
              </h2>
            ) : null}

            {hasMeta ? (
              <div className="flex flex-wrap items-center gap-[8px] font-[Poppins] text-[14px] font-light text-[#C9A227]">
                {hasPublishDate ? <Text field={{ value: formattedPublishDate }} /> : null}
                {hasPublishDate && hasReadingTime ? <span aria-hidden="true">·</span> : null}
                {hasReadingTime ? <Text field={mergedFields['Reading Time']} /> : null}
              </div>
            ) : null}

            {hasSummary ? (
              <p className="m-0 max-w-[44ch] overflow-hidden font-[Poppins] text-[15px] font-light leading-[1.65] text-[rgba(245,241,234,0.82)] md:text-[16px] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:4]">
                <Text field={mergedFields.Summary} />
              </p>
            ) : null}

            <div className="pt-[8px]">
              <Link
                field={{ value: { href: '#', text: 'Read the story' } }}
                className="inline-flex w-fit items-center justify-center rounded-[2px] bg-[#C9A227] px-[26px] py-[15px] font-[Poppins] text-[13px] font-semibold uppercase tracking-[0.12em] text-[#1B1A1F] no-underline transition-opacity duration-200 hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[#F5F1EA] focus:ring-offset-2 focus:ring-offset-[#1B1A1F]"
                aria-label="Read the story"
              />
            </div>
          </div>
        </section>
      </section>
    </article>
  );
};

export const Default = FeaturedBlogPostHighlightCard;