/**
 * What the load step wrote, per environment: item IDs, the field values as Sitecore stored them,
 * and uploaded media. Used to skip finished work and to detect edits made in Sitecore since.
 */
import { paths } from '../config';
import { readJsonIfExists, writeJson } from '../lib/files';

export interface ItemState {
  id: string;
  /** Created by this script, so fields it never wrote are still free to write */
  created: boolean;
  /** Last value written (as read back from Sitecore), per field */
  fields: Record<string, string>;
}

export interface MediaState {
  id: string;
  path: string;
}

interface StateFile {
  version: 1;
  items: Record<string, ItemState>;
  media: Record<string, MediaState>;
}

export class LoadState {
  private constructor(
    private readonly file: string,
    private readonly data: StateFile,
  ) {}

  static async open(env: string): Promise<LoadState> {
    const file = paths.loadState(env);
    const data = (await readJsonIfExists<StateFile>(file)) ?? { version: 1, items: {}, media: {} };
    return new LoadState(file, data);
  }

  item(path: string): ItemState | undefined {
    return this.data.items[path.toLowerCase()];
  }

  async setItem(path: string, value: ItemState): Promise<void> {
    this.data.items[path.toLowerCase()] = value;
    await this.save();
  }

  media(sourceUrl: string): MediaState | undefined {
    return this.data.media[sourceUrl];
  }

  async setMedia(sourceUrl: string, value: MediaState): Promise<void> {
    this.data.media[sourceUrl] = value;
    await this.save();
  }

  /** Saved after every change, so an interrupted run loses nothing */
  private save(): Promise<void> {
    return writeJson(this.file, this.data);
  }
}
