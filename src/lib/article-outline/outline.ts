import type { ComponentRendering, RouteData } from '@sitecore-content-sdk/nextjs';
import { contributors } from './contributors';
import { createIdRegistry } from './slug';
import type { ArticleOutline, Contribution, OutlineEntry, OutlineNode, RenderingOutline } from './types';

/**
 * Placeholders whose components form the article: `article` and dynamic keys such as `article-{*}`
 * (Article Body's placeholder; layout data keeps the literal `{*}`), plus everything nested inside them.
 */
export const isArticlePlaceholder = (key: string): boolean => key === 'article' || key.startsWith('article-');

type Placeholders = Record<string, unknown[]> | undefined;

/** Contributing renderings inside article placeholders, in document order */
const collect = (placeholders: Placeholders, inArticle: boolean, found: Array<[ComponentRendering, Contribution]>) => {
  for (const [key, renderings] of Object.entries(placeholders ?? {})) {
    const inside = inArticle || isArticlePlaceholder(key);
    for (const item of renderings ?? []) {
      const rendering = item as ComponentRendering;
      // Html element renderings (no componentName) can't contribute or hold placeholders
      if (!rendering?.componentName) continue;
      const contributor = contributors[rendering.componentName];
      if (inside && contributor && rendering.uid) found.push([rendering, contributor(rendering)]);
      collect(rendering.placeholders as Placeholders, inside, found);
    }
  }
};

/** Flat entries → tree. Each entry nests under the nearest earlier entry with a lower level */
export const toTree = (flat: OutlineEntry[]): OutlineNode[] => {
  const root = { level: 0, children: [] as OutlineNode[] } as OutlineNode;
  const stack: OutlineNode[] = [root];
  for (const entry of flat) {
    const node: OutlineNode = { ...entry, children: [] };
    while (stack[stack.length - 1].level >= entry.level) stack.pop();
    stack[stack.length - 1].children.push(node);
    stack.push(node);
  }
  return root.children;
};

const build = (route: RouteData): ArticleOutline => {
  const found: Array<[ComponentRendering, Contribution]> = [];
  collect(route.placeholders as Placeholders, false, found);

  // Ids already in the HTML first, so generated ones never collide with them
  const registry = createIdRegistry();
  found.forEach(([, contribution]) =>
    contribution.entries.forEach((entry) => entry.fixedId && registry.reserve(entry.fixedId)),
  );

  const entries: OutlineEntry[] = [];
  const byRendering = new Map<string, RenderingOutline>();
  const bodyHtml: string[] = [];

  for (const [rendering, contribution] of found) {
    const uid = rendering.uid as string;
    const own = contribution.entries.map((entry) => ({
      id: entry.fixedId ?? registry.claim(entry.text),
      text: entry.text,
      level: Math.min(Math.max(Math.round(entry.level), 1), 4),
      renderingUid: uid,
    }));
    entries.push(...own);
    byRendering.set(uid, { entries: own, html: contribution.render?.(own.map((entry) => entry.id)) });
    if (contribution.bodyHtml) bodyHtml.push(contribution.bodyHtml);
  }

  return { tree: toTree(entries), entries, byRendering, bodyHtml };
};

// Several components of one request (Contents, every article Rich Text, FAQ, Article Body) read the
// same outline. The result only depends on the route, so a missed memo just recomputes the same ids.
const memo = new WeakMap<RouteData, ArticleOutline>();

/** The article outline of a page: one numbered tree from every component in its article placeholders */
export const getArticleOutline = (route: RouteData | null | undefined): ArticleOutline => {
  if (!route) return { tree: [], entries: [], byRendering: new Map(), bodyHtml: [] };
  let outline = memo.get(route);
  if (!outline) {
    outline = build(route);
    memo.set(route, outline);
  }
  return outline;
};
