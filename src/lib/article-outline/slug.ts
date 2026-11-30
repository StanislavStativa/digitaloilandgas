/**
 * Heading text → URL fragment, as on the old site: "Pump & Equipment Control: remote" →
 * "pump-equipment-control-remote". Unicode letters and digits are kept ("größe", "добыча"),
 * so non-Latin headings get readable ids too.
 */
export const slugify = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');

/** Fallback id when a heading has no letters or digits (e.g. "—") */
const EMPTY_SLUG = 'section';

/**
 * Hands out unique ids across the whole page: the first "summary" stays "summary", the next ones
 * become "summary-2", "summary-3", … Ids that already exist in the HTML are reserved first.
 */
export const createIdRegistry = () => {
  const taken = new Set<string>();

  return {
    reserve(id: string) {
      taken.add(id);
    },
    claim(text: string): string {
      const base = slugify(text) || EMPTY_SLUG;
      let id = base;
      for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
      taken.add(id);
      return id;
    },
  };
};
