import { Link, Text } from '@sitecore-content-sdk/nextjs';

interface TextField {
  value: string;
  editable?: string;
}

interface LinkField {
  value: {
    href: string;
    text: string;
  };
  editableFirstPart?: string;
  editableLastPart?: string;
}

interface SectionHeadingFields {
  eyebrow: TextField;
  title: TextField;
  link: LinkField;
}

interface SectionHeadingProps {
  fields?: SectionHeadingFields;
  rendering?: {
    uid?: string;
    params?: Record<string, string>;
    dataSource?: string;
  };
}

const defaultFields: SectionHeadingFields = {
  eyebrow: {
    value: 'From the blog',
  },
  title: {
    value: 'Latest from the stage',
  },
  link: {
    value: {
      href: '/blog',
      text: 'View all posts',
    },
  },
};

const hasTextFieldContent = (field?: TextField) => {
  const textValue = field?.value?.trim();
  const editableValue = field?.editable?.trim();
  return Boolean(textValue || editableValue);
};

const hasLinkFieldContent = (field?: LinkField) => {
  const hrefValue = field?.value?.href?.trim();
  const textValue = field?.value?.text?.trim();
  const editableFirstPart = field?.editableFirstPart?.trim();
  const editableLastPart = field?.editableLastPart?.trim();
  return Boolean(hrefValue || textValue || editableFirstPart || editableLastPart);
};

export const SectionHeading = (props: SectionHeadingProps) => {
  if (!props?.fields) return null;

  const { rendering = {} } = props;
  const params = rendering?.params ?? {};
  const fields: SectionHeadingFields = {
    ...defaultFields,
    ...props.fields,
    link: {
      ...defaultFields.link,
      ...props.fields.link,
      value: {
        ...defaultFields.link.value,
        ...props.fields.link?.value,
      },
    },
  };

  const showEyebrow = hasTextFieldContent(fields.eyebrow);
  const showTitle = hasTextFieldContent(fields.title);
  const showLink = hasLinkFieldContent(fields.link);
  const hasVisibleContent = showEyebrow || showTitle || showLink;

  if (!hasVisibleContent) {
    return null;
  }

  const backgroundClass = params.BackgroundColor === 'white' ? 'bg-white' : 'bg-stone-100';
  const alignmentClass = params.Alignment === 'center' ? 'items-center' : 'items-start';

  return (
    <section
      className={`${backgroundClass} border-t-4 border-t-red-700`}
      data-component="SectionHeading"
      data-rendering-id={rendering?.uid}
      data-datasource={rendering?.dataSource}
    >
      <header className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-10 sm:px-8 md:flex-row md:items-end md:justify-between md:gap-10 md:px-12 md:py-14 lg:px-16 lg:py-16">
        <div className={`flex min-w-0 flex-1 flex-col ${alignmentClass}`}>
          {showEyebrow ? (
            <div className="mb-4">
              <Text
                field={fields.eyebrow}
                tag="p"
                className="text-xs font-semibold uppercase tracking-[0.32em] text-amber-600 sm:text-sm"
              />
            </div>
          ) : null}

          {showTitle ? (
            <Text
              field={fields.title}
              tag="h2"
              className="font-serif text-4xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-5xl"
            />
          ) : null}

          {(showEyebrow || showTitle) ? (
            <span aria-hidden="true" className="mt-6 h-1 w-16 bg-red-700" />
          ) : null}
        </div>

        {showLink ? (
          <div className="md:flex md:shrink-0 md:justify-end">
            <Link
              field={fields.link}
              className="inline-flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.28em] text-slate-900 transition-colors duration-200 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-red-700 focus:ring-offset-2 focus:ring-offset-stone-100"
            >
              <span className="inline-block">→</span>
            </Link>
          </div>
        ) : null}
      </header>
    </section>
  );
};
export const Default = SectionHeading;
export default SectionHeading;