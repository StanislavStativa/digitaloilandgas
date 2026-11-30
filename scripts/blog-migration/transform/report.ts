/** Markdown report of a transform run, for review before loading. Pure. */
import type { MigratedPost } from '../types';

export interface TransformFailure {
  slug: string;
  error: string;
}

const csvField = (value: string | number | boolean | undefined) => {
  const text = value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Every link of every post, one row each, for review in a spreadsheet */
export function buildLinksCsv(posts: MigratedPost[]): string {
  const header = ['post', 'kind', 'href', 'source_href', 'text', 'new_tab', 'removed'];
  const rows = posts.flatMap((p) =>
    p.links.map((l) => [p.slug, l.kind, l.href, l.sourceHref, l.text, l.newTab ? 'yes' : '', l.removed ? 'yes' : '']),
  );
  // BOM so Excel opens it as UTF-8
  return `﻿${[header, ...rows].map((row) => row.map(csvField).join(',')).join('\r\n')}\r\n`;
}

const cell = (value: string | number) => String(value).replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function buildReport(posts: MigratedPost[], failures: TransformFailure[], skipped: string[], date = new Date()): string {
  const lines: string[] = [];
  const withWarnings = posts.filter((p) => p.warnings.length);
  const categories = new Map<string, number>();
  posts.forEach((p) => p.page.categories.forEach((c) => categories.set(c, (categories.get(c) ?? 0) + 1)));

  lines.push(`# Blog migration: transform report`, '', `Generated ${date.toISOString()}`, '');
  lines.push('## Totals', '');
  lines.push(`- Posts transformed: **${posts.length}**`);
  lines.push(`- With warnings: **${withWarnings.length}**`);
  lines.push(`- Failed: **${failures.length}**`);
  if (skipped.length) lines.push(`- Skipped by override: ${skipped.join(', ')}`);
  lines.push(`- Categories: ${[...categories].map(([c, n]) => `${c} (${n})`).join(', ')}`);
  lines.push(`- Assets: ${posts.reduce((n, p) => n + p.assets.length, 0)} (hero, inline images and files)`);
  lines.push(
    `- FAQs: ${posts.filter((p) => p.stats.faqSource === 'listing').length} from listing data, ${
      posts.filter((p) => p.stats.faqSource === 'body').length
    } found in the body`,
  );
  lines.push('');

  if (failures.length) {
    lines.push('## Failed', '');
    failures.forEach((f) => lines.push(`- \`${f.slug}\`: ${f.error}`));
    lines.push('');
  }

  lines.push('## Posts', '');
  lines.push(
    '| Post | Date | Category | Words (source → new) | Headings | Images | Links (posts / site / files / external) | FAQ | Warnings |',
  );
  lines.push('|---|---|---|---|---|---|---|---|---|');
  for (const p of posts) {
    const c = p.stats.linkCounts;
    lines.push(
      `| \`${p.slug}\` | ${p.page.publishDate.slice(0, 8)} | ${cell(p.page.categories.join(', '))} | ${p.stats.sourceWords} → ${
        p.stats.words
      } | ${p.stats.headings.length} | ${p.stats.images} | ${c.blog ?? 0} / ${c.internal ?? 0} / ${c.asset ?? 0} / ${
        c.external ?? 0
      } | ${p.stats.faqSource === 'none' ? '' : p.stats.faqSource} | ${p.warnings.length || ''} |`,
    );
  }
  lines.push('');
  lines.push(`All links, one row each: \`data/links.csv\`.`, '');

  /** href → posts linking to it */
  const group = (kind: string, key: (href: string) => string = (h) => h) => {
    const map = new Map<string, Set<string>>();
    posts.forEach((p) =>
      p.links
        .filter((l) => l.kind === kind)
        .forEach((l) => map.set(key(l.href), (map.get(key(l.href)) ?? new Set()).add(p.slug))),
    );
    return [...map].sort(([a], [b]) => a.localeCompare(b));
  };

  const blog = group('blog');
  if (blog.length) {
    lines.push('## Links between posts', '', 'Loaded as Sitecore internal links to the post items.', '');
    blog.forEach(([href, slugs]) => lines.push(`- \`${href}\` (from ${slugs.size} post${slugs.size > 1 ? 's' : ''})`));
    lines.push('');
  }

  const site = group('internal');
  if (site.length) {
    lines.push(
      '## Links to other site pages',
      '',
      'Loaded as Sitecore internal links when the page exists under the site’s Home item (links with `#` or `?` stay URLs). Check that each page exists on the new site.',
      '',
    );
    site.forEach(([href, slugs]) => lines.push(`- \`${href}\` (${slugs.size} post${slugs.size > 1 ? 's' : ''})`));
    lines.push('');
  }

  const external = group('external', (href) => new URL(href).hostname.replace(/^www\./, ''));
  if (external.length) {
    lines.push('## External links by site', '', 'Kept as external links. Full URLs in `data/links.csv`.', '');
    lines.push('| Site | Links | Posts |', '|---|---|---|');
    for (const [host, slugs] of external) {
      const count = posts.reduce(
        (n, p) => n + p.links.filter((l) => l.kind === 'external' && new URL(l.href).hostname.replace(/^www\./, '') === host).length,
        0,
      );
      lines.push(`| ${cell(host)} | ${count} | ${slugs.size} |`);
    }
    lines.push('');
  }

  if (withWarnings.length) {
    lines.push('## Warnings', '');
    for (const p of withWarnings) {
      lines.push(`### ${p.slug}`, '');
      p.warnings.forEach((w) => lines.push(`- ${w}`));
      lines.push('');
    }
  }

  return `${lines.join('\n').trimEnd()}\n`;
}
