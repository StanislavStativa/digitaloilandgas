import { Text, RichText } from '@sitecore-content-sdk/nextjs';
import type { TextField, RichTextField } from '@sitecore-content-sdk/nextjs';

type ContentSectionProps = {
  fields?: {
    eyebrow?: TextField;
    heading?: TextField;
    intro?: TextField;
    body?: RichTextField;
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

const EMPTY_TEXT: TextField = { value: '' };
const EMPTY_RICH: RichTextField = { value: '' };

const hasText = (value: unknown): boolean => String(value ?? '').trim() !== '';

export const ContentSection = (props: ContentSectionProps) => {
  if (!props?.fields) return null;

  const fields = props.fields;
  const params = props.rendering?.params ?? {};
  const isEditing = Boolean(props.page?.mode?.isEditing);

  const eyebrow = fields.eyebrow ?? EMPTY_TEXT;
  const heading = fields.heading ?? EMPTY_TEXT;
  const intro = fields.intro ?? EMPTY_TEXT;
  const body = fields.body ?? EMPTY_RICH;

  const showEyebrow = isEditing || hasText(eyebrow.value);
  const showHeading = isEditing || hasText(heading.value);
  const showIntro = isEditing || hasText(intro.value);
  const showBody = isEditing || hasText(body.value);

  return (
    <section
      className="w-full px-4 pb-6 pt-16 md:px-6"
      data-rendering-id={props.rendering?.uid}
      data-variant={params.variantName ?? params.Variant ?? 'Variant'}
      data-datasource={props.rendering?.dataSource}
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="max-w-[760px] text-left text-[#1B1A1F]">
          {showEyebrow ? (
            <Text
              field={eyebrow}
              tag="p"
              className="mb-3 mt-0 font-['Poppins',Arial,sans-serif] text-[13px] font-medium uppercase tracking-[0.16em] text-[#9E2A20]"
            />
          ) : null}

          {showHeading ? (
            <Text
              field={heading}
              tag="h2"
              className="mb-[14px] mt-0 font-['Caladea',Georgia,serif] text-[30px] font-bold leading-[1.15] text-[#1B1A1F] md:text-[36px]"
            />
          ) : null}

          {showIntro ? (
            <Text
              field={intro}
              tag="p"
              className="m-0 font-['Poppins',Arial,sans-serif] text-[17px] leading-[1.6] text-[#1B1A1F]/80"
            />
          ) : null}

          {showBody ? (
            <RichText
              field={body}
              className="mt-5 font-['Poppins',Arial,sans-serif] text-[16px] leading-[1.7] text-[#1B1A1F] [&_p]:mb-3 [&_p]:mt-0 [&_h3]:mb-[6px] [&_h3]:mt-[18px] [&_h3]:font-['Caladea',Georgia,serif] [&_h3]:text-[21px] [&_h3]:font-bold [&_h3]:text-[#1B1A1F] [&_ul]:mb-3 [&_ul]:mt-0 [&_ul]:list-none [&_ul]:p-0 [&_li]:relative [&_li]:mb-[6px] [&_li]:pl-[18px] [&_li]:before:absolute [&_li]:before:left-[2px] [&_li]:before:top-[0.68em] [&_li]:before:h-[6px] [&_li]:before:w-[6px] [&_li]:before:rounded-full [&_li]:before:bg-[#C9A227] [&_li]:before:content-['']"
            />
          ) : null}
        </div>
      </div>
    </section>
  );
};

export const Default = ContentSection;
export default ContentSection;