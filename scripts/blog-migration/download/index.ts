/**
 * Downloads every image and file the selected posts use into data/assets/{slug}/, so the load
 * step uploads local copies and the old storage is only read once. Cached: files already in the
 * manifest and on disk are skipped unless --refresh is passed.
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { SOURCE, paths } from '../config';
import { selectSlugs, type Options } from '../lib/args';
import { exists } from '../lib/files';
import { fetchWithRetry } from '../lib/http';
import { log } from '../lib/log';
import { readPosts } from '../lib/posts';
import { checkDownload, extensionFor, readManifest, writeManifest } from './manifest';

/** Downloads in parallel, but not too many at once */
const CONCURRENCY = 4;

export async function runDownload(options: Options): Promise<void> {
  log.step('download');
  const all = await readPosts();
  const selected = new Set(selectSlugs(all.map((p) => p.slug), options));
  const manifest = await readManifest();

  // One download per source URL, even when several posts use the same file
  const jobs = new Map<string, { slug: string; asset: (typeof all)[number]['assets'][number] }>();
  all
    .filter((p) => selected.has(p.slug))
    .forEach((post) => post.assets.forEach((asset) => jobs.has(asset.sourceUrl) || jobs.set(asset.sourceUrl, { slug: post.slug, asset })));

  let downloaded = 0;
  let cached = 0;
  let bytesTotal = 0;
  const failures: string[] = [];
  const queue = [...jobs.values()];

  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { slug, asset } = job;
      const known = manifest[asset.sourceUrl];
      if (!options.refresh && known && (await exists(path.join(paths.assetsDir, known.file)))) {
        cached++;
        continue;
      }
      try {
        const response = await fetchWithRetry(asset.sourceUrl, { headers: { 'User-Agent': SOURCE.userAgent } });
        if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
        const contentType = response.headers.get('content-type') ?? 'application/octet-stream';
        const data = Buffer.from(await response.arrayBuffer());
        const problem = checkDownload(asset.usage, contentType, data.length);
        if (problem) throw new Error(problem);

        const fileName = `${asset.mediaName}.${extensionFor(asset.extension, contentType)}`;
        const file = paths.assetFile(slug, fileName);
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, data);
        manifest[asset.sourceUrl] = {
          file: path.relative(paths.assetsDir, file).split(path.sep).join('/'),
          contentType,
          bytes: data.length,
          sha256: createHash('sha256').update(data).digest('hex'),
          downloadedAt: new Date().toISOString(),
        };
        downloaded++;
        bytesTotal += data.length;
        log.change(`${slug}/${fileName}`);
      } catch (error) {
        failures.push(`${slug}: ${asset.sourceUrl}: ${(error as Error).message}`);
        log.error(`${slug}: ${asset.sourceUrl}: ${(error as Error).message}`);
      }
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  await writeManifest(manifest);

  log.info(
    `${jobs.size} files: ${downloaded} downloaded (${(bytesTotal / 1024 / 1024).toFixed(1)} MB), ${cached} from cache, ${
      failures.length
    } failed → ${paths.assetsDir}`,
  );
  if (failures.length) throw new Error(`Failed to download:\n  ${failures.join('\n  ')}`);
}
