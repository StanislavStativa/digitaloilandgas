import path from 'node:path';
import { existsSync } from 'node:fs';
import { ROOT_DIR, SITECORE } from '../config';

export interface SitecoreEnv {
  cmUrl: string;
  clientId: string;
  clientSecret: string;
  authUrl: string;
  audience: string;
  /** e.g. /sitecore/content/{collection}/digitaloilandgas */
  siteRootPath: string;
  /** Relative to the site root, e.g. Home; site links like /what-we-do resolve under it */
  homeItem: string;
  /** Relative to the site root, e.g. Home/Blog */
  blogRoot: string;
  /** Relative to the site root, e.g. Data/Blog Categories */
  categoriesFolder: string;
  /** Relative to /sitecore/media library, e.g. Project/digitaloilandgas/Blog */
  mediaRoot: string;
  /** Path or ID of the hand-built post the renderings are copied from */
  referencePost: string;
  /** Path or ID */
  categoryTemplate: string;
  /** Path or ID of the rendering items */
  richTextRendering: string;
  faqRendering: string;
  /** Name of the placeholder the article renderings sit in */
  articlePlaceholder: string;
}

/** Loads scripts/blog-migration/.env.{env} into process.env (values already set win) */
export function loadEnvFile(env: string): string {
  const file = path.join(ROOT_DIR, `.env.${env}`);
  if (!existsSync(file)) {
    throw new Error(`Missing ${path.relative(process.cwd(), file)}. Copy .env.example and fill it in.`);
  }
  process.loadEnvFile(file);
  return file;
}

const required = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set in the env file`);
  return value;
};

const trimSlashes = (value: string) => value.replace(/^\/+|\/+$/g, '');

export function readSitecoreEnv(): SitecoreEnv {
  return {
    cmUrl: required('SITECORE_CM_URL').replace(/\/+$/, ''),
    clientId: required('SITECORE_AUTH_CLIENT_ID'),
    clientSecret: required('SITECORE_AUTH_CLIENT_SECRET'),
    authUrl: process.env.SITECORE_AUTH_URL?.trim() || SITECORE.authUrl,
    audience: process.env.SITECORE_AUTH_AUDIENCE?.trim() || SITECORE.authAudience,
    siteRootPath: required('SITE_ROOT_PATH').replace(/\/+$/, ''),
    homeItem: trimSlashes(process.env.HOME_ITEM?.trim() || 'Home'),
    blogRoot: trimSlashes(process.env.BLOG_ROOT?.trim() || 'Home/Insights/Blog'),
    categoriesFolder: trimSlashes(process.env.CATEGORIES_FOLDER?.trim() || 'Data/Blog Categories'),
    mediaRoot: trimSlashes(required('MEDIA_ROOT')),
    referencePost: required('REFERENCE_POST'),
    categoryTemplate: required('BLOG_CATEGORY_TEMPLATE'),
    richTextRendering: required('RICH_TEXT_RENDERING'),
    faqRendering: required('FAQ_RENDERING'),
    articlePlaceholder: process.env.ARTICLE_PLACEHOLDER?.trim() || 'article',
  };
}

export const readTargetUrl = (override?: string): string => {
  const value = override ?? process.env.TARGET_BASE_URL?.trim();
  if (!value) throw new Error('Set TARGET_BASE_URL in the env file or pass --target-url');
  return value.replace(/\/+$/, '');
};
