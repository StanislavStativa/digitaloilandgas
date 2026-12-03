import { Text } from '@sitecore-content-sdk/nextjs';

type TextField = {
  value: string;
  editable?: string;
};

interface BlogListingIntroFields {
  eyebrow: TextField;
  title: TextField;
  intro: TextField;
}

interface BlogListingIntroProps {
  fields?: BlogListingIntroFields;
  rendering?: {
    uid?: string;
    params?: Record<string, string>;
    dataSource?: string;
  };
}

export const BlogListingIntro = (props: BlogListingIntroProps) => {
  if (!props?.fields) return null;

  const defaultFields: BlogListingIntroFields = {
    eyebrow: { value: '' },
    title: { value: '' },
    intro: { value: '' },
  };

  const { fields = defaultFields } = props;
  const params = props?.rendering?.params ?? {};
  const resolvedFields: BlogListingIntroFields = {
    ...defaultFields,
    ...fields,
    eyebrow: { ...defaultFields.eyebrow, ...fields.eyebrow },
    title: { ...defaultFields.title, ...fields.title },
    intro: { ...defaultFields.intro, ...fields.intro },
  };

  const isEditing = Boolean(
    resolvedFields.eyebrow?.editable || resolvedFields.title?.editable || resolvedFields.intro?.editable
  );

  const eyebrowHasContent = Boolean(resolvedFields.eyebrow?.value?.trim() || resolvedFields.eyebrow?.editable);
  const titleHasContent = Boolean(resolvedFields.title?.value?.trim() || resolvedFields.title?.editable);
  const introHasContent = Boolean(resolvedFields.intro?.value?.trim() || resolvedFields.intro?.editable);
  const centerContent = params.Alignment === 'center';

  return (
    <section
      data-component="BlogListingIntro"
      data-variant="Variant"
      data-rendering-id={props?.rendering?.uid}
      data-datasource={props?.rendering?.dataSource}
      className="w-full bg-[#11131A] text-[#F3EEE7] border-b-4 border-[#C0392B]"
      aria-labelledby={titleHasContent ? `blog-listing-intro-title-${props?.rendering?.uid ?? 'default'}` : undefined}
    >
      <div className="mx-auto w-full max-w-[1440px] px-6 py-14 sm:px-8 sm:py-16 md:px-12 md:py-20 lg:px-16 lg:py-24 xl:px-[72px]">
        <div className={centerContent ? 'max-w-4xl text-center' : 'max-w-5xl'}>
          {(eyebrowHasContent || isEditing) && (
            <div className={centerContent ? 'mb-6 flex justify-center md:mb-8' : 'mb-6 md:mb-8'}>
              <div className="inline-flex min-h-[3rem] items-center rounded-full bg-[#D4A61E] px-7 py-3 text-[#11131A]">
                <Text
                  tag="span"
                  field={resolvedFields.eyebrow}
                  className="font-montserrat text-xs font-semibold uppercase tracking-[0.24em] sm:text-sm"
                />
              </div>
            </div>
          )}

          {(titleHasContent || isEditing) && (
            <Text
              tag="h1"
              id={`blog-listing-intro-title-${props?.rendering?.uid ?? 'default'}`}
              field={resolvedFields.title}
              className="font-caladea text-[3rem] leading-[0.95] tracking-[-0.02em] text-[#F3EEE7] sm:text-[3.5rem] md:text-[4.25rem] lg:text-[5.125rem]"
            />
          )}

          {(introHasContent || isEditing) && (
            <Text
              tag="p"
              field={resolvedFields.intro}
              className="font-montserrat mt-6 max-w-3xl text-lg leading-8 text-[#E8DED2] sm:text-xl sm:leading-9 md:mt-8 md:text-[2rem] md:leading-[1.35]"
            />
          )}
        </div>
      </div>
    </section>
  );
};
export const Default = BlogListingIntro;
export default BlogListingIntro;