# E2E tests (Playwright)

Black-box tests of the Digital Oil & Gas site: they open the site the way a visitor does and check
that it works. They live here, in their own package, so Playwright never becomes part of the
rendering host build that XM Cloud deploys.

**No test checks a text.** Authors change wording in Pages all the time. The tests rely on page
structure instead: selectors from the code (`support/selectors.ts`), HTTP statuses, ARIA states.

## How pages are found

Global setup (`support/global-setup.ts`) reads `/sitemap.xml`, opens every page once over HTTP
and writes `.cache/site-inventory.json`: status, which components each page uses, its links.
The specs generate their tests from that file:

- a new page in the sitemap gets tested automatically;
- component tests run on the first page that has the component, wherever authors put it
  (if no page has it any more, the test is skipped, not failed).

Sitecore writes its own host into the sitemap `<loc>`; the paths are re-based onto `BASE_URL`.

## Code checks and content checks (`@content`)

Authors publish without a pull request, so a test that depends on what they wrote must not block
one. Tests are split by tag:

- **Code checks** (no tag): page templates, components, navigation behaviour, endpoints. They run
  on every pull request (`npm run test:pr`) and should always be green.
- **Content checks** (`@content`): every page from the sitemap, every internal link, every menu
  and footer link. A new blog post with a broken image or a link to a removed page fails these.
  They run against the deployed site (every morning, `npm test`), and the audit adds SEO and
  accessibility on top.

The smoke test renders every page; on pull requests only the representative ones
(`representativePages()` in `support/inventory.ts`): the home page, each top-level page, the first
page of each deeper section (one blog post stands for all of them) and the first page with each
component. A test that depends on authored links or the page list gets the `@content` tag.

## What is covered

| Project          | Spec                                        | Checks                                                                                                                                                                                                                                                                                               |
| ---------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| desktop + mobile | `smoke/pages.spec.ts`                       | every sitemap page (on PRs only the representative ones): HTTP 200, header with navigation and logo, non-empty main content, footer with links, `<title>`, `lang`, valid JSON-LD, no Pages editing hints, no broken images, no horizontal scrolling, no JS errors / console errors / failed requests |
| desktop          | `navigation/header-navigation.spec.ts`      | all menu links work (`@content`); items with a submenu are buttons, not links; top-level items navigate and get highlighted; submenus open on hover; anchor links hit existing sections (`@content`); logo goes home; back/forward                                                                   |
| desktop          | `navigation/footer.spec.ts`                 | groups shown as columns, internal links work (`@content`) and navigate, social links have names and safe `rel`                                                                                                                                                                                       |
| mobile           | `mobile/mobile-navigation.spec.ts`          | hamburger opens/closes the menu and locks scroll; parent items expand instead of navigating; a link navigates and closes the menu; footer accordion (one group open at a time)                                                                                                                       |
| desktop          | `links/internal-links.spec.ts`              | `@content`: every same-origin link on every page answers < 400; `#anchor` links point to existing ids                                                                                                                                                                                                |
| desktop          | `components/interactive-components.spec.ts` | Accordion, FAQ, Image Slider, interactive Content List, Video source, Blog listing search and pagination, Blog Search box                                                                                                                                                                            |
| desktop          | `components/forms.spec.ts`                  | an XM Cloud form renders and flags required fields on an empty submit. **Nothing is ever sent**: every non-GET request is aborted during the test                                                                                                                                                    |
| desktop          | `technical/endpoints.spec.ts`               | robots.txt, sitemap.xml, 404 for a missing page, editing endpoints refuse requests without the secret, blog index API refuses unsigned requests, no `X-Powered-By`                                                                                                                                   |
| audit            | `audit/seo-content.spec.ts`                 | meta description, canonical, Open Graph, exactly one `h1`, `alt` on images, llms.txt, external links not gone (404/410 or a dead domain, with the page they are on; sites that block bots are only listed in the report)                                                                             |
| audit            | `audit/accessibility.spec.ts`               | axe-core WCAG 2.1 A/AA, critical and serious violations (full list attached to the report). Issues we cannot fix, such as the XM Cloud Forms submit button label, are listed in `KNOWN_ISSUES` in the spec                                                                                           |

`npm test` runs **desktop + mobile**: the checks that say "the site works"; `npm run test:pr` the
same without the `@content` tests. The **audit** is a
content quality report for authors (`npm run test:audit`); it is not meant to gate deploys.

## Running locally

```bash
cd e2e
npm install
npm run install:browsers   # Chromium, once
cp .env.example .env       # BASE_URL=http://localhost:3000 by default
```

Start the site in the repository root (`npm run dev`), then in `e2e/`:

```bash
npm test                 # desktop + mobile, every page
npm run test:pr          # what a pull request runs: code checks only, no @content
npm run test:audit       # SEO / accessibility / external links report
npm run test:ui          # interactive mode
npm run report           # open the last HTML report (screenshots, video, trace of failures)
npx playwright test tests/navigation        # one folder
npx playwright test -g "Accordion"          # by name
```

On `npm run dev` the tests tolerate dev-only behaviour (the Events SDK is not initialized in
development, see `src/Bootstrap.tsx`). Testing a production build (`npm run build` +
`npm run next:start`, or `E2E_START_SERVER=true`) is closer to the real site.

## Configuration (`e2e/.env`, or env vars in CI)

| Variable                                 | Purpose                                                                                                  |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `BASE_URL`                               | Site under test, no trailing slash                                                                       |
| `E2E_PRODUCTION`                         | `true` adds production-only checks: robots.txt must not block crawlers, sitemap must use the public host |
| `BASIC_AUTH_USER`, `BASIC_AUTH_PASSWORD` | A password-protected environment                                                                         |
| `E2E_EXTRA_HTTP_HEADERS`                 | JSON of headers for every request, e.g. a hosting protection bypass token                                |
| `E2E_PAGES`                              | Comma-separated paths instead of the sitemap                                                             |
| `E2E_EXCLUDE_PATHS`                      | Regex of paths to skip (temporarily, for pages known to be broken)                                       |
| `E2E_MAX_PAGES`                          | Test at most N pages                                                                                     |
| `E2E_IGNORE_ERRORS`                      | Regex of browser errors / URLs to ignore (known third-party noise)                                       |
| `E2E_START_SERVER`                       | `true` runs `npm run next:start` in the repository root first                                            |

No Sitecore credentials are needed: the tests only use what a visitor can reach.

## CI (`.github/workflows/e2e.yml`)

- **Pull requests**: builds this branch with the existing Edge secrets, starts it and runs
  `npm run test:pr` (no `@content` tests, so authored content cannot block a merge).
- **Every night (02:00 UTC) and on demand** (Actions → E2E → Run workflow): `npm run test:all`
  against the deployed site at the repository variable `E2E_BASE_URL` (or the `base_url` input):
  desktop and mobile with the `@content` tests, plus the audit. A red night run means content
  (or the deployed site) needs attention, not a pull request.
- The HTML report is uploaded as an artifact (`playwright-report-pr` / `playwright-report-deployed`).

Repository settings it reads: variables `E2E_BASE_URL`, `E2E_PRODUCTION`, `E2E_IGNORE_ERRORS`,
`E2E_EXCLUDE_PATHS`; secrets `E2E_BASIC_AUTH_USER`, `E2E_BASIC_AUTH_PASSWORD`,
`E2E_EXTRA_HTTP_HEADERS` (only if the environment is protected).

## Writing new tests

- Import `test`/`expect` from `support/fixtures.ts` and call `siteErrors.expectNone()` to fail on
  JS errors and broken requests.
- Find elements by class names from `src/components/*` or by ARIA state, and add them to
  `support/selectors.ts`. Never by text.
- For a new component: add its marker class to `FEATURES` in `support/inventory.ts` and use
  `pagesWith('<feature>')` to get a page that has it.
- Never submit forms or change data on the site.
