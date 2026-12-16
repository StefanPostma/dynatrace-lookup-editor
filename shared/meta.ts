import type { Column, LookupMeta, Row } from './types';

function parseColumns(v: unknown): Column[] | undefined {
  if (typeof v !== 'string') return undefined;
  try {
    const parsed: unknown = JSON.parse(v);
    return Array.isArray(parsed) ? (parsed as Column[]) : undefined;
  } catch {
    return undefined;
  }
}

/** Maps the `_meta` row (key "meta") to LookupMeta; null when it is not a usable meta row. Null fields stay absent. */
export function metaFromRow(row: Row | undefined): LookupMeta | null {
  if (!row || row.key !== 'meta' || typeof row.lookupField !== 'string') return null;
  const meta: LookupMeta = { lookupField: row.lookupField };
  if (typeof row.displayName === 'string') meta.displayName = row.displayName;
  if (typeof row.description === 'string') meta.description = row.description;
  if (typeof row.deletedAt === 'string') meta.deletedAt = row.deletedAt;
  const columns = parseColumns(row.columns);
  if (columns) meta.columns = columns;
  return meta;
}
