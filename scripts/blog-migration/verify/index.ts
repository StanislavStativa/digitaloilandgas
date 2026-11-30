/**
 * Checks the published posts on the new site against the transformed data: status codes, the
 * /en/ redirect, title and description, that the body arrived complete, no links to the old
 * site or storage, and that every image and link on the post's own host resolves.
 */
import { parse } from 'parse5';
import { SOURCE, TARGET, paths } from '../config';
import { selectSlugs, type Options } from '../lib/args';
import { loadEnvFile, readTargetUrl } from '../lib/env';
import { listJson, readJson, writeText } from '../lib/files';
import { fetchWithRetry } from '../lib/http';
import { findAllElements, findElement, getAttr, htmlToText, normalizeSpace, textOf } from '../lib/html';
import { log } from '../lib/log';
import type { MigratedPost } from '../types';

interface PostResult {
  slug: string;
  problems: string[];
}

const OLD_HOSTS = [...SOURCE.siteHosts, ...SOURCE.assetHosts];

/** Last paragraph of the migrated body: if it is on the page, the body wasn't cut short */
const lastParagraph = (post: MigratedPost): string | undefined => {
  const html = post.article.find((b) => b.kind === 'richText');
  if (!html || html.kind !== 'richText') return undefined;
  const paragraphs = [...html.html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => htmlToText(m[1])).filter((t) => t.length > 20);
  return paragraphs.pop();
};

export async function runVerify(options: Options): Promise<void> {
  log.step('verify');
  try {
    loadEnvFile(options.env);
  } catch (error) {
    if (!options.targetUrl) throw error;
  }
  const base = readTargetUrl(options.targetUrl);
  const host = new URL(base).host;
  log.info(`Checking ${base}`);

  const files = await listJson(paths.postsDir);
  const all = (await Promise.all(files.map((f) => readJson<MigratedPost>(f)))).sort((a, b) =>
    b.page.publishDate.localeCompare(a.page.publishDate),
  );
  const selected = new Set(selectSlugs(all.map((p) => p.slug), options));
  const posts = all.filter((p) => selected.has(p.slug));

  const checkedUrls = new Map<string, number>();
  const statusOf = async (url: string): Promise<number> => {
    if (!checkedUrls.has(url)) {
      let response = await fetchWithRetry(url, { method: 'HEAD', redirect: 'follow' });
      if (response.status === 405) response = await fetchWithRetry(url, { redirect: 'follow' });
      checkedUrls.set(url, response.status);
    }
    return checkedUrls.get(url)!;
  };

  const results: PostResult[] = [];
  for (const post of posts) {
    const problems: string[] = [];
    const url = `${base}${TARGET.blogPath}/${post.slug}`;
    try {
      const response = await fetchWithRetry(url, { redirect: 'manual' });
      if (response.status !== 200) {
        problems.push(`${url} returned ${response.status}`);
      } else {
        const html = await response.text();
        const doc = parse(html);
        const title = normalizeSpace(textOf(findElement(doc, (el) => el.tagName === 'title') ?? doc));
        const meta = findElement(doc, (el) => el.tagName === 'meta' && getAttr(el, 'name') === 'description');
        const description = meta ? getAttr(meta, 'content') : undefined;
        const h1 = normalizeSpace(textOf(findElement(doc, (el) => el.tagName === 'h1') ?? doc));
        const text = normalizeSpace(htmlToText(html));

        if (!title.includes(post.page.metaTitle)) problems.push(`<title> is "${title}", expected "${post.page.metaTitle}"`);
        if (normalizeSpace(description ?? '') !== post.page.metaDescription) problems.push('meta description differs');
        if (h1 !== post.page.title) problems.push(`H1 is "${h1}", expected "${post.page.title}"`);
        const last = lastParagraph(post);
        if (last && !text.includes(last.slice(0, 80))) problems.push('the last paragraph of the body is missing: content may be cut short');
        const old = OLD_HOSTS.filter((h) => html.includes(`//${h}`));
        if (old.length) problems.push(`page still references ${old.join(', ')}`);

        // Images and links on the site's own host, plus media links
        const targets = new Set<string>();
        findAllElements(doc, (el) => el.tagName === 'img' || el.tagName === 'a').forEach((el) => {
          const value = getAttr(el, el.tagName === 'img' ? 'src' : 'href');
          if (!value || value.startsWith('#') || /^(mailto|tel|javascript):/i.test(value)) return;
          const target = new URL(value, url);
          if (target.host === host || target.pathname.includes('/-/media/') || target.pathname.includes('/-/jssmedia/')) {
            target.hash = '';
            targets.add(target.href);
          }
        });
        for (const target of targets) {
          const status = await statusOf(target);
          if (status >= 400) problems.push(`${status}: ${target}`);
        }
      }

      // The live site's URL must redirect to the new one
      const legacyPath = SOURCE.postPath(post.slug);
      const legacy = await fetchWithRetry(`${base}${legacyPath}`, { redirect: 'manual' });
      const location = legacy.headers.get('location') ?? '';
      if (![301, 308].includes(legacy.status) || !location.replace(/\/$/, '').endsWith(`${TARGET.blogPath}/${post.slug}`)) {
        problems.push(`${legacyPath} answered ${legacy.status} ${location || '(no location)'}; expected a permanent redirect to ${TARGET.blogPath}/${post.slug}`);
      }
    } catch (error) {
      problems.push((error as Error).message);
    }

    results.push({ slug: post.slug, problems });
    if (problems.length) log.error(`${post.slug}: ${problems.length} problem(s)`);
    else log.ok(post.slug);
  }

  const failed = results.filter((r) => r.problems.length);
  const report = [
    `# Blog migration: verify report (${options.env})`,
    '',
    `Checked ${base} on ${new Date().toISOString()}: ${results.length} posts, ${failed.length} with problems.`,
    '',
    ...failed.flatMap((r) => [`## ${r.slug}`, '', ...r.problems.map((p) => `- ${p}`), '']),
  ].join('\n');
  await writeText(paths.verifyReport(options.env), `${report.trimEnd()}\n`);
  log.info(`${results.length - failed.length} ok, ${failed.length} with problems → ${paths.verifyReport(options.env)}`);
  if (failed.length) throw new Error('Verification found problems');
}
