/** What the download step saved: one entry per source URL. */
import { paths } from '../config';
import { readJsonIfExists, writeJson } from '../lib/files';

export interface DownloadedAsset {
  /** Relative to data/assets */
  file: string;
  contentType: string;
  bytes: number;
  sha256: string;
  downloadedAt: string;
}

export type AssetManifest = Record<string, DownloadedAsset>;

export const readManifest = async (): Promise<AssetManifest> =>
  (await readJsonIfExists<AssetManifest>(paths.assetManifest)) ?? {};

export const writeManifest = (manifest: AssetManifest): Promise<void> => writeJson(paths.assetManifest, manifest);

const EXTENSIONS: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
};

/** File extension for a download: the URL's own, otherwise one matching the content type. Pure. */
export function extensionFor(urlExtension: string, contentType: string): string {
  if (urlExtension) return urlExtension;
  return EXTENSIONS[contentType.split(';')[0].trim().toLowerCase()] ?? 'bin';
}

/**
 * Problem with a downloaded file, or undefined if it looks right. Catches error pages served
 * with status 200 and images that are not images. Pure.
 */
export function checkDownload(usage: 'hero' | 'image' | 'file', contentType: string, bytes: number): string | undefined {
  const type = contentType.split(';')[0].trim().toLowerCase();
  if (!bytes) return 'empty file';
  if (type === 'text/html') return 'server returned an HTML page instead of a file';
  if (usage !== 'file' && type && !type.startsWith('image/') && type !== 'application/octet-stream') {
    return `expected an image, got ${type}`;
  }
  return undefined;
}
