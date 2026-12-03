import { Text, RichText, Link } from '@sitecore-content-sdk/nextjs';
import type { TextField, LinkField, RichTextField } from '@sitecore-content-sdk/nextjs';

type TicketTierCardProps = {
  fields?: {
    badge?: TextField;
    tierName?: TextField;
    price?: TextField;
    priceNote?: TextField;
    description?: TextField;
    benefits?: RichTextField;
    tierLink?: LinkField;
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
const EMPTY_RICH: RichTextField = { value: '' };

const hasText = (value: unknown): boolean => String(value ?? '').trim() !== '';

export const TicketTierCard = (props: TicketTierCardProps) => {
  if (!props?.fields) return null;

  const fields = props.fields;
  const params = props.rendering?.params ?? {};
  const isEditing = Boolean(props.page?.mode?.isEditing);

  const badge = fields.badge ?? EMPTY_TEXT;
  const tierName = fields.tierName ?? EMPTY_TEXT;
  const price = fields.price ?? EMPTY_TEXT;
  const priceNote = fields.priceNote ?? EMPTY_TEXT;
  const description = fields.description ?? EMPTY_TEXT;
  const benefits = fields.benefits ?? EMPTY_RICH;
  const tierLink = fields.tierLink ?? EMPTY_LINK;

  const showBadge = isEditing || hasText(badge.value);
  const showTierName = isEditing || hasText(tierName.value);
  const showPrice = isEditing || hasText(price.value);
  const showPriceNote = isEditing || hasText(priceNote.value);
  const showDescription = isEditing || hasText(description.value);
  const showBenefits = isEditing || hasText(benefits.value);
  const showButton = isEditing || hasText(tierLink.value?.href);

  return (
    <section
      className="w-full px-4 md:px-6"
      data-rendering-id={props.rendering?.uid}
      data-variant={params.variantName ?? params.Variant ?? 'Variant'}
      data-datasource={props.rendering?.dataSource}
    >
      <div className="mx-auto max-w-[1200px] pb-4">
        <article className="grid grid-cols-1 gap-[14px] rounded-[2px] border border-[#C9A227] border-l-4 bg-[#F5F1EA] p-6 text-[#1B1A1F] md:grid-cols-[1.3fr_1fr_220px] md:items-center md:gap-8 md:px-8 md:py-7">
          <div className="flex flex-col items-start gap-2">
            {showBadge ? (
              <Text
                field={badge}
                tag="span"
                className="inline-flex w-fit rounded-full bg-[#5E2750] px-[14px] py-[6px] font-['Poppins',Arial,sans-serif] text-[13px] font-medium uppercase tracking-[0.16em] text-[#F5F1EA]"
              />
            ) : null}
            {showTierName ? (
              <Text
                field={tierName}
                tag="h3"
                className="m-0 font-['Caladea',Georgia,serif] text-[26px] font-bold leading-[1.2] text-[#1B1A1F]"
              />
            ) : null}
            {showDescription ? (
              <Text
                field={description}
                tag="p"
                className="m-0 font-['Poppins',Arial,sans-serif] text-[15px] leading-[1.6] text-[#1B1A1F]"
              />
            ) : null}
          </div>

          <div>
            {showBenefits ? (
              <RichText
                field={benefits}
                className="border-t border-[#C9A227]/40 pt-[14px] font-['Poppins',Arial,sans-serif] text-[15px] leading-[1.6] text-[#1B1A1F] md:border-l md:border-t-0 md:pl-6 md:pt-0 [&_p]:m-0 [&_ul]:m-0 [&_ul]:list-none [&_ul]:p-0 [&_li]:relative [&_li]:mb-[6px] [&_li]:pl-[18px] [&_li]:before:absolute [&_li]:before:left-[2px] [&_li]:before:top-[0.62em] [&_li]:before:h-[6px] [&_li]:before:w-[6px] [&_li]:before:rounded-full [&_li]:before:bg-[#C9A227] [&_li]:before:content-['']"
              />
            ) : null}
          </div>

          <div className="flex flex-col items-start md:items-end md:text-right">
            {showPrice ? (
              <Text
                field={price}
                tag="span"
                className="font-['Caladea',Georgia,serif] text-[44px] font-bold leading-none text-[#9E2A20]"
              />
            ) : null}
            {showPriceNote ? (
              <Text
                field={priceNote}
                tag="span"
                className="mt-[6px] font-['Poppins',Arial,sans-serif] text-[14px] text-[#1B1A1F]/70"
              />
            ) : null}
            {showButton ? (
              <Link
                field={tierLink}
                className="mt-[14px] flex min-h-[48px] w-full items-center justify-center rounded-[2px] bg-[#1B1A1F] px-[14px] py-[14px] text-center font-['Poppins',Arial,sans-serif] text-[14px] font-medium uppercase tracking-[0.14em] text-[#F5F1EA] no-underline transition-colors duration-200 hover:bg-[#9E2A20] focus:outline-none focus:ring-2 focus:ring-[#C9A227] focus:ring-offset-2 focus:ring-offset-[#F5F1EA]"
              />
            ) : null}
          </div>
        </article>
      </div>
    </section>
  );
};

export const Default = TicketTierCard;
export default TicketTierCard;