/** Classifies and rewrites the URLs found in post bodies. Pure. */
import { SOURCE, TARGET } from '../config';
import { slugify } from '../lib/ids';
import type { LinkKind } from '../types';

export type { LinkKind };

export interface LinkResult {
  kind: LinkKind;
  /** The URL to write: relative for site links, absolute for assets and external links */
  href: string;
  /** For `blog` links */
  slug?: string;
}

/** Relative links in a post are relative to the post page */
const BASE = `${SOURCE.baseUrl}${SOURCE.localePrefix}/blog/`;
const BLOG_PATH = /^(?:\/insights)?\/blog\/([^/]+)\/?$/;
const BLOG_LISTING = /^(?:\/insights)?\/blog$/;

export function stripLocale(pathname: string): string {
  for (const prefix of SOURCE.stripLocalePrefixes) {
    if (pathname === prefix || pathname === `${prefix}/`) return '/';
    if (pathname.startsWith(`${prefix}/`)) return pathname.slice(prefix.length);
  }
  return pathname;
}

const isFile = (pathname: string): boolean => {
  const extension = /\.([a-z0-9]+)$/i.exec(pathname)?.[1]?.toLowerCase();
  return extension !== undefined && SOURCE.fileExtensions.includes(extension);
};

/** Where a file on the old site's own host can actually be downloaded from */
export function siteFileUrl(pathname: string): string {
  const prefix = Object.keys(SOURCE.sitePathRewrites).find((p) => pathname.startsWith(p));
  return prefix ? SOURCE.sitePathRewrites[prefix] + pathname.slice(prefix.length) : `${SOURCE.baseUrl}${pathname}`;
}

export function classifyHref(raw: string): LinkResult {
  const href = raw.trim();
  if (href.startsWith('#')) return { kind: 'anchor', href };
  if (/^(mailto|tel):/i.test(href)) return { kind: 'other', href };

  let url: URL;
  try {
    url = new URL(href, BASE);
  } catch {
    return { kind: 'other', href };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { kind: 'other', href };

  const host = url.hostname.toLowerCase();
  if (SOURCE.assetHosts.includes(host)) return { kind: 'asset', href: url.href };
  if (!SOURCE.siteHosts.includes(host)) return { kind: 'external', href: url.href };
  // Files served by the old site itself (its public folder) go away with it
  if (isFile(url.pathname)) return { kind: 'asset', href: siteFileUrl(url.pathname) };

  let pathname = stripLocale(url.pathname);
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, '');
  SOURCE.stripQueryParams.forEach((p) => url.searchParams.delete(p));
  const suffix = `${url.searchParams.size ? `?${url.searchParams}` : ''}${url.hash}`;

  if (BLOG_LISTING.test(pathname)) return { kind: 'internal', href: `${TARGET.blogPath}${suffix}` };
  const blog = BLOG_PATH.exec(pathname);
  if (blog) {
    const slug = decodeURIComponent(blog[1]).toLowerCase();
    return { kind: 'blog', href: `${TARGET.blogPath}/${slug}${suffix}`, slug };
  }
  return { kind: 'internal', href: `${pathname}${suffix}` };
}

/** Media item name and extension for an asset URL: `.../What%20Should%20...%20-%2002.webp` → `what-should-...-02`, `webp` */
export function assetName(sourceUrl: string): { name: string; extension: string } {
  const file = decodeURIComponent(new URL(sourceUrl).pathname.split('/').pop() ?? '');
  const dot = file.lastIndexOf('.');
  const base = dot > 0 ? file.slice(0, dot) : file;
  const extension = dot > 0 ? file.slice(dot + 1).toLowerCase() : '';
  // Sitecore item names are limited to 100 characters
  return { name: (slugify(base) || 'file').slice(0, 90).replace(/-+$/, ''), extension };
}
