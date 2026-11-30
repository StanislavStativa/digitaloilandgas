import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { SITECORE, TARGET, paths } from '../config';
import { readManifest, type AssetManifest } from '../download/manifest';
import { selectSlugs, type LOAD_STEPS, type Options } from '../lib/args';
import { loadEnvFile, readSitecoreEnv, type SitecoreEnv } from '../lib/env';
import { exists } from '../lib/files';
import { bracedId, isGuid } from '../lib/ids';
import { log } from '../lib/log';
import { readPosts } from '../lib/posts';
import type { MigratedPost } from '../types';
import { AuthoringClient } from './client';
import { imageValue, isLinkable, replaceAssetUrls, replaceSiteLinks } from './content';
import { buildPostLayout, type LayoutBlock } from './layout';
import { loadReference, resolveId, type Reference } from './reference';
import { LoadState } from './state';
import { ItemWriter } from './writer';

type LoadStep = (typeof LOAD_STEPS)[number];

interface Context {
  env: SitecoreEnv;
  client: AuthoringClient;
  state: LoadState;
  writer: ItemWriter;
  options: Options;
  /** Files saved by the download step */
  manifest: AssetManifest;
  /** href → item ID of the page a post links to (undefined: not found) */
  linkTargets: Map<string, string | undefined>;
  /** Site links that stayed plain URLs because no item was found */
  unresolvedLinks: Set<string>;
  /** Every transformed post (categories come from all of them) */
  allPosts: MigratedPost[];
  /** The posts selected with --only / --limit */
  posts: MigratedPost[];
  reference: () => Promise<Reference>;
}

const blogRootPath = (ctx: Context) => `${ctx.env.siteRootPath}/${ctx.env.blogRoot}`;
const postPath = (ctx: Context, slug: string) => `${blogRootPath(ctx)}/${slug}`;
const categoriesPath = (ctx: Context) => `${ctx.env.siteRootPath}/${ctx.env.categoriesFolder}`;
const dataPath = (ctx: Context, slug: string) => `${postPath(ctx, slug)}/${SITECORE.names.dataFolder}`;
const mediaItemPath = (ctx: Context, slug: string, name: string) => `${ctx.env.mediaRoot}/${slug}/${name}`;

/** Runs `fn` for each post; a failing post is reported and the others continue */
async function eachPost(ctx: Context, step: string, fn: (post: MigratedPost) => Promise<void>): Promise<void> {
  for (const post of ctx.posts) {
    try {
      await fn(post);
    } catch (error) {
      ctx.writer.summary.failures.push(`${step} ${post.slug}: ${(error as Error).message}`);
      log.error(`${post.slug}: ${(error as Error).message}`);
    }
  }
}

async function loadCategories(ctx: Context): Promise<void> {
  const templateId = await resolveId(ctx.client, ctx.env.categoryTemplate, 'Blog Category template');
  const folder = categoriesPath(ctx);
  if (!(await ctx.writer.findId(folder))) throw new Error(`Categories folder not found: ${folder}`);

  const titles = new Map<string, string>();
  ctx.allPosts.forEach((p) => Object.entries(p.page.categoryTitles).forEach(([slug, title]) => titles.set(slug, title)));
  for (const [slug, title] of titles) {
    await ctx.writer.upsert({
      path: `${folder}/${slug}`,
      create: { parentPath: folder, name: slug, templateId },
      fields: { [SITECORE.category.title]: title },
    });
  }
}

async function loadAssets(ctx: Context): Promise<void> {
  let reused = 0;
  await eachPost(ctx, 'assets', async (post) => {
    for (const asset of post.assets) {
      if (ctx.state.media(asset.sourceUrl)) {
        reused++;
        continue;
      }
      const relative = mediaItemPath(ctx, post.slug, asset.mediaName);
      const fullPath = `/sitecore/media library/${relative}`;
      let item = await ctx.client.getItem(fullPath);

      if (!item) {
        const local = ctx.manifest[asset.sourceUrl];
        const localFile = local && path.join(paths.assetsDir, local.file);
        if (!local || !(await exists(localFile!))) {
          throw new Error(`${asset.sourceUrl} not downloaded; run the download step first`);
        }
        if (ctx.options.dryRun) {
          log.change(`would upload ${local.file} → ${fullPath}`);
          continue;
        }
        const data = await readFile(localFile!);
        await ctx.client.uploadMedia(
          relative,
          data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer,
          path.basename(localFile!),
          local.contentType,
        );
        item = await ctx.client.getItem(fullPath);
        if (!item) throw new Error(`uploaded, but ${fullPath} was not found`);
        log.change(`uploaded ${fullPath}`);
      }
      if (asset.alt && asset.usage !== 'file') {
        await ctx.writer.upsert({ path: fullPath, fields: { [SITECORE.media.alt]: asset.alt } });
      }
      await ctx.state.setMedia(asset.sourceUrl, { id: item.itemId, path: fullPath });
    }
  });
  if (reused) log.skip(`${reused} asset(s) already uploaded`);
}

const mediaId = (ctx: Context, sourceUrl: string): string | undefined => {
  const media = ctx.state.media(sourceUrl);
  if (media) return media.id;
  // A dry run doesn't upload; use a placeholder so later steps can still be previewed
  return ctx.options.dryRun ? '00000000000000000000000000000000' : undefined;
};

async function loadPages(ctx: Context): Promise<void> {
  const reference = await ctx.reference();
  const root = blogRootPath(ctx);
  if (!(await ctx.writer.findId(root))) throw new Error(`Blog root not found: ${root}`);

  const categoryIds = new Map<string, string>();
  const categoryId = async (slug: string) => {
    if (!categoryIds.has(slug)) {
      const id = await ctx.writer.findId(`${categoriesPath(ctx)}/${slug}`);
      if (!id) throw new Error(`Category "${slug}" not found; run load:categories first`);
      categoryIds.set(slug, id);
    }
    return categoryIds.get(slug)!;
  };

  await eachPost(ctx, 'pages', async (post) => {
    const heroId = mediaId(ctx, post.page.heroImage.sourceUrl);
    if (!heroId) throw new Error('hero image not uploaded; run load:assets first');
    const ids = await Promise.all(post.page.categories.map(categoryId));
    const p = SITECORE.page;

    await ctx.writer.upsert({
      path: postPath(ctx, post.slug),
      create: { parentPath: root, name: post.slug, templateId: reference.blogPostTemplateId },
      fields: {
        [p.title]: post.page.title,
        [p.displayName]: post.page.title,
        [p.summary]: post.page.summary,
        [p.publishDate]: post.page.publishDate,
        [p.readingTime]: String(post.page.readingTime),
        [p.author]: post.page.author,
        // In a dry run, categories created in the same run only have placeholder IDs
        [p.categories]: ids.map((id) => (isGuid(id) ? bracedId(id) : id)).join('|'),
        [p.heroImage]: imageValue(heroId),
        [p.metaTitle]: post.page.metaTitle,
        [p.metaDescription]: post.page.metaDescription,
        ...(post.page.keywords ? { [p.keywords]: post.page.keywords } : {}),
      },
    });
  });
}

/** Item paths a site link may point at: as written, then with dashes as spaces (Sitecore item names) */
const sitePathCandidates = (ctx: Context, href: string): string[] => {
  const home = `${ctx.env.siteRootPath}/${ctx.env.homeItem}`;
  const segments = href.split('/').filter(Boolean).map(decodeURIComponent);
  if (!segments.length) return [home];
  const spaced = segments.map((s) => s.replace(/-/g, ' '));
  return [...new Set([`${home}/${segments.join('/')}`, `${home}/${spaced.join('/')}`])];
};

/** Finds the items that the posts' site links point at; cached per href for the whole run */
async function resolveLinkTargets(ctx: Context, post: MigratedPost): Promise<Map<string, string | undefined>> {
  for (const link of post.links.filter(isLinkable)) {
    if (ctx.linkTargets.has(link.href)) continue;
    const candidates = link.kind === 'blog' && link.slug ? [postPath(ctx, link.slug)] : sitePathCandidates(ctx, link.href);
    let id: string | undefined;
    for (const candidate of candidates) {
      id = await ctx.writer.findId(candidate);
      if (id) break;
    }
    // In a dry run, posts planned in this run have placeholder IDs
    ctx.linkTargets.set(link.href, id && !isGuid(id) ? '00000000000000000000000000000000' : id);
  }
  return ctx.linkTargets;
}

async function loadContent(ctx: Context): Promise<void> {
  const { templates } = await ctx.reference();
  const names = SITECORE.names;

  await eachPost(ctx, 'content', async (post) => {
    const page = postPath(ctx, post.slug);
    if (!(await ctx.writer.findId(page))) throw new Error('post page not found; run load:pages first');
    const targets = await resolveLinkTargets(ctx, post);
    const reported = new Set<string>();
    /** Media links and internal links, for every Rich Text value of the post (body and FAQ answers) */
    const prepare = (source: string): string => {
      const withMedia = replaceAssetUrls(source, post.assets, (a) => mediaId(ctx, a.sourceUrl));
      const { html, unresolved } = replaceSiteLinks(withMedia, post.links, (link) => targets.get(link.href));
      unresolved
        .filter((href) => !reported.has(href))
        .forEach((href) => {
          reported.add(href);
          ctx.unresolvedLinks.add(href);
          log.warn(`${post.slug}: no item for ${href}; kept as a URL (rerun load:content once the page exists)`);
        });
      return html;
    };

    const data = dataPath(ctx, post.slug);
    await ctx.writer.upsert({ path: data, create: { parentPath: page, name: names.dataFolder, templateId: templates.dataFolder }, fields: {} });

    const expected = new Set<string>();
    let textIndex = 0;
    for (const block of post.article) {
      if (block.kind === 'richText') {
        const name = names.richText(++textIndex);
        expected.add(name.toLowerCase());
        await ctx.writer.upsert({
          path: `${data}/${name}`,
          create: { parentPath: data, name, templateId: templates.richText },
          fields: { [SITECORE.richText.text]: prepare(block.html) },
        });
        continue;
      }

      if (!templates.faqList || !templates.faqItem) throw new Error('the reference post has no FAQ to copy templates from');
      expected.add(names.faqList.toLowerCase());
      const list = `${data}/${names.faqList}`;
      await ctx.writer.upsert({
        path: list,
        create: { parentPath: data, name: names.faqList, templateId: templates.faqList },
        fields: { [SITECORE.faqList.heading]: block.heading, [SITECORE.faqList.showInContents]: '1' },
      });
      for (const [i, item] of block.items.entries()) {
        const name = names.faqItem(i + 1);
        await ctx.writer.upsert({
          path: `${list}/${name}`,
          create: { parentPath: list, name, templateId: templates.faqItem },
          fields: { [SITECORE.faqItem.title]: item.question, [SITECORE.faqItem.description]: prepare(item.answer) },
        });
      }
    }

    // Never deletes; items left from an earlier run with more blocks are only reported
    if (!ctx.options.dryRun) {
      const extra = (await ctx.client.getChildren(data)).filter((c) => !expected.has(c.name.toLowerCase()));
      extra.forEach((c) => log.warn(`${post.slug}: ${c.path} is not used by the post any more; delete it by hand if unwanted`));
    }
  });
}

async function loadLayout(ctx: Context): Promise<void> {
  const reference = await ctx.reference();
  const names = SITECORE.names;

  await eachPost(ctx, 'layout', async (post) => {
    const data = dataPath(ctx, post.slug);
    const blocks: LayoutBlock[] = [];
    let textIndex = 0;
    for (const block of post.article) {
      const path = block.kind === 'richText' ? `${data}/${names.richText(++textIndex)}` : `${data}/${names.faqList}`;
      const id = await ctx.writer.findId(path);
      if (!id) throw new Error(`${path} not found; run load:content first`);
      blocks.push({ kind: block.kind, datasourceId: isGuid(id) ? id : '00000000000000000000000000000000' });
    }
    await ctx.writer.upsert({
      path: postPath(ctx, post.slug),
      fields: { [SITECORE.layoutField]: buildPostLayout(reference.layoutXml, reference.renderings, blocks, post.slug) },
    });
  });
}

const RUNNERS: Record<LoadStep, (ctx: Context) => Promise<void>> = {
  'load:categories': loadCategories,
  'load:assets': loadAssets,
  'load:pages': loadPages,
  'load:content': loadContent,
  'load:layout': loadLayout,
};

export async function runLoad(steps: LoadStep[], options: Options): Promise<void> {
  const envFile = loadEnvFile(options.env);
  const env = readSitecoreEnv();
  log.info(`Environment "${options.env}" (${envFile}), CM ${env.cmUrl}${options.dryRun ? ', DRY RUN' : ''}`);

  const client = new AuthoringClient(env);
  const state = await LoadState.open(options.env);
  const allPosts = await readPosts();
  const selected = new Set(selectSlugs(allPosts.map((p) => p.slug), options));
  let reference: Promise<Reference> | undefined;

  const ctx: Context = {
    env,
    client,
    state,
    writer: new ItemWriter(client, state, options),
    options,
    manifest: await readManifest(),
    linkTargets: new Map(),
    unresolvedLinks: new Set(),
    allPosts,
    posts: allPosts.filter((p) => selected.has(p.slug)),
    reference: () => (reference ??= loadReference(client, env)),
  };
  if (ctx.posts.some((p) => p.language !== TARGET.language)) throw new Error('Only one language is supported');

  for (const step of steps) {
    log.step(step);
    await RUNNERS[step](ctx);
  }

  const s = ctx.writer.summary;
  log.info(
    `\n${options.dryRun ? 'Would create' : 'Created'} ${s.created.length}, ${options.dryRun ? 'would update' : 'updated'} ${
      s.updated.length
    }, unchanged ${s.unchanged}, conflicts ${s.conflicts.length}, failures ${s.failures.length}`,
  );
  s.conflicts.forEach((c) => log.warn(`conflict: ${c}`));
  if (ctx.unresolvedLinks.size) {
    log.warn(`site links kept as URLs (no item found): ${[...ctx.unresolvedLinks].sort().join(', ')}`);
  }
  if (s.failures.length) throw new Error(`Load finished with ${s.failures.length} failure(s):\n  ${s.failures.join('\n  ')}`);
}
