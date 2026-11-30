# Blog migration

Moves the blog posts from the live site (`https://www.digitaloilandgas.solutions/en/blog`) into Sitecore XM Cloud. The design and its decisions are in [docs/blog-migration-plan.md](../../docs/blog-migration-plan.md).

```
npm run blog-migration -- <step...> [options]
npm run blog-migration -- --help
```

## Steps

Any step can run on its own: each one reads what the previous step wrote to `data/`. When several are given, they always run in pipeline order.

| Step | Reads | Writes | Needs |
|---|---|---|---|
| `extract` | live site | `data/raw/` (listing payload, post pages; cached) | network |
| `transform` | `data/raw/`, `overrides/` | `data/posts/{slug}.json`, `data/report.md`, `data/links.csv` (every link) | — |
| `download` | `data/posts/`, the old storage | `data/assets/{slug}/…`, `data/assets/manifest.json` (cached) | network |
| `load:categories` | `data/posts/` | Blog Category items | env file |
| `load:assets` | `data/posts/`, `data/assets/` | Media Library items | env file |
| `load:pages` | `data/posts/`, categories, media | Blog Post pages | env file, reference post |
| `load:content` | `data/posts/`, media | Data folder, Rich Text and FAQ datasources | env file, reference post |
| `load:layout` | datasources | `__Final Renderings` of each post | env file, reference post |
| `load` | | all five load steps | |
| `verify` | `data/posts/`, the new site | `data/verify-{env}.md` | published posts |
| `all` | | extract, transform, download, load | |

## Options

| Option | Effect |
|---|---|
| `--env <name>` | Reads `.env.<name>` (default `qa`) and keeps a separate load state per environment |
| `--only a,b` | Only these post slugs |
| `--limit <n>` | Only the first n posts, newest first |
| `--dry-run` | Load: print every create/update, write nothing (still reads from Sitecore) |
| `--force` | Load: overwrite fields edited in Sitecore since the last run |
| `--refresh` | Extract, download: fetch the post pages and files again instead of using the cache |
| `--target-url <url>` | Verify: the new site's base URL (default `TARGET_BASE_URL`) |

## Examples

```bash
# Source side: no Sitecore access needed
npm run blog-migration -- extract transform download
npm run blog-migration -- transform --only what-to-automate-first-independent-operators

# Preview, then load three posts into QA, then the rest
npm run blog-migration -- load --env qa --limit 3 --dry-run
npm run blog-migration -- load --env qa --limit 3
npm run blog-migration -- load --env qa

# Re-run one part only, e.g. after fixing the reference post's layout
npm run blog-migration -- load:layout --env qa

# Before cutover: pick up changes on the live site and load them into production
npm run blog-migration -- extract transform download --refresh
npm run blog-migration -- load --env prod

# After publishing
npm run blog-migration -- verify --env qa
```

## Setup for the load steps

1. **Templates and renderings** from Parts 1.1, 3.1 and 3.2 of [the implementation plan](../../docs/blog-implementation-plan.md) exist: Blog Post (with `_Teaser` and `_Article`), Blog Category, Accordion / Accordion Item (used by the FAQ), the Blog Post Page Design with the `article` placeholder, the blog root at `Home/Insights/Blog` (`BLOG_ROOT`, and `TARGET.blogPath` in `config.ts` for its URL) and the `Data/Blog Categories` folder.
2. **Reference post**: build one post by hand in Pages, with one Rich Text and one FAQ (with at least one item) in the `article` placeholder, both with local datasources in the post's `Data` folder. The script copies its renderings and reads the Blog Post, Data folder, Rich Text, Accordion and Accordion Item templates from it. Everything else on that post's layout is copied to every post too, so keep it to what all posts should share.
3. **Automation client** for the environment, in the XM Cloud Deploy portal.
4. Copy `.env.example` to `.env.qa` (or `.env.<env>`) and fill it in.
5. Run with `--dry-run` first. Before writing anything, the script checks the field names in `config.ts` against the reference post and its datasources and stops on a mismatch.

## Links

Transform records every link of every post (`links` in each post file, all of them in `data/links.csv`). `load:content` writes:

- links to other posts and to site pages as **Sitecore internal links** to the target item (`~/link.aspx?_id=…`), found under the blog root and `HOME_ITEM`;
- links to files as media links;
- external links as they are.

Site links whose page doesn't exist yet, or that have `?` or `#`, stay relative URLs and are listed at the end of the run. Run `load:content` again once those pages exist; the rerun replaces the URLs with internal links.

## Reruns and editor changes

`data/load-state/<env>.json` records every item and media file the script created, and the field values it last wrote. On a rerun:

- media already uploaded is skipped;
- a field is updated only if Sitecore still holds the value the script wrote last; a field edited in Sitecore since then is reported as a conflict and left alone (`--force` overwrites it);
- nothing is ever deleted. Datasources left over from an earlier run (e.g. after a post lost its FAQ) are reported.

Keep the state file: deleting it makes every non-empty field on existing items look like an editor change.

## After loading

Publishing is not done by the script. Review in Pages, then publish the blog root with subitems, the Blog Categories folder and the media folder (`MEDIA_ROOT`).

## Files

```
run.ts            CLI
config.ts         source site, field and item names (same in every environment)
extract/          fetch the live pages; parse the listing payload
download/         save images and files locally; manifest with type, size and hash
transform/        clean-up, links, FAQ, field mapping, report (pure, unit-tested)
load/             Authoring API client, state, writer, layout copy, the five load steps
verify/           checks against the published site
overrides/        manual corrections per post (committed)
data/             git-ignored: raw/, posts/, assets/, report.md, links.csv, load-state/, verify reports
```

Unit tests: `src/__tests__/scripts/blog-migration/` (`npx jest src/__tests__/scripts`).
