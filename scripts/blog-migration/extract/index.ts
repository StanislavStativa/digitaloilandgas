import { SOURCE, paths } from '../config';
import { selectSlugs, type Options } from '../lib/args';
import { exists, writeJson, writeText } from '../lib/files';
import { fetchWithRetry, throttle } from '../lib/http';
import { log } from '../lib/log';
import { extractArticles, validateArticle } from './rsc-payload';

const fetchPage = async (url: string): Promise<string> => {
  const response = await fetchWithRetry(url, { headers: { 'User-Agent': SOURCE.userAgent } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
  return response.text();
};

/**
 * Fetches the listing page and every post page once, caching them under data/raw.
 * The listing is always fetched (it's one request and defines the post list); post pages
 * come from the cache unless --refresh is passed.
 */
export async function runExtract(options: Options): Promise<void> {
  log.step('extract');
  const wait = throttle(SOURCE.requestDelayMs);

  await wait();
  const listingUrl = SOURCE.baseUrl + SOURCE.listingPath;
  const listingHtml = await fetchPage(listingUrl);
  await writeText(paths.listingHtml, listingHtml);

  const articles = extractArticles(listingHtml);
  if (articles.length < SOURCE.minPosts) {
    throw new Error(
      `Only ${articles.length} posts in the listing payload, expected at least ${SOURCE.minPosts}. ` +
        'Check the live site; if posts were removed on purpose, lower SOURCE.minPosts in config.ts.',
    );
  }
  const invalid = articles.map((a) => [a.slug, validateArticle(a)] as const).filter(([, p]) => p.length);
  invalid.forEach(([slug, problems]) => log.warn(`${slug}: ${problems.join(', ')}`));

  // Newest first, so --limit picks the newest posts
  articles.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  await writeJson(paths.listingJson, articles);
  log.ok(`listing: ${articles.length} posts → ${paths.listingJson}`);

  const slugs = selectSlugs(
    articles.map((a) => a.slug),
    options,
  );
  const failures: string[] = [];
  let fetched = 0;
  let cached = 0;

  for (const slug of slugs) {
    const file = paths.postHtml(slug);
    if (!options.refresh && (await exists(file))) {
      cached++;
      continue;
    }
    try {
      await wait();
      await writeText(file, await fetchPage(SOURCE.baseUrl + SOURCE.postPath(slug)));
      fetched++;
      log.change(slug);
    } catch (error) {
      failures.push(slug);
      log.error(`${slug}: ${(error as Error).message}`);
    }
  }

  log.info(`posts: ${fetched} fetched, ${cached} from cache, ${failures.length} failed`);
  if (failures.length) throw new Error(`Failed to fetch: ${failures.join(', ')}`);
}
