/** @jest-environment node */
import { gqlLiteral, type AuthoringClient, type ItemInfo } from '../../../../scripts/blog-migration/load/client';
import { imageValue, internalLink, isLinkable, mediaLink, replaceAssetUrls, replaceSiteLinks } from '../../../../scripts/blog-migration/load/content';
import { buildPostLayout, findArticleEntries, isInPlaceholder } from '../../../../scripts/blog-migration/load/layout';
import type { LoadState, ItemState } from '../../../../scripts/blog-migration/load/state';
import { ItemWriter, planFieldWrites } from '../../../../scripts/blog-migration/load/writer';
import { bracedId, deterministicId, shortId, slugify } from '../../../../scripts/blog-migration/lib/ids';
import type { AssetRef, LinkRef } from '../../../../scripts/blog-migration/types';

// The CLI logger prints progress to the console; keep the test output clean
jest.mock('../../../../scripts/blog-migration/lib/log', () => ({
  log: { step: jest.fn(), info: jest.fn(), ok: jest.fn(), change: jest.fn(), skip: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const RT = '{11111111-1111-1111-1111-111111111111}';
const FAQ = '{22222222-2222-2222-2222-222222222222}';
const OTHER = '{33333333-3333-3333-3333-333333333333}';
const DS1 = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const DS2 = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

const REFERENCE =
  '<r xmlns:p="p" xmlns:s="s" p:p="1"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}">' +
  `<r uid="{AAAA0000-0000-0000-0000-000000000001}" s:ds="" s:id="${OTHER}" s:ph="headless-main" />` +
  `<r uid="{AAAA0000-0000-0000-0000-000000000002}" s:ds="local:/Data/Text 1" s:id="${RT}" s:par="Styles=x&amp;y" s:ph="/headless-main/container-1/article" />` +
  `<r uid="{AAAA0000-0000-0000-0000-000000000003}" s:ds="local:/Data/FAQ" s:id="${FAQ}" s:ph="/headless-main/container-1/article" />` +
  '</d></r>';
const IDS = { richTextRenderingId: RT, faqRenderingId: FAQ, placeholder: 'article' };

describe('ids', () => {
  it('converts GUID formats', () => {
    expect(bracedId(DS2)).toBe('{BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB}');
    expect(shortId(`{${DS1}}`)).toBe('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
    expect(shortId('nope')).toBeUndefined();
    expect(deterministicId('x')).toBe(deterministicId('x'));
    expect(deterministicId('x')).not.toBe(deterministicId('y'));
    expect(slugify('Industry insights & Human Capital')).toBe('industry-insights-and-human-capital');
  });
});

describe('field values', () => {
  it('formats image fields and media links', () => {
    expect(imageValue(DS1)).toBe('<image mediaid="{AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA}" />');
    expect(mediaLink(`{${DS1}}`)).toBe('-/media/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.ashx');
  });

  it('replaces asset URLs in attributes only', () => {
    const asset: AssetRef = { sourceUrl: 'https://s.test/a b&c.webp', mediaName: 'a', extension: 'webp', usage: 'image' };
    const html = '<p>https://s.test/a b&amp;c.webp</p><img src="https://s.test/a b&amp;c.webp" alt="">';
    expect(replaceAssetUrls(html, [asset], () => DS1)).toBe(
      '<p>https://s.test/a b&amp;c.webp</p><img src="-/media/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.ashx" alt="">',
    );
    expect(() => replaceAssetUrls(html, [asset], () => undefined)).toThrow('run load:assets first');
  });

  it('turns site links with a known target into internal links', () => {
    const links: LinkRef[] = [
      { kind: 'blog', href: '/blog/a', sourceHref: '/en/blog/a', text: 'A', slug: 'a' },
      { kind: 'internal', href: '/what-we-do', sourceHref: '/en/what-we-do', text: 'W' },
      { kind: 'internal', href: '/missing', sourceHref: '/en/missing', text: 'M' },
      { kind: 'internal', href: '/#contact', sourceHref: '/en/#contact', text: 'C' },
      { kind: 'external', href: 'https://x.test/', sourceHref: 'https://x.test', text: 'X' },
    ];
    const html =
      '<p><a href="/blog/a">A</a> <a href="/blog/a">again</a> <a href="/what-we-do">W</a> <a href="/missing">M</a> <a href="/#contact">C</a> <a href="https://x.test/">X</a></p>';
    const ids: Record<string, string> = { '/blog/a': DS1, '/what-we-do': DS2 };
    const result = replaceSiteLinks(html, links, (l) => ids[l.href]);
    expect(result.html).toBe(
      `<p><a href="~/link.aspx?_id=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA&amp;_z=z">A</a> <a href="~/link.aspx?_id=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA&amp;_z=z">again</a> ` +
        `<a href="~/link.aspx?_id=BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB&amp;_z=z">W</a> <a href="/missing">M</a> <a href="/#contact">C</a> <a href="https://x.test/">X</a></p>`,
    );
    expect(result.unresolved).toEqual(['/missing']);
    expect(isLinkable(links[3])).toBe(false);
    expect(internalLink(`{${DS1}}`)).toBe('~/link.aspx?_id=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA&amp;_z=z');
  });

  it('serializes GraphQL literals', () => {
    expect(gqlLiteral({ name: 'a "b"', n: 1, list: [{ x: true }], skip: undefined })).toBe('{ name: "a \\"b\\"", n: 1, list: [{ x: true }] }');
  });
});

describe('layout', () => {
  it('matches static and dynamic placeholder keys', () => {
    expect(isInPlaceholder('/headless-main/container-1/article', 'article')).toBe(true);
    expect(isInPlaceholder('article-{ABC}-0', 'article')).toBe(true);
    expect(isInPlaceholder('/headless-main/articles', 'article')).toBe(false);
  });

  it('finds the article renderings', () => {
    const { entries, richText, faq } = findArticleEntries(REFERENCE, IDS);
    expect(entries).toHaveLength(2);
    expect(richText?.attrs['s:ds']).toBe('local:/Data/Text 1');
    expect(faq?.attrs['s:ds']).toBe('local:/Data/FAQ');
  });

  it('replaces the article renderings with one per block and keeps everything else', () => {
    const xml = buildPostLayout(
      REFERENCE,
      IDS,
      [
        { kind: 'richText', datasourceId: DS1 },
        { kind: 'richText', datasourceId: DS2 },
        { kind: 'faq', datasourceId: DS1 },
      ],
      'my-post',
    );
    const { entries } = findArticleEntries(xml, IDS);
    expect(entries.map((e) => [e.attrs['s:id'], e.attrs['s:ds']])).toEqual([
      [RT, bracedId(DS1)],
      [RT, bracedId(DS2)],
      [FAQ, bracedId(DS1)],
    ]);
    expect(new Set(entries.map((e) => e.attrs.uid)).size).toBe(3);
    expect(xml).toContain(`s:id="${OTHER}"`);
    expect(xml).toContain('s:par="Styles=x&amp;y"');
    expect(xml.startsWith('<r xmlns:p="p"')).toBe(true);
    // Same input, same output: reruns don't rewrite the layout
    expect(buildPostLayout(REFERENCE, IDS, [{ kind: 'richText', datasourceId: DS1 }], 'my-post')).toBe(
      buildPostLayout(REFERENCE, IDS, [{ kind: 'richText', datasourceId: DS1 }], 'my-post'),
    );
  });

  it('fails when the reference lacks what the post needs', () => {
    const noFaq = REFERENCE.replace(/<r uid="\{AAAA0000-0000-0000-0000-000000000003\}"[^>]*\/>/, '');
    expect(() => buildPostLayout(noFaq, IDS, [{ kind: 'faq', datasourceId: DS1 }], 'x')).toThrow('no FAQ rendering');
    expect(() => buildPostLayout('<r></r>', IDS, [], 'x')).toThrow('no Rich Text rendering');
  });
});

describe('planFieldWrites', () => {
  it('writes what Sitecore still holds from the last run, and protects edits', () => {
    const plan = planFieldWrites(
      { a: 'new', b: 'same', c: 'new', d: 'new', e: 'new' },
      { a: 'old', b: 'same', c: 'edited', d: '', e: 'someone else' },
      { a: 'old', c: 'old' },
      false,
      false,
    );
    expect(plan).toEqual({ write: { a: 'new', d: 'new' }, unchanged: { b: 'same' }, conflicts: ['c', 'e'] });
  });

  it('writes freely on items the script created, and everything with force', () => {
    expect(planFieldWrites({ e: 'new' }, { e: 'standard value' }, {}, true, false).write).toEqual({ e: 'new' });
    expect(planFieldWrites({ c: 'new' }, { c: 'edited' }, { c: 'old' }, false, true).write).toEqual({ c: 'new' });
  });
});

describe('ItemWriter', () => {
  const setup = (items: Record<string, ItemInfo>, saved: Record<string, ItemState> = {}, dryRun = false) => {
    const client = {
      getItem: jest.fn(async (pathOrId: string, names: string[] = []) => {
        const item = items[pathOrId] ?? Object.values(items).find((i) => i.itemId === pathOrId);
        if (!item) return null;
        return { ...item, fields: Object.fromEntries(names.map((n) => [n, item.fields[n] ?? null])) };
      }),
      createItem: jest.fn(async () => {
        items['/new'] = { itemId: DS2, name: 'new', path: '/new', templateId: '', fields: { Title: 'T' } };
        return DS2;
      }),
      updateItem: jest.fn(async ({ fields }: { fields: Record<string, string> }) => {
        Object.assign(items['/x'].fields, fields);
      }),
    };
    const state = {
      item: (p: string) => saved[p],
      setItem: jest.fn(async (p: string, v: ItemState) => {
        saved[p] = v;
      }),
    };
    const writer = new ItemWriter(client as unknown as AuthoringClient, state as unknown as LoadState, { dryRun, force: false });
    return { client, state, writer, saved };
  };
  const parent: ItemInfo = { itemId: DS1, name: 'parent', path: '/parent', templateId: '', fields: {} };

  it('creates missing items and records what it wrote', async () => {
    const { client, writer, saved } = setup({ '/parent': parent });
    const id = await writer.upsert({ path: '/new', fields: { Title: 'T' }, create: { parentPath: '/parent', name: 'new', templateId: DS1 } });
    expect(id).toBe(DS2);
    expect(client.createItem).toHaveBeenCalledWith(expect.objectContaining({ parent: DS1, name: 'new', fields: { Title: 'T' } }));
    expect(saved['/new']).toEqual({ id: DS2, created: true, fields: { Title: 'T' } });
    expect(writer.summary.created).toEqual(['/new']);
  });

  it('updates only fields that are safe to write', async () => {
    const x: ItemInfo = { itemId: DS1, name: 'x', path: '/x', templateId: '', fields: { A: 'old', B: 'edited' } };
    const { client, writer } = setup({ '/x': x }, { '/x': { id: DS1, created: true, fields: { A: 'old', B: 'old' } } });
    await writer.upsert({ path: '/x', fields: { A: 'new', B: 'new' } });
    expect(client.updateItem).toHaveBeenCalledWith(expect.objectContaining({ fields: { A: 'new' } }));
    expect(writer.summary.conflicts).toEqual(['/x → B']);
  });

  it('fails on fields the template does not have', async () => {
    const x: ItemInfo = { itemId: DS1, name: 'x', path: '/x', templateId: '', fields: {} };
    const { writer } = setup({ '/x': x });
    await expect(writer.upsert({ path: '/x', fields: { Missing: 'v' } })).rejects.toThrow('template has no field(s) Missing');
  });

  it('writes nothing in a dry run but remembers planned items', async () => {
    const { client, writer } = setup({ '/parent': parent }, {}, true);
    await writer.upsert({ path: '/new', fields: { Title: 'T' }, create: { parentPath: '/parent', name: 'new', templateId: DS1 } });
    await writer.upsert({ path: '/new/child', fields: {}, create: { parentPath: '/new', name: 'child', templateId: DS1 } });
    expect(client.createItem).not.toHaveBeenCalled();
    expect(writer.summary.created).toEqual(['/new', '/new/child']);
  });
});
