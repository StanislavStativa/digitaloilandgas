/** Field value formats. Pure. */
import { escapeAttr } from '../lib/html';
import { bracedId, shortId } from '../lib/ids';
import type { AssetRef, LinkRef } from '../types';

/** Image field value */
export const imageValue = (mediaId: string): string => `<image mediaid="${bracedId(mediaId)}" />`;

/** Media link as Sitecore stores it in Rich Text; resolved to the media URL when rendered */
export const mediaLink = (mediaId: string): string => {
  const id = shortId(mediaId);
  if (!id) throw new Error(`Not a media item ID: ${mediaId}`);
  return `-/media/${id}.ashx`;
};

/**
 * Internal link as Sitecore stores it in Rich Text. It points at the item, so it survives renames
 * and moves and is resolved to the item's URL when rendered.
 */
export const internalLink = (itemId: string): string => {
  const id = shortId(itemId);
  if (!id) throw new Error(`Not an item ID: ${itemId}`);
  return `~/link.aspx?_id=${id}&amp;_z=z`;
};

/** Links that can become internal links: posts and site pages without a query or fragment */
export const isLinkable = (link: LinkRef): boolean =>
  (link.kind === 'blog' || link.kind === 'internal') && !link.removed && !/[?#]/.test(link.href);

/**
 * Replaces the `href` of every linkable link whose target item is known with an internal link.
 * Returns the hrefs left as plain URLs.
 */
export function replaceSiteLinks(
  html: string,
  links: LinkRef[],
  itemIdFor: (link: LinkRef) => string | undefined,
): { html: string; unresolved: string[] } {
  let out = html;
  const unresolved = new Set<string>();
  const done = new Set<string>();
  for (const link of links.filter(isLinkable)) {
    if (done.has(link.href)) continue;
    done.add(link.href);
    const id = itemIdFor(link);
    if (!id) {
      unresolved.add(link.href);
      continue;
    }
    out = out.split(` href="${escapeAttr(link.href)}"`).join(` href="${internalLink(id)}"`);
  }
  return { html: out, unresolved: [...unresolved] };
}

/** Replaces the source URLs of the post's assets in `src`/`href` attributes with media links */
export function replaceAssetUrls(html: string, assets: AssetRef[], mediaIdFor: (asset: AssetRef) => string | undefined): string {
  let out = html;
  for (const asset of assets) {
    const quoted = `="${escapeAttr(asset.sourceUrl)}"`;
    if (!out.includes(quoted)) continue;
    const id = mediaIdFor(asset);
    if (!id) throw new Error(`No media item for ${asset.sourceUrl}; run load:assets first`);
    out = out.split(quoted).join(`="${mediaLink(id)}"`);
  }
  return out;
}
