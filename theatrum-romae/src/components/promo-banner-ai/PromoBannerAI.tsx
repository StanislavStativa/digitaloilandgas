import { Text, Link } from '@sitecore-content-sdk/nextjs';
import type { TextField, LinkField } from '@sitecore-content-sdk/nextjs';

type PromoBannerProps = {
  fields?: {
    eyebrow?: TextField;
    heading?: TextField;
    text?: TextField;
    ctalink?: LinkField;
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

export const PromoBanner = (props: PromoBannerProps) => {
  if (!props?.fields) return null;

  const fields = props.fields;
  const params = props.rendering?.params ?? {};
  const isEditing = Boolean(props.page?.mode?.isEditing);

  const eyebrow = fields.eyebrow ?? EMPTY_TEXT;
  const heading = fields.heading ?? EMPTY_TEXT;
  const text = fields.text ?? EMPTY_TEXT;
  const ctaLink = fields.ctalink ?? EMPTY_LINK;

  const showEyebrow = isEditing || hasText(eyebrow.value);
  const showHeading = isEditing || hasText(heading.value);
  const showText = isEditing || hasText(text.value);
  const showButton = isEditing || hasText(ctaLink.value?.href);

  return (
    <section
      className="box-border w-full px-4 pb-16 pt-12 md:px-6"
      data-rendering-id={props.rendering?.uid}
      data-variant={params.variantName ?? params.Variant ?? 'Variant'}
      data-datasource={props.rendering?.dataSource}
    >
      <div className="mx-auto box-border w-full max-w-[1200px]">
        <div className="box-border grid w-full grid-cols-1 items-center gap-5 overflow-hidden rounded-[2px] border-t-4 border-[#C9A227] bg-[#5E2750] px-6 py-8 text-[#F5F1EA] md:grid-cols-[minmax(0,1fr)_240px] md:gap-10 md:p-12">
          <div className="min-w-0">
            {showEyebrow ? (
              <Text
                field={eyebrow}
                tag="p"
                className="mb-3 mt-0 font-['Poppins',Arial,sans-serif] text-[13px] font-medium uppercase tracking-[0.16em] text-[#C9A227]"
              />
            ) : null}

            {showHeading ? (
              <Text
                field={heading}
                tag="h2"
                className="mb-3 mt-0 font-['Caladea',Georgia,serif] text-[28px] font-bold leading-[1.2] text-[#F5F1EA] md:text-[34px]"
              />
            ) : null}

            {showText ? (
              <Text
                field={text}
                tag="p"
                className="m-0 max-w-[620px] font-['Poppins',Arial,sans-serif] text-[16px] leading-[1.6] text-[#F5F1EA]/85"
              />
            ) : null}
          </div>

          <div className="w-full min-w-0">
            {showButton ? (
              <Link
                field={ctaLink}
                className="box-border flex min-h-[48px] w-full items-center justify-center rounded-[2px] bg-[#C9A227] px-4 py-[14px] text-center font-['Poppins',Arial,sans-serif] text-[14px] font-medium uppercase tracking-[0.14em] text-[#1B1A1F] no-underline transition-colors duration-200 hover:bg-[#F5F1EA] hover:no-underline focus:outline-none focus:ring-2 focus:ring-[#F5F1EA] focus:ring-offset-2 focus:ring-offset-[#5E2750]"
              />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
};

export const Default = PromoBanner;
export default PromoBanner;