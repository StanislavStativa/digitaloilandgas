import { paths } from '../config';
import type { MigratedPost } from '../types';
import { listJson, readJson } from './files';

/** Every transformed post, newest first */
export async function readPosts(): Promise<MigratedPost[]> {
  const files = await listJson(paths.postsDir);
  if (!files.length) throw new Error('No transformed posts; run the transform step first');
  const posts = await Promise.all(files.map((f) => readJson<MigratedPost>(f)));
  return posts.sort((a, b) => b.page.publishDate.localeCompare(a.page.publishDate) || a.slug.localeCompare(b.slug));
}
