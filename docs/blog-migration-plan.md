# Blog content migration plan

Scope: move the 53 blog posts from the live site (`https://www.digitaloilandgas.solutions/en/blog`) into Sitecore XM Cloud, in the content model defined in [blog-implementation-plan.md](blog-implementation-plan.md): Blog Post pages with `_Teaser` and `_Article` fields, Rich Text and FAQ datasources in the `article` placeholder, Blog Category items and Media Library images.

**Status (2026-11-23):** implemented in [scripts/blog-migration/](../scripts/blog-migration/README.md) (`npm run blog-migration -- <step…>`; any step can be run on its own). Extract and transform have run against the live site: 53 posts, 4 categories, 179 files to copy, word counts identical to the source, 7 posts with warnings to review. The load and verify steps are written and unit-tested but haven't run against Sitecore yet; they need the prerequisites below and an automation client.

Prerequisites: Part 1.1 of the implementation plan (templates, Blog Category, blog root at `/Home/Insights/Blog`) and Part 3.1/3.2 (Blog Post Page Design, `article` placeholder, Accordion/Accordion Item templates, used by the FAQ) exist in the target environment. The migration can be built in parallel, but it can't run before them.

---

## Source analysis (2026-11-23)

### What the live site is

- Next.js App Router site at `https://www.digitaloilandgas.solutions`. Every page sits under `/en/`; there are no other languages (`/es/…` redirects).
- Posts: `/en/blog/{slug}`. Listing: `/en/blog` (categories as tabs, client-side pagination).
- **The downloaded source code (`Downloads/DigitalOilAndGas_Site`) is an older version** and doesn't match the live site:

  | | Downloaded source | Live site |
  |---|---|---|
  | Content source | Contentful (`pageBlogPost` content type, rich-text documents) | Not Contentful: `sys.id` equals the slug, no `ctfassets.net` URLs. Probably data files in a newer repo |
  | Post URL | `/insights/blog/{slug}` | `/en/blog/{slug}` |
  | Images | `images.ctfassets.net` | Azure Blob: `dogssitestorage.blob.core.windows.net/assets/blogs/…` |
  | FAQ, keywords, author, category, SEO title | no | yes |

  So the old Contentful space isn't a reliable source. **If the repo behind the current live site can be obtained, its blog data files would be the best source** (see Open questions). Until then, the plan below uses the live site, and that has been checked to work.

### Where each piece of data is

**1. Post metadata + FAQ: the listing page `/en/blog`.** The page's React Server Components payload (`self.__next_f.push(...)` scripts) contains an `articles` array with **all 53 posts**, including the ones the visible page doesn't render. A test parse extracted all 53. Per post:

| Source field | Present on | Example / notes |
|---|---|---|
| `slug` (= `sys.id`) | 53 | `what-to-automate-first-independent-operators` |
| `title` | 53 | H1 and og:title |
| `summary` | 53 | 1 paragraph, plain text. Shown on cards and under the post title |
| `date` | 53 | `2026-11-10` (from 2021-04-12 to 2026-11-10) |
| `articleImage` | 53 | Absolute Azure Blob URL, file names with spaces |
| `readingTime` | 53 | String, `"8 min"` |
| `seo.title`, `seo.description` | 53 | `<title>` and meta description. Differ from `title` / `summary` |
| `category` | 53 | **One string per post**. 4 values: `Business`, `Technology`, `Industry insights`, `Human Capital` |
| `author` | 2 | `"Digital Oil & Gas Solutions"`, otherwise `null` |
| `dateModified` | 2 | |
| `keywords` | 2 | String array |
| `faq` | 2 | `[{ question, answer }]`, plain-text answers (6 and 4 items) |
| `relatedBlogPosts` | 0 | Always empty |
| `details` | 0 | Always `null`. The body isn't in the listing |

**2. Post body: each post page, `div.article-content`.** The body only exists as rendered HTML (no body data in the payload). In the sample post:

- Content: `h2` ×7, `h3` ×8, `p`, `ul`/`ol`/`li`, `strong`, `a` ×11, `hr`, one inline `img` (with good alt text, wrapper `class="blog-image"`).
- Noise to remove: Tailwind classes on every element; `id`s on headings (generated for the old table of contents); every `li` wrapped in a `span` (invalid HTML).
- The FAQ (`section#faq`), the "Contents" sidebar, the hero image, the title and the summary are **outside** `article-content`, so the body needs no stripping of those.
- Links: external sources; absolute links to the site's own pages (`https://www.digitaloilandgas.solutions/en/what-we-do/well-manager`, some with `?fullNav=true`); a PDF on Azure Blob (`/assets/use-cases/pdf/…`).
- Older posts (2021–2024) were probably converted from Contentful and may be structured differently (embedded images with captions, no "Summary" block). Step 2 reports on every post, so differences will show up there.

**3. Not usable**: `sitemap.xml` lists only 36 of the 53 posts, so it isn't used to find posts. Old `/insights/blog/{slug}` URLs already 404 on the live site; the new site uses that path again.

---

## Decisions

| Topic | Decision |
|---|---|
| Tool | A one-off Node/TypeScript script in `scripts/blog-migration/`, run locally with `tsx`. Not part of the Next.js app and not deployed |
| Pipeline | Three separate stages, **extract → transform → load**, each writing JSON to disk. Each stage can be rerun on its own, and its output reviewed before anything is written to Sitecore |
| Source | Live site: listing payload for metadata and FAQ, post pages for the body. Replace with the current repo's data files if they become available (only `extract.ts` changes) |
| Target API | XM Cloud **Authoring and Management GraphQL API** (`/sitecore/api/authoring/graphql/v1`), with a client-credentials token from an automation client |
| Post URLs | Item name = original slug under `/Home/Insights/Blog` (for now; `BLOG_ROOT` and `TARGET.blogPath`). Posts move from `/en/blog/{slug}` to `/insights/blog/{slug}`, so the old URLs need redirects (step 5). Links between posts are internal links to the item, so moving the blog root later doesn't break them |
| Idempotency | Upsert by path, so rerunning finds and updates the same item instead of creating a duplicate |
| Editor changes | A rerun never overwrites a field an editor changed in Sitecore after import, unless `--force` is passed (see 3.4) |
| Assets | **Every** Azure Blob file a post uses (hero image, inline images, linked PDFs) is copied to the Media Library under `Project/{site}/Blog/{slug}/`, so nothing depends on the old storage account once the old site is shut down. Deduplicated by source URL |
| Layout | The script **copies the renderings of one hand-built reference post** and only creates the datasources. Rendering IDs and placeholder keys are never hard-coded |
| Publishing | Not done by the script. After review, publish the blog root with subitems, the categories and the media folder |
| Environments | Run against a dev/QA environment first, review, then rerun the same data against production |

### Field mapping

| Source | Sitecore | Rule |
|---|---|---|
| `slug` | Item name | Validated: lowercase `a-z0-9-`. Display Name = title |
| `title` | Title (page) | As is |
| `summary` | `_Teaser` Card Summary | As is (rich-text field; plain text is valid) |
| `date` | `_Article` Publish Date | `2026-11-10` → `20261110T000000Z` |
| `readingTime` | `_Article` Reading Time | `"8 min"` → `8`. If missing, word count ÷ 200 rounded up |
| `author` | `_Article` Author | Source value, otherwise **"Digital Oil & Gas Solutions"** (what the live site's JSON-LD already uses for every post) |
| `category` | `_Article` Categories | The single category → one Blog Category item ID. Category slugs: `business`, `technology`, `industry-insights`, `human-capital` |
| `articleImage` | `_Article` Hero Image | Media item; alt text = title. Teaser Image stays empty (cards fall back to Hero Image) |
| `seo.title`, `seo.description` | Default base page SEO fields `baseMetadataTitle`, `baseMetadataDescription` | Fall back to title and summary when the source has none |
| `keywords` | `baseMetadataKeywords` | Joined with `, ` |
| `faq` | Accordion datasource (Heading "Frequently asked questions", Show In Contents checked) + Accordion Item children (question → Title, answer → Description) | Answer wrapped in `<p>` |
| `relatedBlogPosts` | `_Article` Related Posts | Empty for all posts; the Related variant falls back to posts sharing a category |
| `div.article-content` | Rich Text datasource `Text` in the `article` placeholder | After the clean-up below |
| `dateModified` | Not migrated | Sitecore keeps its own `__Updated` |

---

## Step 1: Extract

`scripts/blog-migration/extract.ts` → `data/raw/listing.json`, `data/raw/posts/{slug}.html`

1. Fetch `/en/blog`, join the `self.__next_f.push([1, "…"])` strings, find the `{"articles":[…]}` object and parse it with a bracket matcher. Save it to `listing.json`. **Fail loudly** if fewer than 53 posts are found or a required field is missing, because this depends on the live site's internal format.2. For each slug, fetch `/en/blog/{slug}` and cache the HTML.
3. Rules: fetch each page **once** and read from the cache on reruns (`--refresh` fetches again); 1 request per second; retry with backoff; generic User-Agent.

Run it again just before cutover to pick up changes made on the live site in the meantime (step 5).

## Step 2: Transform

`scripts/blog-migration/transform.ts` → `data/posts/{slug}.json` + `data/report.md`

Combines `listing.json` with each post's `div.article-content` (parsed with `parse5`, already planned as a direct dependency in Part 3.3) into one file per post:

```ts
interface MigratedPost {
  slug: string;
  language: 'en';
  sourceUrl: string;
  page: {
    Title: string;
    PublishDate: string;        // "yyyyMMddT000000Z"
    ReadingTime: number;
    Author: string;
    Categories: string[];       // category slugs → item IDs at load time
    HeroImage: AssetRef;
    Summary: string;
    MetaTitle: string;
    MetaDescription: string;
    Keywords?: string;
  };
  article: Array<
    | { kind: 'richText'; html: string }
    | { kind: 'faq'; heading: string; items: { question: string; answer: string }[] }
  >;
  assets: AssetRef[];           // hero, inline images, PDFs; deduplicated
  warnings: string[];
}
interface AssetRef { sourceUrl: string; mediaName: string; alt?: string }
```

### Body clean-up

1. **Unwrap invalid wrappers**: `span > li` becomes `li`; unwrap every `span` and `div` without meaning of its own (the `blog-image` wrapper included).
2. **Allow-list**, matching the article Rich Text editor profile: `h2–h4`, `p`, `ul/ol/li`, `a`, `strong/b`, `em/i`, `table` elements, `img`, `blockquote`, `hr`, `br`. Unknown tags are unwrapped (text kept) and listed in the report.
3. **Attributes**: drop all `class`, `style`, `data-*` and heading `id`s (the new Contents tree generates its own). Keep `href`, `target`, `rel` on `a`; `src`, `alt` on `img`.
4. **Headings**: keep the levels. Remove an `h1` that repeats the title (none in the sample).
5. **Links**:
   - `https://www.digitaloilandgas.solutions/en/blog/{slug}` (and `/en/blog/…`, `/es/blog/…`, `/insights/blog/…`) → `/insights/blog/{slug}`; the listing (`/blog`, `/en/blog`) → `/insights/blog`. Warn if the slug isn't one of the 53.
   - Other links to the old site → relative path without `/en` or `/es`, with `?fullNav=true` removed. Every one is listed in the report, so it can be checked that the page exists on the new site (e.g. `/what-we-do/well-manager`, `/what-we-do/anomaly-detection-software`).
   - Azure Blob files (PDFs) → `AssetRef`; `href` rewritten to the media URL at load time. Files linked as `/assets/…` on the old site's own host (a 404 there) are taken from the same path on Azure Blob.
   - External links: as they are; `target="_blank"` gets `rel="noopener noreferrer"`.
   - New tab: the live site opens **every** link in a new tab. Links to posts and site pages now open in the same tab; external links and files keep the new tab (`TARGET.siteLinksInNewTab` in config.ts restores the old behavior).
   - In-page anchors (`#…`) are removed with a warning; the new site generates its own heading ids.
   - **Every link is recorded** in the post's `links` (kind, migrated URL, original URL, text, new tab), and all of them in `data/links.csv` for review. First run: 293 links: 71 to other posts, 128 to site pages, 91 external, 3 files.
6. **Images**: each `img` → `AssetRef` (`mediaName` = slugified file name, e.g. `what-should-an-independent-operator-automate-first-02`); `src` rewritten at load time. Images without alt text are warnings.
6a. **Embeds**: YouTube iframes (4 older posts) become a "Watch the video on YouTube" link paragraph with a warning; other embeds are removed with a warning.
6b. **Leftover Markdown**: stray `**` in the text (3 older posts, e.g. "Talent\*\* \*\*skills") is reported for correction through an override.
7. **FAQ**: from `listing.json` when present. For the other 51 posts, look for an FAQ inside the body (a heading such as "FAQ" / "Frequently asked questions" followed by question/answer pairs); if found, move it into an `faq` block, and report anything ambiguous instead of guessing.
8. **Splitting**: one Rich Text per post plus the FAQ. Split only where something in the middle becomes its own component. The Contents tree already merges every Rich Text, so splitting by heading brings nothing.
9. **Text**: normalize whitespace and `&nbsp;`, remove empty paragraphs.

### Report (`data/report.md`)

Reviewed with the content owner **before** step 3:

- Totals: posts, categories, assets, FAQs, warnings.
- Per post: word count before/after clean-up (the difference should be about 0), headings outline, inline images, internal links and whether they resolve on the new site, embeds or unknown tags removed, FAQ found.

Corrections go into the transform rules or into `overrides/{slug}.json` (merged over the generated post), never into the generated files by hand, so reruns keep them.

## Step 2b: Download assets

`npm run blog-migration -- download` saves every image and file the posts use to `data/assets/{slug}/{media-name}.{ext}`. `data/assets/manifest.json` records each file's source URL, content type, size and SHA-256.

- Files shared by several posts are downloaded once.
- Cached on reruns; `--refresh` downloads again.
- Empty files, HTML error pages and non-images where an image is expected fail the step.
- First run (2026-11-23): 177 files, 94.8 MB (148 PNG, 27 WebP, 1 JPEG, 1 PDF), none failed. The largest PNGs are 4–5 MB.

The load step uploads only these local copies, so the old storage is read once and the uploaded files are exactly the ones that were downloaded and checked.

## Step 3: Load into Sitecore

The `load` step (`scripts/blog-migration/load/`) reads `data/posts/*.json` and writes to the Authoring API.

### 3.1 Setup

- **Automation client**: create one in the XM Cloud Deploy portal for the target environment. Its credentials go in `scripts/blog-migration/.env` (git-ignored): `SITECORE_CM_HOST`, `SITECORE_AUTH_CLIENT_ID`, `SITECORE_AUTH_CLIENT_SECRET`, `SITE_ROOT_PATH`.
- Token: `POST https://auth.sitecorecloud.io/oauth/token` with `grant_type=client_credentials` and `audience=https://api.sitecorecloud.io`; refresh it before it expires.
- `scripts/blog-migration/config.ts`: template IDs (Blog Post, Blog Category, Accordion, Accordion Item, Rich Text datasource, Page Data folder), blog root path, Blog Categories folder, media folder, and the reference post path (3.3). Look them up once in the Content Editor.

### 3.2 Order of operations

Each step looks the item up by path (`item(where: { path, language })`) and creates or updates it.

1. **Categories**: the 4 Blog Category items under `Data/Blog Categories` (item name = category slug, Title = source name). Builds a `slug → ID` map.
2. **Assets**: for each `AssetRef`, look it up by media path; if missing, upload the local copy saved by the download step (step 2b) with the `uploadMedia` mutation (pre-signed upload URL, then multipart POST); set Alt. Records `sourceUrl → media item` in the load state, so reruns skip uploaded files.
3. **Post page**: `createItem` (Blog Post template, parent blog root, name = slug) or `updateItem`, with the fields from the mapping table. Images as `<image mediaid="{ID}" />`, Categories as pipe-separated IDs.
4. **Datasources**: under the post's `Data` folder: one Rich Text item and, if present, the Accordion datasource with Accordion Item children in order. In the body and the FAQ answers:
   - image and file URLs become media links (`-/media/{id}.ashx`);
   - links to other posts and to site pages become **Sitecore internal links** (`~/link.aspx?_id={id}&_z=z`) to the target item, so they follow renames and moves and show up in the link database. Posts resolve under the blog root; site pages under `HOME_ITEM` (path as written, then with dashes as spaces). Links with `?` or `#` (e.g. `/#contact`) and pages that don't exist yet stay relative URLs and are listed at the end of the run. Running `load:content` again after those pages exist converts them.
5. **Renderings**: write the post's `__Final Renderings` (3.3).

### 3.3 Renderings: copy a reference post

Writing layout XML from scratch is fragile (rendering IDs, dynamic placeholder keys, parameters). Instead:

1. Build **one post by hand in Pages** on the final Page Design, with one Rich Text and one FAQ in the `article` placeholder using local datasources.
2. The script reads that post's `__Final Renderings` once and finds the Rich Text and FAQ entries by rendering ID.
3. For each migrated post it repeats those entries as needed (new `uid` each, same placeholder key pattern) and points each `s:ds` at the new datasource.
4. Everything the Page Design already provides (header, hero, title, meta line, sidebar, related posts) is **not** written per post, so later design changes reach migrated posts too.

### 3.4 Reruns and editor changes

- After each write, the script stores the values it wrote in `data/load-state/{env}.json` (per item).
- On a rerun, a field is updated only if its current Sitecore value still equals the last value the script wrote. If an editor changed it, the field is skipped and reported as a conflict. `--force` overwrites anyway.
- This makes the delta run before cutover (step 5) safe.

### 3.5 CLI

```
npm run blog-migration -- load --env qa [--only slug1,slug2] [--limit 5] [--dry-run] [--force]
npm run blog-migration -- load:layout --env qa      # one part only: load:categories|assets|pages|content|layout
```

- Every step and load part can run on its own; full option list in the [README](../scripts/blog-migration/README.md).
- `--dry-run` prints each create/update and writes nothing.
- Start with `--limit 3`: the newest post (FAQ, keywords, inline image), the oldest one (2021) and one mid-range. Check them in Pages, then run the rest.
- The script never deletes. Posts that disappear from the source are reported only.

---

## Step 4: Verify

- **Counts**: 53 posts, 4 categories, every asset and the FAQ items exist in Sitecore.
- **Spot check in Pages** (at least 10 posts across all years and categories, including the longest and those with FAQs): layout, headings, Contents tree, images and alt text, links, metadata, home page cards.
- **Automated check** (`npm run blog-migration -- verify --env qa`), after publishing to QA:
  - `/insights/blog/{slug}` returns 200 for all 53; `/en/blog/{slug}` redirects there **permanently**.
  - `<title>`, meta description, H1 and canonical match the transformed data.
  - No image, PDF or internal link in the body returns 404.
  - Body word count within ~2% of the source.
  - No URL in the rendered posts still points at `dogssitestorage.blob.core.windows.net` or the old domain.
- **Structured data**: a sample through the Rich Results Test (BlogPosting/Article, FAQPage for the two FAQ posts).
- **Listing**: `/insights/blog` shows 53 posts, 4 category tabs with the same counts as the live site, newest first.

## Step 5: Cutover

1. Content freeze on the live blog, or note the date and plan a delta run.
2. Delta run against production: `extract --refresh`, `transform`, `download --refresh`, `load`. Review conflicts.
3. Publish the blog root with subitems, the Blog Categories folder and the blog media folder.
4. Redirects:
   - `/en/blog/{slug}` → `/insights/blog/{slug}` and `/en/blog` → `/insights/blog`, **permanent (308/301)**. next-intl only strips the `/en` prefix, which would land on `/blog/…` and 404, so add explicit rules (SXA redirect map or `next.config.ts`): `/en/blog/:slug` and `/blog/:slug` → `/insights/blog/:slug`, `/en/blog` and `/blog` → `/insights/blog`. If the blog moves to `/blog` later, these rules are replaced by a redirect from `/insights/blog/*`.
   - Other old pages under `/en/…`: same rule, separate from this migration.
   - `/insights/blog/*` 404s on the live site today and becomes the real URL: nothing to do.
5. Keep the Azure Blob storage online for a few weeks after the switch (external sites may link to the PDFs), then retire it.
6. After the DNS switch: run the `verify` step against production, submit the new sitemap in Search Console (the old one lists only 36 posts), and watch 404s for two weeks.

---

## Files

```
scripts/blog-migration/
  README.md               how to run each step
  .env.example            copy to .env.<env> (git-ignored): CM URL, automation client, item paths, reference post
  run.ts                  CLI: npm run blog-migration -- <step…> [options]
  config.ts               source site, field and item names (same in every environment)
  extract/                fetch pages; parse the listing payload
  download/               save images and files to data/assets; manifest with type, size, hash
  transform/              sanitize, links, faq, mapping, report
  load/                   Authoring API client, state, writer, layout copy, the five load parts
  verify/                 checks against the published site
  overrides/{slug}.json   manual corrections, committed
  data/                   git-ignored: raw/, posts/, assets/, report.md, links.csv, load-state/{env}.json, verify-{env}.md
```

- Unit tests for the pure parts in `src/__tests__/scripts/blog-migration/` (payload parsing, CLI arguments, sanitize, links, FAQ detection, mapping, layout XML, field-write rules, item writer with a mocked client).
- The scripts are type-checked with the app (`npm run type-check`) but aren't part of the build or the component map.

## Estimate

| Step | Effort |
|---|---|
| 1 Extract | 0.5 day (the payload parsing was already tested) |
| 2 Transform + report + tests | 2 days |
| 3 Load (auth, media, items, layout copy, rerun state) | 3–4 days |
| 4 Verify script + review round with the content owner | 1–2 days |
| 5 Cutover | 0.5 day + monitoring |

About 7–9 developer days, plus content-owner review time.

## Open questions

- **Is the repo behind the current live site available?** Its blog data would replace scraping (body as source data rather than rendered HTML). The downloaded copy is an older Contentful version.
- Author: is "Digital Oil & Gas Solutions" fine for all 51 posts without one?
- Should the post page show the summary under the title, as the live site does? The Blog Post Page Design (Part 3.1) doesn't include it yet.
- Who reviews the transform report, and is content cleaned up during migration or after?
- Product pages linked from posts (`/what-we-do/well-manager`, `/what-we-do/anomaly-detection-software`, `/what-we-do/field-data-capture-iot`, `/what-we-do/remote-pump-control`): will they exist on the new site at launch with the same paths?
- Content freeze possible, or is a delta run needed?
