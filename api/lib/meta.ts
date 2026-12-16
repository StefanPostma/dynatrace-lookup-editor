import { isValidLookupPath, metaPath } from '../../shared/paths';
import type { Column, LookupMeta, LookupTable } from '../../shared/types';
import { loadSmall, uploadJsonl } from './grail';
import { toJsonl } from '../../shared/serialize';
import { metaFromRow } from '../../shared/meta';

const META_COLUMNS: Column[] = ['key', 'lookupField', 'displayName', 'description', 'deletedAt', 'columns'].map(
  (name) => ({ name, type: 'string' }),
);

export async function writeMeta(path: string, meta: LookupMeta): Promise<void> {
  if (!isValidLookupPath(path)) throw new Error(`Invalid lookup path: ${path}`);
  const table: LookupTable = {
    columns: META_COLUMNS,
    rows: [
      {
        key: 'meta',
        lookupField: meta.lookupField,
        displayName: meta.displayName ?? null,
        description: meta.description ?? null,
        deletedAt: meta.deletedAt ?? null,
        columns: meta.columns ? JSON.stringify(meta.columns) : null,
      },
    ],
  };
  await uploadJsonl(metaPath(path), toJsonl(table), META_COLUMNS, 'key', true);
}

export async function readMeta(path: string): Promise<LookupMeta | null> {
  if (!isValidLookupPath(path)) throw new Error(`Invalid lookup path: ${path}`);
  const table = await loadSmall(metaPath(path));
  return metaFromRow(table?.rows.find((r) => r.key === 'meta'));
}
