import { Image, Link, Text } from '@sitecore-content-sdk/nextjs';
import type { ImageField, LinkField, TextField } from '@sitecore-content-sdk/nextjs';

/* ------------------------------------------------------------------
   ShowHero (variant A) — control for the A/B test with ShowHero B
   Same content and design as ShowHero B; only difference:
   the buttons sit in the text column, below the dates.
   Data template: /sitecore/templates/Project/TheatrumRomae/Show Hero
------------------------------------------------------------------- */

// Brand fonts (Theatrum Romae brand kit). The fonts themselves are loaded
// once, globally, in the site stylesheet; these classes only apply them.
const caladea = "font-['Caladea',Georgia,serif]";
const lora = "font-['Lora',Georgia,serif]";
const poppins = "font-['Poppins',Arial,sans-serif]";

interface ShowHeroFields {
  eyebrow?: TextField;
  title?: TextField;
  tagline?: TextField;
  dates?: TextField;
  venue?: TextField;
  posterImage?: ImageField;
  primaryAction?: LinkField;
  secondaryAction?: LinkField;
}

interface ShowHeroProps {
  fields?: ShowHeroFields;
  params?: { styles?: string; [key: string]: string | undefined };
  rendering?: {
    uid?: string;
    dataSource?: string;
    params?: { styles?: string; [key: string]: string | undefined };
  };
  page?: { mode?: { isEditing?: boolean } };
}

const CalendarIcon = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    className="shrink-0"
  >
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);

// Empty link used when a link field is missing, so <Link> always gets a defined field
const EMPTY_LINK: LinkField = { value: { href: '', text: '' } };

const PlayIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" className="shrink-0">
    <path d="M8 5v14l11-7z" />
  </svg>
);

// Shared button styles
const buttonBase =
  `${poppins} inline-flex min-h-[52px] w-full items-center justify-center gap-[10px] ` +
  'rounded-[2px] border-[1.5px] px-3 py-[15px] text-center text-[14px] font-medium uppercase ' +
  'leading-none tracking-[0.14em] md:w-auto md:px-7 no-underline transition-colors duration-200 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] focus-visible:ring-offset-2 ' +
  'focus-visible:ring-offset-[#1B1A1F]';

const primaryButton =
  `${buttonBase} border-[#C9A227] bg-[#C9A227] text-[#1B1A1F] hover:border-[#F5F1EA] hover:bg-[#F5F1EA] hover:text-[#1B1A1F]`;

const secondaryButton =
  `${buttonBase} border-[#F5F1EA] bg-transparent text-[#F5F1EA] hover:border-[#C9A227] hover:text-[#C9A227]`;

export const ShowHero = (props: ShowHeroProps) => {
  if (!props?.fields) return null;

  const fields = props.fields;
  const styles = props?.rendering?.params?.styles || props?.params?.styles || '';
  const isEditing = !!props?.page?.mode?.isEditing;

  // In editing mode every field is rendered so authors can fill it in.
  const show = {
    eyebrow: isEditing || !!fields.eyebrow?.value,
    title: isEditing || !!fields.title?.value,
    tagline: isEditing || !!fields.tagline?.value,
    dates: isEditing || !!fields.dates?.value,
    venue: isEditing || !!fields.venue?.value,
    poster: isEditing || !!fields.posterImage?.value?.src,
    primary: isEditing || !!fields.primaryAction?.value?.href,
    secondary: isEditing || !!fields.secondaryAction?.value?.href,
  };
  const showSeparator = show.dates && show.venue;

  return (
    <section
      className={`w-full border-b-4 border-[#9E2A20] bg-[#1B1A1F] text-[#F5F1EA] ${styles}`}
      data-rendering-id={props?.rendering?.uid}
      data-datasource={props?.rendering?.dataSource}
    >
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-6 py-14 md:grid-cols-[7fr_5fr] md:gap-16 md:px-8 md:py-24">
        {/* Left column: text only */}
        <div className="order-2 md:order-1">
          {show.eyebrow ? (
            <Text
              tag="p"
              field={fields.eyebrow}
              style={{ margin: 0 }}
              className={`${poppins} inline-block rounded-full bg-[#C9A227] px-[18px] py-2 text-[13px] font-medium uppercase leading-none tracking-[0.16em] text-[#1B1A1F]`}
            />
          ) : null}

          {show.title ? (
            <Text
              tag="h1"
              field={fields.title}
              style={{ marginTop: 24, marginBottom: 0 }}
              className={`${caladea} text-[40px] font-bold normal-case leading-[1.05] tracking-normal text-[#F5F1EA] md:text-[64px]`}
            />
          ) : null}

          {show.tagline ? (
            <Text
              tag="p"
              field={fields.tagline}
              style={{ marginTop: 24, marginBottom: 0 }}
              className={`${lora} max-w-[600px] text-[18px] italic leading-[1.6] text-[#F5F1EA]/85 md:text-[20px]`}
            />
          ) : null}

          {show.dates || show.venue ? (
            <p
              style={{ marginTop: 28, marginBottom: 0 }}
              className={`${poppins} flex flex-wrap items-center gap-x-[10px] gap-y-1 text-[14px] font-medium uppercase leading-[1.4] tracking-[0.12em] text-[#C9A227]`}
            >
              <CalendarIcon />
              {show.dates ? <Text tag="span" field={fields.dates} /> : null}
              {showSeparator ? <span aria-hidden="true">·</span> : null}
              {show.venue ? <Text tag="span" field={fields.venue} /> : null}
            </p>
          ) : null}
          {show.primary || show.secondary ? (
            <div
              role="group"
              aria-label="Show actions"
              style={{ marginTop: 36 }}
              className="flex flex-col gap-4 md:flex-row"
            >
              {show.primary ? (
                <Link field={fields.primaryAction ?? EMPTY_LINK} prefetch={false} className={primaryButton} />
              ) : null}
              {show.secondary ? (
                <Link field={fields.secondaryAction ?? EMPTY_LINK} prefetch={false} className={secondaryButton}>
                  <PlayIcon />
                  <span>{fields.secondaryAction?.value?.text}</span>
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Right column: poster */}
        <div className="order-1 mx-auto w-full max-w-[300px] md:order-2 md:mr-0 md:max-w-[420px]">
          {show.poster ? (
            <div className="rounded-[2px] outline outline-1 outline-offset-[10px] outline-[#C9A227]">
              <div className="aspect-[3/4] w-full overflow-hidden rounded-[2px]">
                <Image field={fields.posterImage} className="h-full w-full object-cover" />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export const Default = ShowHero;
export default ShowHero;
