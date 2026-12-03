import { Image, Link, RichText, Text } from '@sitecore-content-sdk/nextjs';

type TextField = { value: string };
type RichTextField = { value: string };
type ImageField = { value: { src: string; alt: string } };
type LinkField = {
  value: {
    href?: string;
    text?: string;
    description?: string;
    target?: string;
    title?: string;
    anchor?: string;
    querystring?: string;
    linktype?: string;
    class?: string;
  };
};

interface SiteFooterFields {
  copyrightText: TextField;
  exploreLink2: LinkField;
  youtubeLink: LinkField;
  brandLogo: ImageField;
  legalLink1: LinkField;
  linkedinLink: LinkField;
  legalLink2: LinkField;
  legalLink3: LinkField;
  visitAddressLine2: TextField;
  legalLink4: LinkField;
  facebookLink: LinkField;
  instagramLink: LinkField;
  quoteAttribution: TextField;
  exploreHeading: TextField;
  legalTagline: TextField;
  visitName: TextField;
  visitAddressLine1: TextField;
  exploreLink4: LinkField;
  brandDescription: RichTextField;
  newsletterDescription: RichTextField;
  followHeading: TextField;
  visitPhone: LinkField;
  visitEmail: LinkField;
  exploreLink1: LinkField;
  quoteText: TextField;
  visitHeading: TextField;
  exploreLink3: LinkField;
  newsletterLink: LinkField;
}

interface SiteFooterProps {
  fields?: SiteFooterFields;
  rendering?: {
    uid?: string;
    params?: Record<string, string>;
    dataSource?: string;
  };
}

const defaultFields: SiteFooterFields = {
  copyrightText: { value: '© 2026 Theatrum Romae Theatre Company. All rights reserved.' },
  exploreLink2: { value: { href: '/about', text: 'About', description: 'About' } },
  youtubeLink: {
    value: { href: 'https://youtube.com', text: 'YouTube', description: 'YouTube', target: '_blank' },
  },
  brandLogo: {
    value: { src: '/sitecore/media-library/project/app/logo-footer-placeholder.svg', alt: 'Theatrum Romae' },
  },
  legalLink1: { value: { href: '/privacy-policy', text: 'Privacy Policy', description: 'Privacy Policy' } },
  linkedinLink: {
    value: { href: 'https://linkedin.com', text: 'LinkedIn', description: 'LinkedIn', target: '_blank' },
  },
  legalLink2: { value: { href: '/terms-and-conditions', text: 'Terms', description: 'Terms' } },
  legalLink3: { value: { href: '/cookie-policy', text: 'Cookies', description: 'Cookies' } },
  visitAddressLine2: { value: 'London SE1 7XX' },
  legalLink4: { value: { href: '/accessibility', text: 'Accessibility', description: 'Accessibility' } },
  facebookLink: {
    value: { href: 'https://facebook.com', text: 'Facebook', description: 'Facebook', target: '_blank' },
  },
  instagramLink: {
    value: { href: 'https://instagram.com', text: 'Instagram', description: 'Instagram', target: '_blank' },
  },
  quoteAttribution: { value: 'Everything changes, nothing is lost.' },
  exploreHeading: { value: 'Explore' },
  legalTagline: { value: 'SPQR · SENATUS POPULUSQUE ROMANUS' },
  visitName: { value: 'Theatrum Romae Studio' },
  visitAddressLine1: { value: '12 Forum Lane' },
  exploreLink4: { value: { href: '/blog', text: 'Blog', description: 'Blog' } },
  brandDescription: { value: '<p>Ancient Rome, live on stage. Original theatre, Roman drama and performance-led education.</p>' },
  newsletterDescription: { value: '<p>News, Latin snippets and first access to tickets.</p>' },
  followHeading: { value: 'Social' },
  visitPhone: { value: { href: 'tel:+442079460123', text: '+44 20 7946 0123', description: '+44 20 7946 0123' } },
  visitEmail: {
    value: {
      href: 'mailto:hello@theatrumromae.com',
      text: 'hello@theatrumromae.com',
      description: 'hello@theatrumromae.com',
    },
  },
  exploreLink1: { value: { href: '/', text: 'Home', description: 'Home' } },
  quoteText: { value: '“Omnia mutantur, nihil interit.”' },
  visitHeading: { value: 'Visit' },
  exploreLink3: { value: { href: '/workshops', text: 'Workshops', description: 'Workshops' } },
  newsletterLink: { value: { href: '/newsletter', text: 'Join Newsletter', description: 'Join Newsletter' } },
};

const isLinkAvailable = (field?: LinkField) => Boolean(field?.value?.href);

const normalizeLinkField = (field: LinkField, target?: string): LinkField => ({
  value: {
    ...field?.value,
    text: field?.value?.description || field?.value?.text || '',
    target: target || field?.value?.target,
  },
});

const InstagramIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-none stroke-current" strokeWidth="1.8">
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

const FacebookIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-current">
    <path d="M13.4 20v-6.7h2.2l.3-2.6h-2.5V9c0-.8.2-1.3 1.4-1.3H16V5.3c-.2 0-.9-.1-1.8-.1-1.8 0-3 1.1-3 3.2v2.3H9v2.6h2.4V20h2z" />
  </svg>
);

const YouTubeIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-none stroke-current" strokeWidth="1.8">
    <rect x="3" y="6.5" width="18" height="11" rx="3" />
    <path d="M10 9.5l5 2.5-5 2.5v-5z" fill="currentColor" stroke="none" />
  </svg>
);

const LinkedInIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-current">
    <path d="M6.2 8.8a1.6 1.6 0 110-3.2 1.6 1.6 0 010 3.2zM4.8 10h2.8v9.2H4.8V10zm4.6 0H12v1.3h.1c.4-.8 1.4-1.7 2.9-1.7 3.1 0 3.7 2 3.7 4.7v4.9h-2.8v-4.4c0-1 0-2.4-1.5-2.4s-1.7 1.1-1.7 2.3v4.5H9.4V10z" />
  </svg>
);

interface SocialLinkProps {
  field: LinkField;
  icon: React.ReactNode;
}

const SocialLinkItem = ({ field, icon }: SocialLinkProps) => {
  if (!isLinkAvailable(field)) return null;

  const ariaLabel = field?.value?.description || field?.value?.text || 'Social link';
  const normalizedField = normalizeLinkField(field, '_blank');

  return (
    <li>
      <Link
        field={normalizedField}
        aria-label={ariaLabel}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C9A227] text-[#C9A227] transition-colors duration-200 hover:bg-[#C9A227] hover:text-[#1B1A1F] focus:outline-none focus:ring-2 focus:ring-[#C9A227] focus:ring-offset-2 focus:ring-offset-[#1B1A1F]"
      >
        <span className="sr-only">{ariaLabel}</span>
        {icon}
      </Link>
    </li>
  );
};

export const SiteFooter = (props: SiteFooterProps) => {
  if (!props?.fields) return null;

  const { fields = { ...defaultFields } } = props;
  const params = props?.rendering?.params ?? {};
  const uid = props?.rendering?.uid ?? 'site-footer';

  const mergedFields: SiteFooterFields = {
    ...defaultFields,
    ...fields,
    copyrightText: fields.copyrightText ?? defaultFields.copyrightText,
    exploreLink2: fields.exploreLink2 ?? defaultFields.exploreLink2,
    youtubeLink: fields.youtubeLink ?? defaultFields.youtubeLink,
    brandLogo: fields.brandLogo ?? defaultFields.brandLogo,
    legalLink1: fields.legalLink1 ?? defaultFields.legalLink1,
    linkedinLink: fields.linkedinLink ?? defaultFields.linkedinLink,
    legalLink2: fields.legalLink2 ?? defaultFields.legalLink2,
    legalLink3: fields.legalLink3 ?? defaultFields.legalLink3,
    visitAddressLine2: fields.visitAddressLine2 ?? defaultFields.visitAddressLine2,
    legalLink4: fields.legalLink4 ?? defaultFields.legalLink4,
    facebookLink: fields.facebookLink ?? defaultFields.facebookLink,
    instagramLink: fields.instagramLink ?? defaultFields.instagramLink,
    quoteAttribution: fields.quoteAttribution ?? defaultFields.quoteAttribution,
    exploreHeading: fields.exploreHeading ?? defaultFields.exploreHeading,
    legalTagline: fields.legalTagline ?? defaultFields.legalTagline,
    visitName: fields.visitName ?? defaultFields.visitName,
    visitAddressLine1: fields.visitAddressLine1 ?? defaultFields.visitAddressLine1,
    exploreLink4: fields.exploreLink4 ?? defaultFields.exploreLink4,
    brandDescription: fields.brandDescription ?? defaultFields.brandDescription,
    newsletterDescription: fields.newsletterDescription ?? defaultFields.newsletterDescription,
    followHeading: fields.followHeading ?? defaultFields.followHeading,
    visitPhone: fields.visitPhone ?? defaultFields.visitPhone,
    visitEmail: fields.visitEmail ?? defaultFields.visitEmail,
    exploreLink1: fields.exploreLink1 ?? defaultFields.exploreLink1,
    quoteText: fields.quoteText ?? defaultFields.quoteText,
    visitHeading: fields.visitHeading ?? defaultFields.visitHeading,
    exploreLink3: fields.exploreLink3 ?? defaultFields.exploreLink3,
    newsletterLink: fields.newsletterLink ?? defaultFields.newsletterLink,
  };

  const sectionHeadingClass = 'font-[Caladea,serif] text-[15px] font-bold uppercase tracking-[0.16em] text-[#C9A227]';
  const bodyLinkClass = 'font-[Poppins,sans-serif] text-[14px] font-normal leading-[1.6] text-[#F5F1EA] no-underline transition-all duration-200 hover:text-[#C9A227] hover:underline';
  const exploreLinkClass = 'font-[Poppins,sans-serif] text-[14px] font-medium uppercase tracking-[0.06em] leading-[1.6] text-[#F5F1EA] no-underline decoration-2 underline-offset-4 transition-all duration-200 hover:text-[#C9A227] hover:underline';
  const legalLinkClass = 'font-[Poppins,sans-serif] text-[13px] font-light leading-[1.6] text-[#F5F1EA]/75 no-underline transition-all duration-200 hover:text-[#C9A227] hover:underline';
  const infoTextClass = 'font-[Poppins,sans-serif] text-[14px] font-normal leading-[1.6] text-[#F5F1EA]';
  const footerBackgroundColor = params.BackgroundColor || '#1B1A1F';
  const footerTextColor = params.TextColor || '#F5F1EA';

  return (
    <footer
      id={uid}
      data-variant={params.Variant || 'default'}
      className="w-full border-t-[4px] border-[#9E2A20]"
      style={{ backgroundColor: footerBackgroundColor, color: footerTextColor }}
    >
      <section className="mx-auto max-w-[1200px] px-8 pt-16 sm:px-8">
        <section className="grid grid-cols-1 gap-10 text-center md:gap-12 lg:grid-cols-[1.4fr_1fr_1.1fr_1.1fr] lg:gap-12 lg:text-left" aria-label="Footer content">
          <article className="flex flex-col items-center lg:items-start">
            <div className="mb-6 w-full max-w-[220px]">
              <Image field={mergedFields.brandLogo} className="h-[80px] w-auto object-contain md:h-[96px]" />
            </div>
            <div className="mb-6 max-w-[320px] font-[Poppins,sans-serif] text-[14px] font-light leading-[1.7] text-[#F5F1EA]/85 [&_p]:m-0">
              <RichText field={mergedFields.brandDescription} />
            </div>
            <div className="max-w-[320px]">
              <div className="font-[Lora,serif] text-[16px] italic leading-[1.6] text-[#C9A227]">
                <Text field={mergedFields.quoteText} />
              </div>
              <div className="mt-2 font-[Poppins,sans-serif] text-[12px] font-light leading-[1.6] text-[#F5F1EA]/85">
                <Text field={mergedFields.quoteAttribution} />
              </div>
            </div>
          </article>

          <nav aria-labelledby={`${uid}-explore-heading`} className="flex flex-col items-center lg:items-start">
            <h2 id={`${uid}-explore-heading`} className={sectionHeadingClass}>
              <Text field={mergedFields.exploreHeading} />
            </h2>
            <ul className="mt-5 space-y-3">
              <li>
                <Link field={normalizeLinkField(mergedFields.exploreLink1)} className={exploreLinkClass} />
              </li>
              <li>
                <Link field={normalizeLinkField(mergedFields.exploreLink2)} className={exploreLinkClass} />
              </li>
              <li>
                <Link field={normalizeLinkField(mergedFields.exploreLink3)} className={exploreLinkClass} />
              </li>
              <li>
                <Link field={normalizeLinkField(mergedFields.exploreLink4)} className={exploreLinkClass} />
              </li>
            </ul>
          </nav>

          <address aria-labelledby={`${uid}-visit-heading`} className="not-italic">
            <div className="flex flex-col items-center lg:items-start">
              <h2 id={`${uid}-visit-heading`} className={sectionHeadingClass}>
                <Text field={mergedFields.visitHeading} />
              </h2>
              <div className="mt-5 space-y-2">
                <div className={infoTextClass}>
                  <Text field={mergedFields.visitName} />
                </div>
                <div className={infoTextClass}>
                  <Text field={mergedFields.visitAddressLine1} />
                </div>
                <div className={infoTextClass}>
                  <Text field={mergedFields.visitAddressLine2} />
                </div>
              </div>
              <div className="mt-5 space-y-3">
                <div>
                  <Link field={normalizeLinkField(mergedFields.visitEmail)} className={bodyLinkClass} />
                </div>
                <div>
                  <Link field={normalizeLinkField(mergedFields.visitPhone)} className={bodyLinkClass} />
                </div>
              </div>
            </div>
          </address>

          <section aria-labelledby={`${uid}-social-heading`} className="flex flex-col items-center lg:items-start">
            <h2 id={`${uid}-social-heading`} className={sectionHeadingClass}>
              <Text field={mergedFields.followHeading} />
            </h2>
            <ul className="mt-5 flex flex-wrap justify-center gap-3 lg:justify-start" aria-label="Social media links">
              <SocialLinkItem field={mergedFields.instagramLink} icon={<InstagramIcon />} />
              <SocialLinkItem field={mergedFields.facebookLink} icon={<FacebookIcon />} />
              <SocialLinkItem field={mergedFields.youtubeLink} icon={<YouTubeIcon />} />
              <SocialLinkItem field={mergedFields.linkedinLink} icon={<LinkedInIcon />} />
            </ul>
            <div className="mt-5 max-w-[280px] font-[Poppins,sans-serif] text-[14px] font-normal leading-[1.6] text-[#F5F1EA] [&_p]:m-0">
              <RichText field={mergedFields.newsletterDescription} />
            </div>
            <div className="mt-5">
              <Link
                field={normalizeLinkField(mergedFields.newsletterLink)}
                className="inline-flex items-center justify-center border-[1.5px] border-[#C9A227] px-[22px] py-3 font-[Poppins,sans-serif] text-[13px] font-medium uppercase tracking-[0.14em] text-[#C9A227] no-underline transition-colors duration-200 hover:bg-[#C9A227] hover:text-[#1B1A1F] focus:outline-none focus:ring-2 focus:ring-[#C9A227] focus:ring-offset-2 focus:ring-offset-[#1B1A1F]"
              />
            </div>
          </section>
        </section>

        <section className="mt-14 border-t border-[#F5F1EA]/15 py-6" aria-label="Legal information">
          <div className="flex flex-col items-center justify-between gap-5 text-center lg:flex-row lg:text-left">
            <div className="font-[Poppins,sans-serif] text-[13px] font-light leading-[1.6] text-[#F5F1EA]/75">
              <Text field={mergedFields.copyrightText} />
            </div>
            <nav aria-label="Legal links">
              <ul className="flex flex-wrap justify-center gap-x-6 gap-y-3 lg:justify-end">
                <li>
                  <Link field={normalizeLinkField(mergedFields.legalLink1)} className={legalLinkClass} />
                </li>
                <li>
                  <Link field={normalizeLinkField(mergedFields.legalLink2)} className={legalLinkClass} />
                </li>
                <li>
                  <Link field={normalizeLinkField(mergedFields.legalLink3)} className={legalLinkClass} />
                </li>
                <li>
                  <Link field={normalizeLinkField(mergedFields.legalLink4)} className={legalLinkClass} />
                </li>
              </ul>
            </nav>
          </div>
          <div className="pt-6 text-center font-[Caladea,serif] text-[12px] uppercase tracking-[0.3em] text-[#C9A227]">
            <Text field={mergedFields.legalTagline} />
          </div>
        </section>
      </section>
    </footer>
  );
};

export const Variant = SiteFooter;
export const Default = SiteFooter;
export default SiteFooter;