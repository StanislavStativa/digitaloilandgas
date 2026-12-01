import { parseFragment } from 'parse5';

/** H1–H4 go into the Contents */
const HEADING = /^h([1-4])$/;

export interface HtmlHeading {
  level: number;
  /** Text content: markup removed, entities decoded, whitespace collapsed */
  text: string;
  /** The heading's own `id` attribute, if it has one */
  id?: string;
  /** Offset in the source HTML right after the tag name (`<h2|`), where an ` id="…"` can be inserted */
  insertAt: number;
}

// Minimal view of parse5's default tree nodes (its exported types differ between versions)
interface Node {
  nodeName: string;
  value?: string;
  attrs?: Array<{ name: string; value: string }>;
  childNodes?: Node[];
  content?: Node;
  sourceCodeLocation?: { startTag?: { startOffset: number } } | null;
}

const textOf = (node: Node): string => (node.nodeName === '#text' ? (node.value ?? '') : (node.childNodes ?? []).map(textOf).join(''));

/**
 * Finds the h1–h4 headings of a Rich Text value, in document order. Headings without text are skipped.
 * The HTML is only read, never re-serialized: ids are inserted at the recorded offsets (see `addHeadingIds`),
 * so everything else in the editor's HTML stays byte for byte the same.
 */
export const findHeadings = (html: string): HtmlHeading[] => {
  const headings: HtmlHeading[] = [];

  const walk = (node: Node) => {
    const match = HEADING.exec(node.nodeName);
    const startOffset = node.sourceCodeLocation?.startTag?.startOffset;
    if (match && startOffset !== undefined) {
      const text = textOf(node).replace(/\s+/g, ' ').trim();
      if (text) {
        const id = node.attrs?.find((attr) => attr.name === 'id')?.value.trim() || undefined;
        headings.push({ level: Number(match[1]), text, id, insertAt: startOffset + 1 + node.nodeName.length });
      }
      return; // headings don't nest
    }
    node.childNodes?.forEach(walk);
  };

  walk(parseFragment(html, { sourceCodeLocationInfo: true }) as unknown as Node);
  return headings;
};

/**
 * Adds `id="…"` to the headings that don't have one yet. `ids[i]` belongs to `headings[i]`.
 * Ids come from `slugify` (letters, digits, dashes), so they need no escaping.
 */
export const addHeadingIds = (html: string, headings: HtmlHeading[], ids: string[]): string => {
  let result = html;
  // From the end, so earlier offsets stay valid
  for (let i = headings.length - 1; i >= 0; i--) {
    const heading = headings[i];
    if (heading.id || !ids[i]) continue;
    result = `${result.slice(0, heading.insertAt)} id="${ids[i]}"${result.slice(heading.insertAt)}`;
  }
  return result;
};
