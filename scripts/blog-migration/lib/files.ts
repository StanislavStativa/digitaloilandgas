import { mkdir, readFile, readdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

export const exists = async (file: string): Promise<boolean> => {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
};

export const writeText = async (file: string, content: string): Promise<void> => {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content, 'utf8');
};

export const writeJson = (file: string, data: unknown): Promise<void> =>
  writeText(file, `${JSON.stringify(data, null, 2)}\n`);

export const readText = (file: string): Promise<string> => readFile(file, 'utf8');

export const readJson = async <T>(file: string): Promise<T> => JSON.parse(await readText(file)) as T;

export const readJsonIfExists = async <T>(file: string): Promise<T | undefined> =>
  (await exists(file)) ? readJson<T>(file) : undefined;

export const listJson = async (dir: string): Promise<string[]> =>
  (await exists(dir)) ? (await readdir(dir)).filter((f) => f.endsWith('.json')).map((f) => path.join(dir, f)) : [];
