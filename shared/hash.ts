import { mergeMetaColumns, toJsonl } from './serialize';
import type { LookupMeta, LookupTable } from './types';

/**
 * SHA-256 (hex) over the column list plus the sorted canonical JSONL lines.
 * Row order and column order do not matter: columns are sorted by name (code-unit order)
 * before hashing, so each line also has its keys in that order.
 */
export async function contentHash(source: LookupTable): Promise<string> {
  const table: LookupTable = {
    columns: [...source.columns].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
    rows: source.rows,
  };
  const lines = table.rows.length === 0 ? [] : toJsonl(table).split('\n').sort();
  const input = JSON.stringify(table.columns.map((c) => [c.name, c.type])) + '\n' + lines.join('\n');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * The version identity used by server and UI alike: the table merged with the meta column
 * schema (so all-null columns count), hashed with contentHash.
 */
export async function versionHash(table: LookupTable, meta: LookupMeta | null): Promise<string> {
  return contentHash(mergeMetaColumns(table, meta?.columns));
}
