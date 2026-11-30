import { createHash } from 'node:crypto';

const HEX32 = /^[0-9a-f]{32}$/i;

/** 32 hex digits, upper case, or undefined if the value isn't a GUID in any common format */
export function shortId(value: string): string | undefined {
  const hex = value.replace(/[{}-]/g, '');
  return HEX32.test(hex) ? hex.toUpperCase() : undefined;
}

export const isGuid = (value: string): boolean => shortId(value) !== undefined;

/** `{XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX}`, the format Sitecore uses in field values */
export function bracedId(value: string): string {
  const hex = shortId(value);
  if (!hex) throw new Error(`Not a GUID: ${value}`);
  return `{${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}}`;
}

export const sameId = (a: string, b: string): boolean => shortId(a) !== undefined && shortId(a) === shortId(b);

/** A stable GUID for the same input, so reruns write identical layout XML */
export const deterministicId = (seed: string): string =>
  bracedId(createHash('sha1').update(seed).digest('hex').slice(0, 32));

/** Lowercase a-z0-9 words joined by dashes */
export const slugify = (value: string): string =>
  value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
