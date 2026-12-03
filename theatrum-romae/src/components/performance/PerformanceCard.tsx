import { Text, Link } from '@sitecore-content-sdk/nextjs';
import type { TextField, LinkField } from '@sitecore-content-sdk/nextjs';

type PerformanceCardProps = {
  fields?: {
    venue?: TextField;
    performanceTime?: TextField;
    status?: TextField;
    priceFrom?: TextField;
    performanceDate?: TextField;
    bookingLink?: LinkField;
  };
  rendering?: {
    uid?: string;
    params?: Record<string, string>;
    dataSource?: string;
  };
  page?: {
    mode?: {
      isEditing?: boolean;
    };
  };
};

const EMPTY_LINK: LinkField = { value: { href: '', text: '' } };
const EMPTY_TEXT: TextField = { value: '' };

const hasText = (value: unknown): boolean => String(value ?? '').trim() !== '';

export const PerformanceCard = (props: PerformanceCardProps) => {
  if (!props?.fields) return null;

  const fields = props.fields;
  const params = props.rendering?.params ?? {};
  const isEditing = Boolean(props.page?.mode?.isEditing);

  const status = fields.status ?? EMPTY_TEXT;
  const performanceDate = fields.performanceDate ?? EMPTY_TEXT;
  const performanceTime = fields.performanceTime ?? EMPTY_TEXT;
  const venue = fields.venue ?? EMPTY_TEXT;
  const priceFrom = fields.priceFrom ?? EMPTY_TEXT;
  const bookingLink = fields.bookingLink ?? EMPTY_LINK;

  const hasPerformanceTime = hasText(performanceTime.value);
  const hasVenue = hasText(venue.value);

  const showStatus = isEditing || hasText(status.value);
  const showPerformanceDate = isEditing || hasText(performanceDate.value);
  const showPerformanceTime = isEditing || hasPerformanceTime;
  const showVenue = isEditing || hasVenue;
  const showMetaSeparator = isEditing || (hasPerformanceTime && hasVenue);
  const showPriceFrom = isEditing || hasText(priceFrom.value);
  const showBookingLink = isEditing || hasText(bookingLink.value?.href);

  return (
    <section
      className="w-full px-4 md:px-6"
      data-rendering-id={props.rendering?.uid}
      data-variant={params.variantName ?? params.Variant ?? 'Variant'}
      data-datasource={props.rendering?.dataSource}
    >
      <div className="mx-auto max-w-[1200px] pb-4">
        <article className="grid grid-cols-1 gap-[14px] rounded-[2px] border border-[#C9A227]/30 border-l-4 border-l-[#9E2A20] bg-[#1B1A1F] p-6 text-[#F5F1EA] md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_180px] md:items-center md:gap-6 md:py-6 md:pl-8 md:pr-10">
          <div className="flex flex-col items-start gap-[10px]">
            {showStatus ? (
              <Text
                field={status}
                tag="span"
                className="inline-flex w-fit rounded-full bg-[#C9A227] px-[14px] py-[6px] font-['Poppins',Arial,sans-serif] text-[13px] font-medium uppercase tracking-[0.16em] text-[#1B1A1F]"
              />
            ) : null}
            {showPerformanceDate ? (
              <Text
                field={performanceDate}
                tag="h3"
                className="m-0 font-['Caladea',Georgia,serif] text-[26px] font-bold leading-[1.2] text-[#F5F1EA]"
              />
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-['Poppins',Arial,sans-serif] text-[14px] uppercase tracking-[0.14em] text-[#C9A227]">
            {showPerformanceTime ? <Text field={performanceTime} tag="span" /> : null}
            {showMetaSeparator ? <span aria-hidden="true">·</span> : null}
            {showVenue ? <Text field={venue} tag="span" /> : null}
          </div>

          <div>
            {showPriceFrom ? (
              <Text
                field={priceFrom}
                tag="p"
                className="m-0 font-['Poppins',Arial,sans-serif] text-[16px] leading-[1.4] text-[#F5F1EA]/80"
              />
            ) : null}
          </div>

          <div className="w-full md:justify-self-end">
            {showBookingLink ? (
              <Link
                field={bookingLink}
                className="flex min-h-[48px] w-full items-center justify-center rounded-[2px] bg-[#C9A227] px-4 py-[14px] text-center font-['Poppins',Arial,sans-serif] text-[14px] font-medium uppercase tracking-[0.14em] text-[#1B1A1F] no-underline transition-colors duration-200 hover:bg-[#F5F1EA] focus:outline-none focus:ring-2 focus:ring-[#F5F1EA] focus:ring-offset-2 focus:ring-offset-[#1B1A1F]"
              />
            ) : null}
          </div>
        </article>
      </div>
    </section>
  );
};

export const Default = PerformanceCard;
export default PerformanceCard;