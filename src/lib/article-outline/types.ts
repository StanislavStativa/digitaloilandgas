/** One Contents entry: a heading of an article component, with the id its element gets */
export interface OutlineEntry {
  id: string;
  /** Plain text (markup removed, entities decoded) */
  text: string;
  /** 1–4 (H1–H4) */
  level: number;
  /** `uid` of the rendering the entry comes from */
  renderingUid: string;
}

export interface OutlineNode extends OutlineEntry {
  children: OutlineNode[];
}

/** What one rendering contributes, with its ids assigned */
export interface RenderingOutline {
  entries: OutlineEntry[];
  /** RichText: its HTML with the ids added to the headings */
  html?: string;
}

export interface ArticleOutline {
  /** Nested by level; skipped levels nest under the nearest higher one */
  tree: OutlineNode[];
  /** Flat, in document order */
  entries: OutlineEntry[];
  /** By rendering `uid`: every contributing rendering of the article placeholders, even without entries */
  byRendering: Map<string, RenderingOutline>;
  /** HTML of every article Rich Text, in document order (structured data word count) */
  bodyHtml: string[];
}

/** An entry before ids are assigned */
export interface RawEntry {
  text: string;
  level: number;
  /** The element already has this id (e.g. typed in the Rich Text editor); it's kept */
  fixedId?: string;
}

export interface Contribution {
  entries: RawEntry[];
  /** Gets one id per entry (same order) and returns the component's HTML with those ids added */
  render?: (ids: string[]) => string;
  /** Article text for structured data */
  bodyHtml?: string;
}
