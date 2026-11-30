# Blog implementation plan

Scope: blog cards on the home page, the `/blog` listing page, and blog post pages (e.g. `/en/blog/what-to-automate-first-independent-operators`), rebuilt on Sitecore XM Cloud + Content SDK (Next.js App Router).

The work is split into three parts that can ship one after another. Content migration of the 53 existing posts is listed at the end as later work.

---

## Decisions

| Topic | Decision |
|---|---|
| Images | Sitecore Media Library (standard Image fields) |
| Post URLs | Keep the original slugs: `/blog/{slug}`, item name = slug, flat under `/blog` (no buckets, no year folders) |
| Languages | Multilingual. Every query, cache entry and index is per locale |
| Hosting | Most likely Vercel (on-demand revalidation via Vercel Data Cache, rate limiting via Vercel Firewall) |
| Where data lives | Post data in **page fields**, defined in two field-only templates: `_Teaser` (how any page is shown as a card) and `_Article` (article metadata). Article content (Rich Texts, FAQ) in **datasource items** |
| Reading time | Authored integer, rendered as "N min" |
| Category | **Multilist** (`_Article` field `Categories`) to Blog Category items. A post matches a filter if any of its categories match |
| Card link | `CTA Link` if set, otherwise the page's own URL |
| Hero image | `_Article` field `Hero Image`, shown by the **Article Hero Image** rendering. The card image falls back to it when `Teaser Image` is empty |
| Author | Single-line text for now |
| Hiding or scheduling posts | Sitecore publishing restrictions (no "hide" checkbox) |
| FAQ | **Datasource items** + a separate FAQ rendering |
| Related posts | Manual multilist, falling back to the latest posts sharing a category |
| Blog List datasource | **The blog root page itself**; its children are the posts. Count, Categories and ShowViewAll are rendering parameters |
| Section heading and intro | Separate Title and Rich Text components above the Blog List |
| UI labels | **Content SDK dictionary** (already set up through next-intl in `src/i18n/request.ts`) |
| Contents (TOC) | **One tree built from every component in the article placeholder** (several Rich Texts, FAQ, future components), **H1 to H4** |
| Sidebar search | Navigates to `/blog?q=…`, which pre-fills the client-side filter |
| Listing pagination | **Numbered**, kept in the URL (`?category=…&page=…`) |
| Listing index | Loaded right after page load (browser idle time) |
| Sorting | Publish Date, newest first |
| Search load | No visitor search ever reaches Edge. One cached index per locale; search, filter and pagination run in the browser |

---

## Part 1: Foundations and home page cards

Goal: the "Latest Industry Insights" section on the home page shows the 3 latest posts from Sitecore.

### 1.1 Sitecore items

- **Blog Category** template (Title field, shared item name used as the URL slug). Folder: `{site}/Data/Blog Categories`.
- **Two field-only templates** (no layout, never instantiated on their own), so later page types such as case studies or news can inherit the same fields:

  **`_Teaser`** (section "Teaser Content"): how a page is shown as a card. It's generic, so any page type can inherit it and appear in card lists

  | Field | Type | Notes |
  |---|---|---|
  | Card Summary | Multi-line text | Card text |
  | CTA Link | General link | Optional. Overrides where the card links; empty means the page's own URL |
  | Teaser Image | Image | Card image. Falls back to `Hero Image` on pages that inherit `_Article` |

  **`_Article`** (section "Content"): article metadata, read by the post layout, the cards and structured data

  | Field | Type | Notes |
  |---|---|---|
  | Publish Date | Date | Sorting, card date, meta line |
  | Reading Time | Integer | Minutes |
  | Author | Single-line text | Meta line, structured data |
  | Related Posts | Multilist | Source: blog root, template Blog Post |
  | Categories | Multilist | Source: Blog Categories folder |
  | Hero Image | Image | Top of the post page; fallback for the card image |

  A blog card needs both templates: summary, image and link from `_Teaser`; date, reading time, categories and the fallback image from `_Article`.

- **Blog Post** page template: inherits the site's base page template, `_Teaser` and `_Article`, and adds Keywords next to the existing SEO and metadata fields.

  Why page fields rather than datasource items:
  - one `children` query returns every post's teaser data
  - components in the shared Blog Post layout read the current page with no per-post setup
  - a post is a single item to publish, so its card can't get out of sync with the page
  - editors fill the `_Teaser` fields, which never appear on the post itself, in the Pages page-details panel

- **Article content stays in datasource items**: Rich Texts and the FAQ in the `article` placeholder (Part 3). Those are the parts that need to be reordered, reused across pages, or personalized.

- GraphQL queries target the field-only templates with inline fragments (`... on _Teaser { … } ... on _Article { … }`). Edge exposes inherited templates as GraphQL interfaces, so this also covers later page types that inherit them.
- **GraphQL names as checked in the Edge schema** (2026-11-20): the page template is `BlogPage`. Fields: `_Article` → `publishDate` (DateField, read `dateValue`), `readingTime` (IntegerField, `intValue`), `author`, `heroImage`, `categories`, `relatedPosts`. `_Teaser` → `summary` (RichTextField; the item name stays `Summary`, "Card Summary" is the display name), `cTALink` (Edge only lowercases the first letter of `CTA Link`), `teaserImage`. `_Category` → `title`.
- **Blog root**: `/Home/Blog`, so posts live at `/blog/{slug}` as on the old site and no redirects are needed. The page currently sits at `/Home/Insights/Blog` (ID `{B9575255-3FCB-48BA-8743-8CB54187ADAE}`). **Move** that item rather than creating a new one: moving keeps the ID, so Blog List datasources already pointing at it keep working. Then check the Insights navigation, which links to it today.
- **Blog List** rendering (component name `BlogList`):
  - **Datasource = the blog root page itself**; its children are the posts. There is no separate Blog List datasource template. In the rendering item:
    - Datasource Template: the blog root page's template
    - Datasource Location: the blog root, so Pages offers it directly
  - **Rendering parameters** template; the names must match exactly, because the code reads them:
    - `Count` (Integer; empty means all)
    - `Categories` (Multilist to Blog Categories, optional; arrives as pipe-separated IDs)
    - `ShowViewAll` (Checkbox): a "View all" link to the datasource page, labelled by the `BlogViewAll` dictionary item
  - **Section heading and intro** ("Latest Industry Insights" and its paragraph) are separate **Title** and **Rich Text** components above the Blog List, in the same container. They stay inline-editable and translatable, and each placement can have its own text.
  - **No datasource**: a hint in Pages, nothing on the live site. There is no fallback root.

  Variants: `Default` (Part 1), `Listing` (Part 2), `Related` (Part 3).
- **Dictionary items**: keys must not contain `.`, because next-intl reads dots as nesting. Use a `Blog` prefix instead: `BlogReadingTime` ("{minutes} min") and `BlogViewAll` ("View all"), both used since Part 1, then for the listing (Part 2) `BlogSearch`, `BlogAll`, `BlogNoResults`, `BlogCategories`, `BlogPagination`, `BlogPreviousPage`, `BlogNextPage`, `BlogPageN` ("Page {page}"), `BlogResultCount` ("{count} posts"), and for the post page (Part 3) `BlogBy`, `BlogContents`, `BlogFaq`. Every key has a default in code (`lib/dictionary.ts`), so a missing item never shows a raw key. Translate them for every language.
- Enter 3–4 test posts by hand in at least two languages.

### 1.2 Data layer ✅ implemented

`src/components/blog-list/blog-list.queries.ts` (I/O and cache) and `blog-list.utils.ts` (pure helpers), tested in `src/__tests__/components/blog-list/`.

- `getBlogIndex({ site, language, root, cached? })` returns `{ rootUrl, posts }`:
  - `root` is the rendering's datasource ID, in any format. It's normalized first, so all formats share one cache entry; Edge accepts an item ID as `item(path:)`.
  - `BLOG_ROOT_QUERY` fetches the root's URL (for "View all"). If the root has no version in that language, the index is empty.
  - `BLOG_POSTS_QUERY`: `item(path: root).children(first: 50, after: cursor)`, looping until all pages are fetched (at most 20 pages). It was checked against Edge's limits at 50 per page.
  - **Edge limit:** at most 15 levels of nesting. The posts query is exactly at the limit; even one extra field next to `children` (such as the root URL) is rejected, which is why the root URL is a separate query. Re-check against Edge before adding fields.
  - No `includeTemplateIDs`: children that don't inherit `_Article` come back without its fields and are dropped, so any page type that inherits the two templates works.
  - Select `id`, `url { path }`, `name`, the page title, the `_Teaser` fields (Card Summary, CTA Link, Teaser Image), and the `_Article` fields Publish Date, Reading Time, Categories (with each category's `name` and Title) and Hero Image (for the image fallback).
  - Map the result to a plain `BlogPostTeaser` object: `{ id, href, slug, title, summary, image, date, readingMinutes, categories: {slug, title}[] }`, sorted by date descending. `href` is the CTA Link's href when set, otherwise `url.path`; `image` is Teaser Image, otherwise Hero Image. If the CTA link points outside the site, render it with `target`/`rel` from the link field.
  - Card Summary is a rich-text field; the card shows it as plain text (tags stripped), because links inside it would nest inside the card's own link.
  - Wrapped in `unstable_cache` with tag `blog-index:{site}:{language}` and `revalidate: 3600`. `cached: false` in Pages and preview, where editors expect unpublished changes.
  - Errors are thrown inside the cached function (so an empty result is never cached), then logged and turned into an empty list outside it.
- Pure helpers, no I/O: `toBlogPostTeaser`, `sortByDateDesc`, `latest(posts, n)`, `filterPosts(posts, { categoryIds?, query? })`, `paginate(posts, page, pageSize)` (clamps `page`), `formatPostDate` (UTC, so server and browser render the same text), `formatReadingTime`.
- `sitecore.cli.config.ts` excludes `*.utils.ts` and `*.queries.ts` from the component map, the same way `*.props.ts` is excluded.

### 1.3 Components ✅ implemented

```
src/components/blog-list/
  blog-list.props.ts
  blog-list.queries.ts
  blog-list.utils.ts
  BlogCard.tsx      no hooks, no server-only imports; takes a BlogPostTeaser and pre-resolved labels
  BlogList.tsx      rendering with the Default variant (async server component)
src/components/icons/ClockIcon.tsx
src/lib/dictionary.ts                 getDictionaryLabels(site, defaults)
src/assets/components/blog-list.css   (+ import in components/index.css)
```

- **BlogCard**:
  - The whole card is one link (`next/link` for internal URLs; `<a>` with `target`/`rel` for external CTA links) wrapping an `<article>`.
  - Content: lazy-loaded image (zooms on hover), `h3` title, summary, `<time>` date, reading time with the clock icon.
  - The image has `alt=""`, because the title already names the link.
  - Usable from the Part 2 client component as is.
- **BlogList Default**:
  - `latest(filterPosts(index.posts, Categories), Count)` cards in a `ul`, then the optional "View all" link to `index.rootUrl`.
  - Wrapper pattern from ContentList (`component` wrapper, `RenderingIdentifier`, `styles`, empty-state hints). On the live site, no posts or no datasource means no section.
  - In Pages: a hint for each state (no datasource selected; cards come from the posts; no posts found).
- **Grid**: 1 / 2 / 3 columns by container width (`@3xl` / `@6xl` container queries, as in content-list.css), so it also works inside column splitters.
- **Colors**: dark text by default; the `text-text-white` rendering style switches to light text for dark sections such as the home page one.

### 1.4 Revalidation on publish

- `src/app/api/revalidate/route.ts`:
  - POST only, takes the Experience Edge webhook payload.
  - Checks a secret (`REVALIDATE_SECRET`) with a constant-time comparison.
  - Calls `revalidateTag('blog-index:…')` for the affected site and locales, and `revalidatePath` for `/` and `/blog`.
  - Does no other work.
- Register the webhook through the Edge Admin API, pointing at the Vercel deployment.
- Until the webhook exists, the 1 h revalidate window applies.

### 1.5 Tests and done criteria

- Tests ✅ implemented (`src/__tests__/components/blog-list/`, `src/__tests__/lib/dictionary.test.ts`):
  - `blog-list.utils.test.ts`: GraphQL-to-teaser mapping (fallbacks, empty Sitecore date, non-`_Article` children), sorting, filtering, pagination, formatting.
  - `blog-list.queries.test.ts`: root and cursor-paged posts queries (`client.getData` mocked), cache key/tag, uncached mode, empty root, error fallback.
  - `BlogCard.test.tsx`: single link, decorative lazy image, locale date with ISO `dateTime`, optional parts left out, internal vs external links, `target`/`rel`.
  - `BlogList.test.tsx`: datasource → index call, Count, Categories, ShowViewAll (read with `readCheckbox`, like other components), dictionary labels, empty live state, Pages hints.
  - `dictionary.test.ts`: site namespace, raw `{placeholders}`, defaults for missing/empty keys, no site, load errors.
- Done when (manual checks once the Sitecore items from 1.1 and the webhook from 1.4 exist):
  - The home page shows the 3 latest posts in each language.
  - A newly published post appears after the webhook fires.
  - In Pages, editors can select the blog page as the datasource and set Count, Categories and ShowViewAll.

---

## Part 2: Blog listing page (`/blog`) ✅ implemented

Goal: every post, with a search box, category tabs and numbered pagination. No per-search load on Edge or on the server.

### 2.1 Index endpoint ✅

`src/app/api/blog-index/route.ts`: `GET ?site=&locale=&root=&sig=` returns `{ posts }` from `getBlogIndex`, the same tagged data cache the server-rendered cards use.

- **Signed requests only.** Each random `root` value would cost an Edge request and a cache entry. To prevent that, the server signs the exact `site`, `locale` and normalized `root` it renders (HMAC-SHA256, `getBlogIndexUrl` in `blog-list.queries.ts`). The endpoint checks the signature in constant time (`isSignedBlogIndexRequest`). There's no allow-list to maintain, and any number of blog roots work.
  - Key: `BLOG_INDEX_SECRET`, falling back to `SITECORE_EDITING_SECRET`. Set `BLOG_INDEX_SECRET` on Vercel to keep the two independent. Rotating it breaks index loading on already-rendered pages until they revalidate.
  - Without any key, the Listing variant passes the posts inline and never calls the endpoint.
- **Other checks:** the site must be in `.sitecore/sites.json`, the locale in `routing.locales`, and the root must be 32 hex characters. Anything invalid gets a `404` with `no-store`, before any Edge call.
- **Caching:** `Cache-Control: public, max-age=0, s-maxage=600, stale-while-revalidate=86400`.
  - The route reads search params, so it's dynamic: the `revalidate` export doesn't apply here, only the CDN header does.
  - The short `s-maxage` limits how long the CDN copy stays stale after a publish webhook clears the data cache behind it.
- **Edge failures:** `getBlogIndex` returns `failed: true`, and the endpoint answers `503` with `no-store`. An outage never leaves an empty list in the CDN.

### 2.2 BlogList `Listing` variant ✅

**Server** (`Listing` in `BlogList.tsx`):
- **Datasource:** the blog root page, as for Default.
- **Rendering parameters:**
  - `Count`: cards per page (default **9**).
  - `Categories`: which tabs to show, in that order. When empty, every category used by a post, A–Z. A category without posts never gets a tab.
  - `ShowViewAll` is ignored.
- **HTML:** page 1 of "All", the tabs and the pagination.
- **Index source:** on the live site, the signed endpoint URL. In Pages and preview, every post is passed inline (uncached data, no endpoint).
- **Sidebar placeholder** `blog-list-sidebar-{*}` below the tabs, for the "Follow us" links and the contact CTA (as on the old site). Sitecore needs two things:
  - the Blog List rendering parameters template inherits the dynamic placeholder base template (`DynamicPlaceholderId`);
  - a Placeholder Settings item for `blog-list-sidebar-{*}` lists the allowed renderings.
- **Empty states:** on the live site, no datasource renders nothing; no posts shows the empty state.
- The catch-all `page.tsx` still doesn't read `searchParams`.

**Client** (`BlogListing.tsx`, `'use client'`):
- **URL reading:** `useSyncExternalStore` with an empty server snapshot, **not** `useSearchParams`. The static page keeps its server HTML (no Suspense bailout), and hydration matches.
- **URL writing:** category and page are written with native `history.pushState` / `replaceState`, which Next.js keeps in sync without a server round trip. `popstate` handles back and forward.
- **Index loading:** fetched once, during browser idle time (`requestIdleCallback`, with a `setTimeout` fallback).
  - It loads right away instead when the arrival URL asks for another view, or when the visitor interacts first (search focus, typing, a tab or page click).
  - A failed request is retried on the next interaction. Until then the server page stays, with All highlighted.
- **Arrival URL:** `?category`, `?page` and `?q` are read on arrival.
  - `q` pre-fills the search, for the sidebar search on post pages (Part 3).
  - Once the visitor types, `q` is dropped from the URL. Typed text is never written back.
- **Search:** case-insensitive `includes` over title, summary and category titles, debounced 150 ms. New text starts at page 1.
- **Bad values:** unknown categories fall back to All. A page past the end is clamped, and the URL is fixed with `replaceState`.
- **Links:** tabs and pagination are real links (`?category=…&page=…`), so they can be opened in a new tab or shared. A plain left click stays on the page.
- **Focus:** after a tab or page change, focus moves to the results, which are scrolled into view if they're above the viewport.
- **Pagination:** at most 7 entries (`1 … 4 5 6 … 12`), plus previous and next arrows.

**Accessibility:**
- **Search:** `<form role="search">` with a labelled `type="search"` input.
- **Tabs:** a `<nav aria-label>` of links, with `aria-current="true"` on the active one. Links rather than an `aria-pressed` button group, so they work as URLs.
- **Pagination:**
  - a `<nav aria-label>`, with `aria-current="page"` on the current page;
  - "Page N" labels;
  - inactive arrows hidden from assistive tech.
- **Status:**
  - the result count (`BlogResultCount`) sits in an `aria-live="polite"` region once a filter or search is active;
  - the results get `aria-busy` while the requested view waits for the index.

**Dictionary keys,** all with defaults in code:
- `BlogSearch`, `BlogAll`, `BlogNoResults`
- `BlogCategories`, `BlogPagination`
- `BlogPreviousPage`, `BlogNextPage`, `BlogPageN` ("Page {page}")
- `BlogResultCount` ("{count} posts")
- `BlogReadingTime`

**Styles** in `blog-list.css` (`blog-list-component--listing`):
- The sidebar is first in the DOM, so search comes before the results on phones. From `@4xl` of the component width, it moves to the right.
- The card grid follows the width of the results column.
- The accent color is `#ff2b1e`, as on the old site.

**Tests:**
- `blog-list.utils.test.ts`: listing state, categories, page numbers
- `blog-list.queries.test.ts`: signing
- `app/api/blog-index.test.ts`: the endpoint
- `BlogList.test.tsx`: the server variant
- `BlogListing.test.tsx`: URL handling, idle loading, tabs, pagination, search, back and forward, clamping, failure and retry

### 2.3 SEO

- **Canonical URL:** `/blog` without query strings. The catch-all `generateMetadata` already builds it from the path only.
- **Indexing:** the sitemap lists every post, so filtered and paginated listing views don't need to be indexed.
- **Check on Vercel:** `/blog?q=…` and `/blog?page=2` should be served from the same static cache entry, without a server render on every request.

### 2.4 Done criteria

- Every post is listed; search, category tabs and pagination work in every language.
- A filtered or paginated URL can be shared and shows the same view when opened.
- In the network tab, no requests go out while typing in the search box after the index has loaded.
- Sitecore:
  - the `Listing` variant item;
  - rendering parameters `Count`, `Categories` and `DynamicPlaceholderId`;
  - placeholder settings for `blog-list-sidebar-{*}`;
  - the dictionary items above.
- Vercel: `BLOG_INDEX_SECRET` is set.

---

## Part 3: Blog post page ✅ implemented

Goal: post pages built from one Page Design, with a Contents tree that combines every article component.

### 3.1 Page Design ✅

- SXA Page Design **Blog Post** (set on Blog Post standard values), made of Partial Designs. Layout as on the old site: article column with a sidebar on the right.

  ```
  Header partial
  Blog Post partial
    Container (px-section)
      Column Splitter            main: col-12 col-lg-9 · sidebar: col-12 col-lg-3
        main:
          Article Hero Image     page field Hero Image (_Article)
          Article Meta           H1 (page Title) + "By: {Author} | {Publish Date} | {N} min"
          Article Body           <article> with placeholder article-{*}
                                   ← Rich Text ×N, FAQ, future components (authored per post)
        sidebar:
          Blog Search · Article Contents (sticky from lg) · follow links / contact CTA
      Title ("Related posts") + Blog List (Related variant)
  Footer partial
  ```

- **No datasource** for Article Hero Image, Article Meta, Article Body and Article Contents. They read the current page, so they need no per-post setup, and the page fields stay editable inline.
- **Article Hero Image** (renamed from "Hero Image" to keep it apart from other hero components). It shows the `_Article` field `Hero Image`; the field name is unchanged.
  - Loaded eagerly with `fetchpriority="high"`, because it's the LCP image.
  - `alt=""` when the image has no alt text, since the H1 below names the post.
  - 240px tall, 320px from `md`, `object-cover`, rounded, as on the old site.
- **Article Meta**:
  - The post Title as the page's only H1.
  - Then "By: {Author} | {Publish Date} | {N} min", small uppercase. Empty parts are left out on the live site.
  - Dictionary keys `BlogBy` ("By: {author}") and `BlogReadingTime`.
  - The date is formatted like the cards (UTC, long style).
- **Article Body**: the `<article>` element with placeholder `article-{DynamicPlaceholderId}`; layout data names it `article-{*}`. It does two things:
  - Defines the article for the outline: every component inside it (at any depth) is part of the Contents.
  - Emits the post's **BlogPosting** structured data (3.4).
- **Blog Search** (separate rendering, `src/components/blog-list/BlogSearch.tsx`):
  - A plain GET form to the blog page with `name="q"`, styled like the listing's search box. The listing reads `q` on arrival. Works without JavaScript.
  - Datasource: the blog root page, as for Blog List; its URL comes from the same cached index. Without a datasource, it searches the parent of the current page, which is the blog page for a post.
- **Rich Text editor profile** for article Rich Texts: H1–H4, lists, links, bold and italic, tables if needed.
- **Styles** (`article.css`): article typography applies to Rich Texts inside Article Body only.
  - h2: 18 → 20 → 32px, as on the old site.
  - h3: 18 → 20 → 24px. The old site made h3 larger than h2 on desktop (40px); here h3 stays below h2.
  - Body text: 16 → 18px.
  - Headings with an id get `scroll-margin-top: 6rem`, so Contents links land below the fixed header.

### 3.2 FAQ ✅

- **Shared with the future Accordion.** The FAQ uses the generic accordion templates, not FAQ-specific ones. When the Accordion component is built, it reads the same datasources: the FAQ becomes its FAQ variant, or the Accordion rendering takes the FAQ's place, with no datasource or content changes.
- **Datasource template** `Accordion`, with these fields:
  - `Heading` (single-line text)
  - `Show In Contents` (checkbox, Shared)
- **Child template** `Accordion Item`, with these fields:
  - `Title` (single-line text): the question
  - `Description` (rich text): the answer
- **FAQ rendering**, Component Name **`Faq`**:
  - Datasource Template: Accordion. Insert options on Accordion: Accordion Item.
  - Optional rendering parameter `ContentsLevel` (1–4, default 2): the level of its Contents entry.
  - **ComponentQuery**, with the field names and aliases exactly as the code reads them. Reuse it for the Accordion rendering so both components get the same shape:

    ```graphql
    query AccordionQuery($datasource: String!, $language: String!) {
      datasource: item(path: $datasource, language: $language) {
        heading: field(name: "Heading") { jsonValue }
        showInContents: field(name: "Show In Contents") { jsonValue }
        items: children(first: 50) {
          results {
            id
            title: field(name: "Title") { jsonValue }
            description: field(name: "Description") { jsonValue }
          }
        }
      }
    }
    ```

  - If the template names differ, only the Sitecore setup changes; the code reads fields by these names, not by template.

- **Behaviour**:
  - An accordion of `h3 > button` with `aria-expanded` / `aria-controls`.
  - The first answer starts open; several can be open at once.
  - Closed answers stay in the HTML (`hidden`).
  - Styled as on the old site: red lines, and a +/− box filled red when open.
- **Heading**: if empty, the `BlogFaq` dictionary item ("Frequently asked questions").
- **Contents**: with Show In Contents checked and placed in Article Body, the heading becomes a Contents entry and the section gets its id.
- **Structured data**: FAQPage, built from the same items. Answers keep their HTML, which Google accepts.
- **On the live site**, only complete items (Title and Description) show. In Pages, every item shows open with editable fields, plus hints.

### 3.3 Contents tree from several components ✅

Every component in the Article Body placeholder can **add entries to the outline**. One pure function walks the route in document order and builds one numbered tree. Article Contents and the article components each call it and read the same result, so ids always match.

```
src/lib/article-outline/
  types.ts          OutlineEntry { id, text, level, renderingUid }, OutlineNode, ArticleOutline
  slug.ts           Unicode slug (\p{L}\p{M}\p{N}, dashes); id registry: page-wide dedupe (-2, -3…)
  html-headings.ts  parse5 with source locations: h1–h4 text (decoded) and where to insert an id
  contributors.ts   componentName → (rendering) => entries (+ HTML with ids for RichText)
  outline.ts        getArticleOutline(route) → { tree, entries, byRendering, bodyHtml }
```

- **Walk**: `route.placeholders`, recursively, in order. Only components inside a placeholder whose key is `article` or starts with `article-` are collected. Components in the header, the sidebar or elsewhere never are.
- **Contributors**:
  - **RichText**: one entry per non-empty h1–h4 in its Text field, at the heading's level. Ids typed in the editor are kept.
  - **Faq**: one entry (its Heading) when Show In Contents is checked.
  - **New components**: add a function to `contributors.ts` that returns `{ text, level }` entries. Components without a contributor are skipped.
- **Ids**:
  - Ids already in the HTML are reserved first.
  - Then each heading text is slugified in document order, with `-2`, `-3`… on collisions. Non-Latin text keeps its letters.
- **Inserting ids**: done at parse5's recorded offsets, so the editor's HTML is otherwise unchanged (it is never re-serialized). parse5 is now a direct dependency.
- **Tree**: built with a stack. Skipped levels (H1 then H3) and an article that starts below H1 nest under the nearest higher level.
- **Memo**: cached per route object (`WeakMap`). Because the function is deterministic, a missed memo only recomputes the same ids.

**Consumers**

- **RichText**: if the outline has its uid and the page isn't in edit mode, it renders the HTML with ids added. Rich Texts outside Article Body are unchanged.
- **FAQ**: the id goes on its section.
- **Article Contents** (Component Name `ArticleContents`):
  - Renders nested lists in a `<nav aria-label>` (`BlogContents`, "Contents"). Links are 13px, gray, with a darker current entry, as on the old site.
  - Rendering parameter `MaxDepth` (default 3) hides deeper levels.
  - The client part (`ArticleContentsNav`) highlights the section being read with `aria-current="location"`, tracked on scroll.
  - **Below `lg`**: one collapsible block behind a "Contents" toggle. To show it above the article on phones, put the sidebar column first there with column styles, e.g. `order-first order-lg-last`.
  - **From `lg`**: always open and sticky below the header.
  - Unlike the plan, top-level groups don't collapse: the old site lists every entry, and the depth limit keeps long lists short.
  - On the live site, no headings means no Contents.
- **Edit mode**: the Contents still renders from the field values, but no ids are added, so Pages editing is unaffected. The tree updates after the page reloads.

**Notes**

- H1 in the body adds a top level to the tree. The page title is already an H1, so several H1s are a deliberate choice; keep the heading order consistent within a post.

### 3.4 Structured data and related posts ✅

- **BlogPosting JSON-LD** (from Article Body), with the same fields the old site published:
  - `mainEntityOfPage`, `url`, `headline`
  - `description`: Meta description, otherwise Card Summary as text
  - `image`: Hero Image, otherwise Teaser Image
  - `datePublished`, and `dateModified` (the item's last update, never before the publish date)
  - `author`: a Person from Author, otherwise the organization
  - `publisher`
  - `keywords`: from the meta keywords
  - `wordCount`: of every article Rich Text
  - `inLanguage`

  As on the old site, there's no `articleBody`: the text is already on the page. The builder is `buildBlogPostingJsonLd` in `src/lib/structured-data/schema.ts`; the publisher name is the shared `ORGANIZATION_NAME`.
- **FAQPage JSON-LD**: from the FAQ datasource (3.2).
- **BlogList `Related` variant**:
  - Datasource: the blog root page, as in the other variants.
  - Order: the current post's Related Posts first, in authored order, skipping posts not in the index. If there are fewer than `Count` (default 3), the latest posts sharing one of its categories fill the rest. The current post never shows.
  - The heading is a separate Title component above it.
  - Pure helper: `getRelatedPosts` in `blog-list.utils.ts`.

### 3.5 Tests ✅

- `src/__tests__/lib/article-outline.test.ts`: slugs (non-Latin), page-wide dedupe, kept editor ids, parse5 headings with inline markup and entities, ids inserted without other changes, only article placeholders, skipped levels and H1 in the body, FAQ Show In Contents / ContentsLevel, no headings, memo.
- `src/__tests__/components/article/Article.test.tsx`:
  - Article Hero Image: eager loading, alt text, empty states.
  - Article Meta: H1, meta line, empty parts, dictionary patterns.
  - Article Body: placeholder, BlogPosting fields, author fallback, nothing in Pages.
  - Article Contents: nesting, MaxDepth, toggle, current section, empty states.
- `src/__tests__/components/faq/Faq.test.tsx`: accordion, ids, FAQPage data, incomplete items, heading fallback, Pages.
- `RichText.test.tsx`: ids on the live site only, inside article placeholders only.
- `BlogList.test.tsx` (Related variant), `blog-list.utils.test.ts` (`getRelatedPosts`), `BlogSearch.test.tsx`.
- `src/__tests__/mocks/contentSdkFields.tsx`: Text, RichText, DateField, Image and AppPlaceholder stand-ins for tests that render page fields.

### 3.6 Sitecore setup and done criteria

- **Renderings** (JSON renderings; Component Name exactly as written):
  - `ArticleHeroImage`, `ArticleMeta`, `ArticleBody` and `ArticleContents`: no datasource.
    - `ArticleBody`'s parameters template inherits the dynamic placeholder base (`DynamicPlaceholderId`).
    - `ArticleContents` gets a parameter `MaxDepth` (Integer).
  - `BlogSearch`: Datasource Template and Location as for Blog List.
  - `Faq`: 3.2.
  - A `Related` variant definition under the BlogList Headless Variants item.
- **Placeholder settings** for `article-{*}`: Rich Text, FAQ, and future article components.
- **Page Design**:
  - Partial Design **Blog Post** as in 3.1, assigned to the Blog Post standard values.
  - Set the Blog Search datasource and the Related Blog List datasource (the blog page) once in the partial design.
- **Dictionary items**: `BlogBy` ("By: {author}"), `BlogContents` ("Contents"), `BlogFaq` ("Frequently asked questions"), in every language.
- **Done when**:
  - A post with 2+ Rich Texts and an FAQ shows one Contents tree with correct nesting, and every link scrolls to its section.
  - Ids don't change between reloads and are unique across components.
  - Everything is editable in Pages.
  - The structured data passes the Rich Results Test.

---

## Later: content migration (53 posts)

Detailed plan: [blog-migration-plan.md](blog-migration-plan.md). Summary:

- Script through the Authoring/Management GraphQL API, safe to run more than once (upsert by slug).
- Steps:
  - Create category items.
  - Upload images to the Media Library (one folder per post).
  - Create Blog Post items with the original slug as item name.
  - Convert the old markdown/HTML body into one or more article Rich Texts.
  - Create the Accordion datasource with its Accordion Items (Title = question, Description = answer).
  - Set the SEO fields.
- Check that every old URL still resolves, and add redirects where locale prefixes differ.
