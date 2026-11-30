/** Create-or-update for Sitecore items, protecting fields edited in Sitecore since the last run */
import { TARGET } from '../config';
import { log } from '../lib/log';
import type { AuthoringClient } from './client';
import type { LoadState } from './state';

export interface FieldPlan {
  write: Record<string, string>;
  unchanged: Record<string, string>;
  conflicts: string[];
}

/**
 * Decides per field whether to write. A field is written when it already matches (no-op), when
 * Sitecore still holds what this script last wrote, or when the script never wrote it and it is
 * empty or the item was created by the script. Anything else was changed by someone else: a
 * conflict, left alone unless `force` is set. Pure.
 */
export function planFieldWrites(
  desired: Record<string, string>,
  current: Record<string, string | null>,
  last: Record<string, string> | undefined,
  created: boolean,
  force: boolean,
): FieldPlan {
  const plan: FieldPlan = { write: {}, unchanged: {}, conflicts: [] };
  for (const [name, want] of Object.entries(desired)) {
    const now = current[name] ?? '';
    const previous = last?.[name];
    if (now === want) plan.unchanged[name] = now;
    else if (force) plan.write[name] = want;
    else if (previous !== undefined ? now === previous : created || now === '') plan.write[name] = want;
    else plan.conflicts.push(name);
  }
  return plan;
}

export interface UpsertSpec {
  path: string;
  fields: Record<string, string>;
  /** How to create the item if it doesn't exist; without it a missing item is an error */
  create?: { parentPath: string; name: string; templateId: string };
}

export interface LoadSummary {
  created: string[];
  updated: string[];
  unchanged: number;
  conflicts: string[];
  failures: string[];
}

export class ItemWriter {
  /** Paths a dry run would have created, so later steps in the same run can refer to them */
  private readonly planned = new Map<string, string>();
  readonly summary: LoadSummary = { created: [], updated: [], unchanged: 0, conflicts: [], failures: [] };

  constructor(
    private readonly client: AuthoringClient,
    private readonly state: LoadState,
    private readonly options: { dryRun: boolean; force: boolean },
  ) {}

  /** ID of an existing (or, in a dry run, planned) item, or undefined */
  async findId(path: string): Promise<string | undefined> {
    const planned = this.planned.get(path.toLowerCase());
    if (planned) return planned;
    return (await this.client.getItem(path))?.itemId;
  }

  private async readBack(itemId: string, names: string[], path: string): Promise<Record<string, string>> {
    const item = await this.client.getItem(itemId, names);
    if (!item) throw new Error(`${path} not found after writing`);
    const missing = names.filter((n) => item.fields[n] === null);
    if (missing.length) throw new Error(`${path}: template has no field(s) ${missing.join(', ')}`);
    return item.fields as Record<string, string>;
  }

  /** Creates or updates the item and returns its ID */
  async upsert(spec: UpsertSpec): Promise<string> {
    const names = Object.keys(spec.fields);
    const existing = await this.client.getItem(spec.path, names);

    if (!existing) {
      if (!spec.create) {
        if (this.planned.has(spec.path.toLowerCase())) return this.planned.get(spec.path.toLowerCase())!;
        throw new Error(`${spec.path} does not exist`);
      }
      const parentId = await this.findId(spec.create.parentPath);
      if (!parentId) throw new Error(`Parent ${spec.create.parentPath} does not exist`);

      if (this.options.dryRun) {
        const fakeId = `dry-run:${spec.path}`;
        this.planned.set(spec.path.toLowerCase(), fakeId);
        this.summary.created.push(spec.path);
        log.change(`would create ${spec.path}`);
        return fakeId;
      }
      const id = await this.client.createItem({
        name: spec.create.name,
        templateId: spec.create.templateId,
        parent: parentId,
        language: TARGET.language,
        fields: spec.fields,
      });
      const fields = await this.readBack(id, names, spec.path);
      await this.state.setItem(spec.path, { id, created: true, fields });
      this.summary.created.push(spec.path);
      log.change(`created ${spec.path}`);
      return id;
    }

    const missing = names.filter((n) => existing.fields[n] === null);
    if (missing.length) throw new Error(`${spec.path}: template has no field(s) ${missing.join(', ')}`);

    const saved = this.state.item(spec.path);
    const sameItem = saved?.id && saved.id.toLowerCase() === existing.itemId.toLowerCase();
    const plan = planFieldWrites(
      spec.fields,
      existing.fields,
      sameItem ? saved.fields : undefined,
      Boolean(sameItem && saved.created),
      this.options.force,
    );

    plan.conflicts.forEach((name) => {
      this.summary.conflicts.push(`${spec.path} → ${name}`);
      log.warn(`changed in Sitecore since the last run, not overwritten: ${spec.path} → ${name} (use --force to overwrite)`);
    });

    const toWrite = Object.keys(plan.write);
    if (!toWrite.length) {
      this.summary.unchanged++;
      if (!this.options.dryRun) {
        await this.state.setItem(spec.path, {
          id: existing.itemId,
          created: Boolean(sameItem && saved.created),
          fields: { ...(sameItem ? saved.fields : {}), ...plan.unchanged },
        });
      }
      return existing.itemId;
    }

    if (this.options.dryRun) {
      this.summary.updated.push(spec.path);
      log.change(`would update ${spec.path}: ${toWrite.join(', ')}`);
      return existing.itemId;
    }

    await this.client.updateItem({ itemId: existing.itemId, language: TARGET.language, fields: plan.write });
    const written = await this.readBack(existing.itemId, toWrite, spec.path);
    await this.state.setItem(spec.path, {
      id: existing.itemId,
      created: Boolean(sameItem && saved.created),
      fields: { ...(sameItem ? saved.fields : {}), ...plan.unchanged, ...written },
    });
    this.summary.updated.push(spec.path);
    log.change(`updated ${spec.path}: ${toWrite.join(', ')}`);
    return existing.itemId;
  }
}
