/**
 * Turns the live post body (parse5 tree) into clean Rich Text HTML: allow-listed tags and
 * attributes only, wrappers unwrapped, links rewritten and assets collected. Pure.
 */
import { SOURCE, TARGET } from '../config';
import {
  childrenOf,
  escapeAttr,
  escapeText,
  getAttr,
  htmlToText,
  isElement,
  isText,
  normalizeSpace,
  textOf,
  type Element,
  type Node,
} from '../lib/html';
import type { AssetUsage } from '../types';
import type { LinkRef } from '../types';
import { classifyHref, siteFileUrl } from './links';

export interface SanitizeContext {
  /** Post title; an h1 repeating it is removed */
  title: string;
  knownSlugs: ReadonlySet<string>;
  warnings: string[];
  unknownTags: Set<string>;
  links: LinkRef[];
  addAsset: (sourceUrl: string, usage: AssetUsage, alt?: string) => void;
}

/** Allowed tags and the attributes each may keep */
const ALLOWED: Record<string, string[]> = {
  p: [],
  h2: [],
  h3: [],
  h4: [],
  ul: [],
  ol: ['start'],
  li: [],
  a: [],
  strong: [],
  em: [],
  u: [],
  sup: [],
  sub: [],
  br: [],
  hr: [],
  blockquote: [],
  img: [],
  table: [],
  thead: [],
  tbody: [],
  tfoot: [],
  tr: [],
  th: ['colspan', 'rowspan', 'scope'],
  td: ['colspan', 'rowspan'],
  pre: [],
  code: [],
};
const RENAME: Record<string, string> = { b: 'strong', i: 'em', h5: 'h4', h6: 'h4', figcaption: 'p' };
/** Removed with their content */
const DROP = new Set([
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'canvas',
  'button',
  'input',
  'select',
  'textarea',
  'source',
]);
/** Removed with their content, and reported: they need manual handling */
const EMBEDS = new Set(['iframe', 'video', 'audio', 'object', 'embed', 'form']);
/** Unwrapped without a report entry: layout wrappers with no meaning of their own */
const WRAPPERS = new Set(['span', 'div', 'section', 'article', 'main', 'header', 'footer', 'figure', 'picture', 'font', 'aside', 'center']);
const BLOCK = new Set(['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'pre', 'hr']);
/** Containers whose direct text is only formatting whitespace */
const NO_TEXT = new Set(['ul', 'ol', 'table', 'thead', 'tbody', 'tfoot', 'tr']);
const TRIM_INNER = new Set(['p', 'h2', 'h3', 'h4', 'li', 'th', 'td', 'blockquote']);
const VOID = new Set(['br', 'hr', 'img']);
const STARTS_WITH_BLOCK = /^<(p|h[2-4]|ul|ol|li|blockquote|table|thead|tbody|tfoot|tr|th|td|pre|hr)[\s>]/;

/** `https://www.youtube.com/embed/ID?…` → `https://www.youtube.com/watch?v=ID` */
export function youTubeWatchUrl(src: string): string | undefined {
  const id = /^(?:https?:)?\/\/(?:www\.)?(?:youtube(?:-nocookie)?\.com\/embed\/|youtu\.be\/)([\w-]{6,})/i.exec(src)?.[1];
  return id ? `https://www.youtube.com/watch?v=${id}` : undefined;
}

const isBlank = (html: string) => htmlToText(html) === '' && !/<(img|br|hr)[\s>]/.test(html);

function attrs(el: Element, tag: string): string {
  return (ALLOWED[tag] ?? [])
    .map((name) => [name, getAttr(el, name)] as const)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([name, value]) => ` ${name}="${escapeAttr(value!)}"`)
    .join('');
}

function renderChildren(node: Node, ctx: SanitizeContext, parentTag: string, inPre: boolean): string {
  return childrenOf(node)
    .map((child) => renderNode(child, ctx, parentTag, inPre))
    .join('');
}

function renderLink(el: Element, ctx: SanitizeContext, inPre: boolean): string {
  const inner = renderChildren(el, ctx, 'a', inPre);
  const rawHref = getAttr(el, 'href')?.trim();
  if (!rawHref || isBlank(inner)) return inner;

  const link = classifyHref(rawHref);
  const siteLink = link.kind === 'blog' || link.kind === 'internal';
  const blank = getAttr(el, 'target') === '_blank' && (!siteLink || TARGET.siteLinksInNewTab);
  const text = htmlToText(inner) || normalizeSpace(/alt="([^"]*)"/.exec(inner)?.[1] ?? '');
  ctx.links.push({
    ...link,
    sourceHref: rawHref,
    text,
    ...(blank ? { newTab: true } : {}),
    ...(link.kind === 'anchor' ? { removed: true } : {}),
  });
  if (link.kind === 'anchor') {
    ctx.warnings.push(`in-page link "${rawHref}" removed (the new site generates its own heading ids)`);
    return inner;
  }
  if (link.kind === 'asset') ctx.addAsset(link.href, 'file');
  if (link.kind === 'blog' && link.slug && !ctx.knownSlugs.has(link.slug)) {
    ctx.warnings.push(`link to unknown post: ${rawHref}`);
  }

  const title = getAttr(el, 'title');
  return (
    `<a href="${escapeAttr(link.href)}"` +
    (blank ? ' target="_blank" rel="noopener noreferrer"' : '') +
    (title ? ` title="${escapeAttr(title)}"` : '') +
    `>${inner}</a>`
  );
}

/** Next.js serves images through /_next/image?url=…; the real file is in `url` */
function imageSource(src: string): string {
  if (!src.startsWith('/_next/image')) return src;
  return new URL(src, SOURCE.baseUrl).searchParams.get('url') ?? src;
}

function renderImage(el: Element, ctx: SanitizeContext): string {
  const src = imageSource(getAttr(el, 'src')?.trim() ?? '');
  if (!src || src.startsWith('data:')) {
    ctx.warnings.push('image without a usable src removed');
    return '';
  }
  let url = new URL(src, `${SOURCE.baseUrl}${SOURCE.localePrefix}/blog/`);
  if (SOURCE.siteHosts.includes(url.hostname.toLowerCase())) url = new URL(siteFileUrl(url.pathname));
  const host = url.hostname.toLowerCase();
  const alt = normalizeSpace(getAttr(el, 'alt') ?? '');
  if (!alt) ctx.warnings.push(`image without alt text: ${url.href}`);

  if (SOURCE.assetHosts.includes(host) || SOURCE.siteHosts.includes(host)) {
    ctx.addAsset(url.href, 'image', alt);
  } else {
    ctx.warnings.push(`image on another host kept as an external URL: ${url.href}`);
  }
  return `<img src="${escapeAttr(url.href)}" alt="${escapeAttr(alt)}">\n`;
}

function renderNode(node: Node, ctx: SanitizeContext, parentTag: string, inPre: boolean): string {
  if (isText(node)) {
    if (!inPre && (NO_TEXT.has(parentTag) || parentTag === '#root') && !node.value.trim()) return '';
    return escapeText(inPre ? node.value : node.value.replace(/\s+/g, ' '));
  }
  if (!isElement(node)) return '';

  let tag = node.tagName;
  if (DROP.has(tag)) return '';
  if (EMBEDS.has(tag)) {
    const src = getAttr(node, 'src') ?? getAttr(node, 'data') ?? getAttr(node, 'action') ?? '';
    const video = youTubeWatchUrl(src);
    if (video) {
      ctx.warnings.push(`YouTube embed replaced by a link (${video}); replace it with a video component if needed`);
      ctx.links.push({ kind: 'external', href: video, sourceHref: src, text: 'Watch the video on YouTube', newTab: true });
      return `<p><a href="${escapeAttr(video)}" target="_blank" rel="noopener noreferrer">Watch the video on YouTube</a></p>\n`;
    }
    ctx.warnings.push(`<${tag}> removed${src ? `: ${src}` : ''}; add it back by hand if needed`);
    return '';
  }
  if (tag === 'h1') {
    if (normalizeSpace(textOf(node)) === normalizeSpace(ctx.title)) return '';
    ctx.warnings.push(`h1 in the body changed to h2: "${normalizeSpace(textOf(node))}"`);
    tag = 'h2';
  }
  if (tag === 'h5' || tag === 'h6') ctx.warnings.push(`${tag} changed to h4: "${normalizeSpace(textOf(node))}"`);
  tag = RENAME[tag] ?? tag;

  if (!(tag in ALLOWED)) {
    if (!WRAPPERS.has(tag)) ctx.unknownTags.add(tag);
    return renderChildren(node, ctx, parentTag, inPre);
  }
  if (tag === 'a') return renderLink(node, ctx, inPre);
  if (tag === 'img') return renderImage(node, ctx);
  if (VOID.has(tag)) return BLOCK.has(tag) ? `<${tag}>\n` : `<${tag}>`;

  let inner = renderChildren(node, ctx, tag, inPre || tag === 'pre');
  if (TRIM_INNER.has(tag)) inner = inner.trim();
  if (isBlank(inner)) {
    if (/^h[2-4]$/.test(tag)) ctx.warnings.push(`empty <${tag}> removed`);
    // Keep the space an empty inline element may hold between two words
    return BLOCK.has(tag) ? '' : inner.replace(/<[^>]+>/g, '');
  }
  if (tag === 'li' && parentTag !== 'ul' && parentTag !== 'ol') ctx.warnings.push('list item outside a list');

  const open = `<${tag}${attrs(node, tag)}>`;
  if (NO_TEXT.has(tag)) return `${open}\n${inner}</${tag}>\n`;
  return BLOCK.has(tag) ? `${open}${inner}</${tag}>\n` : `${open}${inner}</${tag}>`;
}

/**
 * Cleans the children of `root` (the article container). Inline content left at the top level,
 * for example text directly inside an unwrapped div, is wrapped in paragraphs.
 */
export function sanitizeArticle(root: Node, ctx: SanitizeContext): string {
  const out: string[] = [];
  let inline = '';
  const flush = () => {
    const text = inline.trim();
    if (text && !isBlank(text)) out.push(`<p>${text}</p>\n`);
    inline = '';
  };

  // Wrappers at the top level are walked into, so their blocks stay top-level blocks
  const walk = (node: Node) => {
    for (const child of childrenOf(node)) {
      if (isElement(child) && !(child.tagName in ALLOWED) && !(child.tagName in RENAME) && child.tagName !== 'h1' && !DROP.has(child.tagName) && !EMBEDS.has(child.tagName)) {
        if (!WRAPPERS.has(child.tagName)) ctx.unknownTags.add(child.tagName);
        walk(child);
        continue;
      }
      const html = renderNode(child, ctx, '#root', false);
      if (!html) continue;
      if (STARTS_WITH_BLOCK.test(html) || html.startsWith('<img')) {
        flush();
        out.push(html);
      } else {
        inline += html;
      }
    }
  };

  walk(root);
  flush();
  return out.join('').trim();
}
