/**
 * Minimal client for the XM Cloud Authoring and Management GraphQL API.
 * Inputs are written as GraphQL literals, so no input type names have to match the schema.
 */
import { SITECORE, TARGET } from '../config';
import type { SitecoreEnv } from '../lib/env';
import { fetchWithRetry } from '../lib/http';
import { bracedId, isGuid } from '../lib/ids';

export interface ItemInfo {
  itemId: string;
  name: string;
  path: string;
  templateId: string;
  /** Requested fields; `null` means the item's template has no such field */
  fields: Record<string, string | null>;
}

export interface ChildInfo {
  itemId: string;
  name: string;
  path: string;
}

/** Serializes a JS value as a GraphQL input literal. JSON string escaping is valid GraphQL. */
export function gqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `[${value.map(gqlLiteral).join(', ')}]`;
  if (typeof value === 'object') {
    return `{ ${Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${k}: ${gqlLiteral(v)}`)
      .join(', ')} }`;
  }
  throw new Error(`Cannot serialize ${typeof value} as GraphQL`);
}

const where = (pathOrId: string, language: string) =>
  gqlLiteral(isGuid(pathOrId) ? { itemId: bracedId(pathOrId), language } : { path: pathOrId, language });

const ITEM_SELECTION = 'itemId name path template { templateId }';

interface RawItem {
  itemId: string;
  name: string;
  path: string;
  template?: { templateId: string } | null;
  [alias: string]: unknown;
}

export class AuthoringClient {
  private token?: { value: string; expiresAt: number };

  constructor(private readonly env: SitecoreEnv) {}

  private get endpoint() {
    return `${this.env.cmUrl}${SITECORE.authoringPath}`;
  }

  private async accessToken(forceRefresh = false): Promise<string> {
    if (!forceRefresh && this.token && this.token.expiresAt > Date.now() + 60_000) return this.token.value;

    const response = await fetchWithRetry(this.env.authUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.env.clientId,
        client_secret: this.env.clientSecret,
        grant_type: 'client_credentials',
        audience: this.env.audience,
      }),
    });
    const body = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
    if (!response.ok || !body.access_token) {
      throw new Error(`Sitecore authentication failed (${response.status}): ${body.error_description ?? 'no token returned'}`);
    }
    this.token = { value: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
    return this.token.value;
  }

  async request<T>(query: string): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const response = await fetchWithRetry(this.endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await this.accessToken(attempt > 0)}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      if (response.status === 401 && attempt === 0) continue;

      const body = (await response.json().catch(() => ({}))) as { data?: T; errors?: { message: string }[] };
      if (!response.ok || body.errors?.length) {
        const message = body.errors?.map((e) => e.message).join('; ') || `${response.status} ${response.statusText}`;
        throw new Error(`Authoring API: ${message}`);
      }
      return body.data as T;
    }
  }

  /** The item in the given language, or null if it doesn't exist */
  async getItem(pathOrId: string, fieldNames: string[] = [], language = TARGET.language): Promise<ItemInfo | null> {
    const aliases = fieldNames.map((name, i) => `f${i}: field(name: ${JSON.stringify(name)}) { value }`).join(' ');
    let data: { item: RawItem | null };
    try {
      data = await this.request<{ item: RawItem | null }>(
        `query { item(where: ${where(pathOrId, language)}) { ${ITEM_SELECTION} ${aliases} } }`,
      );
    } catch (error) {
      if (/not (be )?found|does not exist|doesn't exist/i.test((error as Error).message)) return null;
      throw error;
    }
    if (!data.item) return null;

    const fields: Record<string, string | null> = {};
    fieldNames.forEach((name, i) => {
      const field = data.item![`f${i}`] as { value?: string | null } | null | undefined;
      fields[name] = field ? (field.value ?? '') : null;
    });
    return {
      itemId: data.item.itemId,
      name: data.item.name,
      path: data.item.path,
      templateId: data.item.template?.templateId ?? '',
      fields,
    };
  }

  async getChildren(pathOrId: string, language = TARGET.language): Promise<ChildInfo[]> {
    const data = await this.request<{ item: { children?: { nodes?: ChildInfo[] } } | null }>(
      `query { item(where: ${where(pathOrId, language)}) { children { nodes { itemId name path } } } }`,
    );
    return data.item?.children?.nodes ?? [];
  }

  async createItem(input: {
    name: string;
    templateId: string;
    parent: string;
    language: string;
    fields: Record<string, string>;
  }): Promise<string> {
    const literal = gqlLiteral({
      name: input.name,
      templateId: bracedId(input.templateId),
      parent: bracedId(input.parent),
      language: input.language,
      fields: Object.entries(input.fields).map(([name, value]) => ({ name, value })),
    });
    const data = await this.request<{ createItem: { item: { itemId: string } } }>(
      `mutation { createItem(input: ${literal}) { item { itemId } } }`,
    );
    return data.createItem.item.itemId;
  }

  async updateItem(input: { itemId: string; language: string; fields: Record<string, string> }): Promise<void> {
    const literal = gqlLiteral({
      itemId: bracedId(input.itemId),
      language: input.language,
      fields: Object.entries(input.fields).map(([name, value]) => ({ name, value })),
    });
    await this.request(`mutation { updateItem(input: ${literal}) { item { itemId } } }`);
  }

  /**
   * Uploads a file as a media item. `itemPath` is relative to /sitecore/media library and has no
   * extension; missing folders are created by Sitecore.
   */
  async uploadMedia(itemPath: string, data: ArrayBuffer, fileName: string, contentType: string): Promise<void> {
    const result = await this.request<{ uploadMedia: { presignedUploadUrl: string } }>(
      `mutation { uploadMedia(input: ${gqlLiteral({ itemPath })}) { presignedUploadUrl } }`,
    );
    const form = new FormData();
    form.append('file', new Blob([data], { type: contentType }), fileName);
    const response = await fetchWithRetry(result.uploadMedia.presignedUploadUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await this.accessToken()}` },
      body: form,
    });
    if (!response.ok) throw new Error(`Media upload failed (${response.status}): ${await response.text().catch(() => '')}`);
  }
}
