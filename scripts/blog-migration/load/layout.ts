/**
 * Builds a post's `__Final Renderings` from the reference post's: the article placeholder's
 * Rich Text and FAQ entries are replaced by one entry per article block, everything else is
 * copied as it is. Pure.
 */
import { bracedId, deterministicId, sameId } from '../lib/ids';

export interface RenderingEntry {
  xml: string;
  start: number;
  end: number;
  attrs: Record<string, string>;
  selfClosing: boolean;
}

const ENTRY = /<r\b[^>]*?(\/?)>/g;
const ATTR = /([\w:.-]+)="([^"]*)"/g;

const decode = (value: string) =>
  value.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Rendering entries (elements `<r>` with a uid); the root `<r>` has none and is skipped */
export function parseRenderingEntries(xml: string): RenderingEntry[] {
  const entries: RenderingEntry[] = [];
  for (const match of xml.matchAll(ENTRY)) {
    const attrs: Record<string, string> = {};
    for (const [, name, value] of match[0].matchAll(ATTR)) attrs[name] = decode(value);
    if (!attrs.uid) continue;
    entries.push({ xml: match[0], start: match.index!, end: match.index! + match[0].length, attrs, selfClosing: match[1] === '/' });
  }
  return entries;
}

/** True when the placeholder key's last segment is `name` or a dynamic key `name-{uid}-0` */
export function isInPlaceholder(key: string | undefined, name: string): boolean {
  const last = (key ?? '').split('/').filter(Boolean).pop() ?? '';
  return last.toLowerCase() === name.toLowerCase() || last.toLowerCase().startsWith(`${name.toLowerCase()}-`);
}

export interface ArticleRenderings {
  richTextRenderingId: string;
  faqRenderingId: string;
  placeholder: string;
}

export function findArticleEntries(xml: string, ids: ArticleRenderings) {
  const entries = parseRenderingEntries(xml).filter(
    (e) =>
      isInPlaceholder(e.attrs['s:ph'] ?? e.attrs.ph, ids.placeholder) &&
      (sameId(e.attrs['s:id'] ?? e.attrs.id ?? '', ids.richTextRenderingId) ||
        sameId(e.attrs['s:id'] ?? e.attrs.id ?? '', ids.faqRenderingId)),
  );
  const isFaq = (e: RenderingEntry) => sameId(e.attrs['s:id'] ?? e.attrs.id ?? '', ids.faqRenderingId);
  return { entries, richText: entries.find((e) => !isFaq(e)), faq: entries.find(isFaq) };
}

const setAttr = (xml: string, name: string, value: string): string => {
  const escaped = value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const pattern = new RegExp(`(\\s${name.replace(/[.:]/g, '\\$&')}=")[^"]*(")`);
  return pattern.test(xml) ? xml.replace(pattern, `$1${escaped}$2`) : xml.replace(/\s*\/>$/, ` ${name}="${escaped}" />`);
};

export interface LayoutBlock {
  kind: 'richText' | 'faq';
  datasourceId: string;
}

/**
 * @param seed Makes the new uids stable per post, so a rerun writes the same XML
 */
export function buildPostLayout(referenceXml: string, ids: ArticleRenderings, blocks: LayoutBlock[], seed: string): string {
  const { entries, richText, faq } = findArticleEntries(referenceXml, ids);
  if (!entries.length || !richText) {
    throw new Error(`The reference post has no Rich Text rendering in the "${ids.placeholder}" placeholder`);
  }
  if (blocks.some((b) => b.kind === 'faq') && !faq) {
    throw new Error(`The reference post has no FAQ rendering in the "${ids.placeholder}" placeholder`);
  }
  const notSelfClosing = entries.find((e) => !e.selfClosing);
  if (notSelfClosing) {
    throw new Error('An article rendering in the reference post has nested settings (e.g. personalization); remove them');
  }

  const generated = blocks
    .map((block, index) => {
      const template = block.kind === 'faq' ? faq! : richText;
      let xml = setAttr(template.xml, 'uid', deterministicId(`${seed}:${index}:${block.kind}`));
      xml = setAttr(xml, 's:ds', bracedId(block.datasourceId));
      return xml;
    })
    .join('');

  // Remove every reference article entry and put the generated ones where the first one was
  let out = '';
  let cursor = 0;
  entries.forEach((entry, i) => {
    out += referenceXml.slice(cursor, entry.start) + (i === 0 ? generated : '');
    cursor = entry.end;
  });
  return out + referenceXml.slice(cursor);
}
