import { Image, Link } from '@sitecore-content-sdk/nextjs';

type ImageField = {
  value?: {
    src?: string;
    alt?: string;
  };
};

type LinkField = {
  value?: {
    href?: string;
    text?: string;
  };
};

interface NavigationMenuFields {
  Logo: ImageField;
  HomeLink: LinkField;
  AboutLink: LinkField;
  WorkshopsLink: LinkField;
  BlogLink: LinkField;
}

interface NavigationMenuProps {
  fields?: NavigationMenuFields;
  rendering?: {
    uid?: string;
    params?: Record<string, string>;
    dataSource?: string;
  };
}

const defaultFields: NavigationMenuFields = {
  Logo: {
    value: {
      src: '',
      alt: '',
    },
  },
  HomeLink: {
    value: {
      href: '',
      text: '',
    },
  },
  AboutLink: {
    value: {
      href: '',
      text: '',
    },
  },
  WorkshopsLink: {
    value: {
      href: '',
      text: '',
    },
  },
  BlogLink: {
    value: {
      href: '',
      text: '',
    },
  },
};

export const NavigationMenu = (props: NavigationMenuProps) => {
  if (!props?.fields) return null;

  const { fields = defaultFields, rendering } = props;
  const params = props?.rendering?.params ?? {};

  const mergedFields: NavigationMenuFields = {
    ...defaultFields,
    ...fields,
    Logo: {
      ...defaultFields.Logo,
      ...fields.Logo,
      value: {
        ...defaultFields.Logo.value,
        ...fields.Logo?.value,
      },
    },
    HomeLink: {
      ...defaultFields.HomeLink,
      ...fields.HomeLink,
      value: {
        ...defaultFields.HomeLink.value,
        ...fields.HomeLink?.value,
      },
    },
    AboutLink: {
      ...defaultFields.AboutLink,
      ...fields.AboutLink,
      value: {
        ...defaultFields.AboutLink.value,
        ...fields.AboutLink?.value,
      },
    },
    WorkshopsLink: {
      ...defaultFields.WorkshopsLink,
      ...fields.WorkshopsLink,
      value: {
        ...defaultFields.WorkshopsLink.value,
        ...fields.WorkshopsLink?.value,
      },
    },
    BlogLink: {
      ...defaultFields.BlogLink,
      ...fields.BlogLink,
      value: {
        ...defaultFields.BlogLink.value,
        ...fields.BlogLink?.value,
      },
    },
  };

  const backgroundClass = params.BackgroundColorClass || 'bg-[#12121a]';
  const borderClass = params.BorderColorClass || 'border-b-[#b33a2b]';
  const textClass = params.TextColorClass || 'text-[#f3eee8]';
  const containerClass = params.ContainerWidthClass || 'max-w-[1280px]';
  const hasLogo = Boolean(mergedFields.Logo?.value?.src);
  const logoAriaLabel = mergedFields.Logo?.value?.alt || undefined;

  return (
    <header
      className={`${backgroundClass} border-b-4 ${borderClass} w-full`}
      data-rendering-id={rendering?.uid}
      data-datasource={rendering?.dataSource}
      data-variant={params.variantName || 'Variant'}
    >
      <nav aria-label="Primary" className="w-full">
        <section
          className={`${containerClass} mx-auto flex flex-col items-center justify-center gap-6 px-6 py-5 sm:px-8 md:flex-row md:items-center md:justify-between md:gap-8 md:py-6`}
        >
          <section className="flex w-full justify-center md:w-auto md:justify-start">
            {hasLogo ? (
              <Link
                field={mergedFields.HomeLink}
                aria-label={logoAriaLabel}
                className="inline-flex items-center justify-center transition-opacity duration-200 hover:opacity-85 focus:outline-none focus:ring-2 focus:ring-[#d6c3a5] focus:ring-offset-2 focus:ring-offset-[#12121a]"
              >
                <Image
                  field={mergedFields.Logo}
                  className="h-16 w-auto md:h-[72px]"
                />
              </Link>
            ) : (
              <section aria-hidden="true" className="h-16 w-[120px] md:h-[72px] md:w-[170px]" />
            )}
          </section>

          <section className="w-full md:w-auto">
            <ul className="grid grid-cols-2 gap-x-6 gap-y-4 text-center md:flex md:flex-row md:items-center md:justify-end md:gap-10 md:text-right">
              <li className="list-none">
                <Link
                  field={mergedFields.HomeLink}
                  className={`${textClass} inline-flex items-center justify-center font-semibold uppercase tracking-[0.22em] transition-colors duration-200 hover:text-[#d6c3a5] focus:outline-none focus:ring-2 focus:ring-[#d6c3a5] focus:ring-offset-2 focus:ring-offset-[#12121a] text-sm sm:text-base`}
                />
              </li>
              <li className="list-none">
                <Link
                  field={mergedFields.AboutLink}
                  className={`${textClass} inline-flex items-center justify-center font-semibold uppercase tracking-[0.22em] transition-colors duration-200 hover:text-[#d6c3a5] focus:outline-none focus:ring-2 focus:ring-[#d6c3a5] focus:ring-offset-2 focus:ring-offset-[#12121a] text-sm sm:text-base`}
                />
              </li>
              <li className="list-none">
                <Link
                  field={mergedFields.WorkshopsLink}
                  className={`${textClass} inline-flex items-center justify-center font-semibold uppercase tracking-[0.22em] transition-colors duration-200 hover:text-[#d6c3a5] focus:outline-none focus:ring-2 focus:ring-[#d6c3a5] focus:ring-offset-2 focus:ring-offset-[#12121a] text-sm sm:text-base`}
                />
              </li>
              <li className="list-none">
                <Link
                  field={mergedFields.BlogLink}
                  className={`${textClass} inline-flex items-center justify-center font-semibold uppercase tracking-[0.22em] transition-colors duration-200 hover:text-[#d6c3a5] focus:outline-none focus:ring-2 focus:ring-[#d6c3a5] focus:ring-offset-2 focus:ring-offset-[#12121a] text-sm sm:text-base`}
                />
              </li>
            </ul>
          </section>
        </section>
      </nav>
    </header>
  );
};
   export const Default = NavigationMenu;
   export default NavigationMenu;