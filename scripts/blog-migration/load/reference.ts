/**
 * Reads the hand-built reference post: the Blog Post template, the layout to copy, and the
 * datasource templates. Also checks every field name in config.ts against real items, so a
 * wrong name fails before anything is written.
 */
import { SITECORE } from '../config';
import type { SitecoreEnv } from '../lib/env';
import { bracedId, isGuid } from '../lib/ids';
import type { AuthoringClient } from './client';
import { findArticleEntries, type ArticleRenderings } from './layout';

export interface Reference {
  path: string;
  blogPostTemplateId: string;
  layoutXml: string;
  renderings: ArticleRenderings;
  templates: { dataFolder: string; richText: string; faqList?: string; faqItem?: string };
}

export async function resolveId(client: AuthoringClient, pathOrId: string, what: string): Promise<string> {
  if (isGuid(pathOrId)) return bracedId(pathOrId);
  const item = await client.getItem(pathOrId);
  if (!item) throw new Error(`${what} not found: ${pathOrId}`);
  return bracedId(item.itemId);
}

const parentPath = (path: string) => path.slice(0, path.lastIndexOf('/'));

export async function loadReference(client: AuthoringClient, env: SitecoreEnv): Promise<Reference> {
  const pageFields = Object.values(SITECORE.page);
  const ref = await client.getItem(env.referencePost, [...pageFields, SITECORE.layoutField]);
  if (!ref) throw new Error(`Reference post not found: ${env.referencePost}`);

  const missing = pageFields.filter((f) => ref.fields[f] === null);
  if (missing.length) {
    throw new Error(`The Blog Post template has no field(s) ${missing.join(', ')}; fix SITECORE.page in config.ts`);
  }
  const layoutXml = ref.fields[SITECORE.layoutField] ?? '';
  if (!layoutXml.trim()) throw new Error(`The reference post has no ${SITECORE.layoutField}; build it in Pages first`);

  const renderings: ArticleRenderings = {
    richTextRenderingId: await resolveId(client, env.richTextRendering, 'Rich Text rendering'),
    faqRenderingId: await resolveId(client, env.faqRendering, 'FAQ rendering'),
    placeholder: env.articlePlaceholder,
  };
  const { richText, faq } = findArticleEntries(layoutXml, renderings);
  if (!richText) throw new Error(`The reference post has no Rich Text rendering in the "${env.articlePlaceholder}" placeholder`);

  const datasource = async (ds: string | undefined, fields: string[], what: string) => {
    if (!ds) throw new Error(`The reference post's ${what} rendering has no datasource`);
    const location = ds.startsWith('local:') ? `${ref.path}${ds.slice('local:'.length)}` : ds;
    const item = await client.getItem(location, fields);
    if (!item) throw new Error(`The reference post's ${what} datasource was not found: ${ds}`);
    const missingFields = fields.filter((f) => item.fields[f] === null);
    if (missingFields.length) throw new Error(`${what} datasource template has no field(s) ${missingFields.join(', ')}; fix config.ts`);
    return item;
  };

  const text = await datasource(richText.attrs['s:ds'], [SITECORE.richText.text], 'Rich Text');
  const folderPath = parentPath(text.path);
  if (folderPath.toLowerCase() === ref.path.toLowerCase()) {
    throw new Error('The reference post’s datasources must sit in a Data folder under the post');
  }
  const folder = await client.getItem(folderPath);
  if (!folder) throw new Error(`Data folder not found: ${folderPath}`);

  const templates: Reference['templates'] = { dataFolder: folder.templateId, richText: text.templateId };
  if (faq) {
    const list = await datasource(faq.attrs['s:ds'], Object.values(SITECORE.faqList), 'FAQ');
    const [firstChild] = await client.getChildren(list.itemId);
    if (!firstChild) throw new Error('The reference post’s FAQ datasource needs at least one FAQ item');
    const item = await client.getItem(firstChild.itemId, Object.values(SITECORE.faqItem));
    const missingItemFields = Object.values(SITECORE.faqItem).filter((f) => item?.fields[f] === null);
    if (!item || missingItemFields.length) {
      throw new Error(`FAQ item template has no field(s) ${missingItemFields.join(', ')}; fix config.ts`);
    }
    templates.faqList = list.templateId;
    templates.faqItem = item.templateId;
  }

  return { path: ref.path, blogPostTemplateId: ref.templateId, layoutXml, renderings, templates };
}
