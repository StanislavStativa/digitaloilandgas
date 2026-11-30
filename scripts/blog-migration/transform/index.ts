import { parse, parseFragment } from 'parse5';
import { SOURCE, paths } from '../config';
import { selectSlugs, type Options } from '../lib/args';
import { exists, readJson, readJsonIfExists, readText, writeJson, writeText } from '../lib/files';
import { findElement, hasClass, type Node } from '../lib/html';
import { log } from '../lib/log';
import type { MigratedPost, PostOverride, SourceArticle } from '../types';
import { mapPost } from './map';
import { buildLinksCsv, buildReport, type TransformFailure } from './report';

async function readBody(slug: string, override?: PostOverride): Promise<Node> {
  if (override?.bodyHtml !== undefined) return parseFragment(override.bodyHtml);

  const file = paths.postHtml(slug);
  if (!(await exists(file))) throw new Error('page not extracted yet; run the extract step');
  const container = findElement(parse(await readText(file)), (el) => hasClass(el, SOURCE.articleClass));
  if (!container) throw new Error(`no .${SOURCE.articleClass} element in the page`);
  return container;
}

export async function runTransform(options: Options): Promise<void> {
  log.step('transform');
  if (!(await exists(paths.listingJson))) throw new Error('No listing data; run the extract step first');

  const articles = await readJson<SourceArticle[]>(paths.listingJson);
  const knownSlugs = new Set(articles.map((a) => a.slug));
  const selected = new Set(
    selectSlugs(
      articles.map((a) => a.slug),
      options,
    ),
  );

  const posts: MigratedPost[] = [];
  const failures: TransformFailure[] = [];
  const skipped: string[] = [];

  for (const article of articles.filter((a) => selected.has(a.slug))) {
    try {
      const override = await readJsonIfExists<PostOverride>(paths.override(article.slug));
      if (override?.skip) {
        skipped.push(article.slug);
        log.skip(`${article.slug} (skipped by override)`);
        continue;
      }
      const source = { ...article, ...override?.article };
      const post = mapPost(source, await readBody(article.slug, override), knownSlugs);
      await writeJson(paths.postJson(post.slug), post);
      posts.push(post);
      if (post.warnings.length) log.warn(`${post.slug}: ${post.warnings.length} warning(s)`);
      else log.ok(post.slug);
    } catch (error) {
      failures.push({ slug: article.slug, error: (error as Error).message });
      log.error(`${article.slug}: ${(error as Error).message}`);
    }
  }

  await writeText(paths.transformReport, buildReport(posts, failures, skipped));
  await writeText(paths.linksCsv, buildLinksCsv(posts));
  log.info(
    `${posts.length} transformed, ${posts.filter((p) => p.warnings.length).length} with warnings, ${
      failures.length
    } failed → ${paths.transformReport}`,
  );
  if (failures.length) throw new Error(`Transform failed for: ${failures.map((f) => f.slug).join(', ')}`);
}
