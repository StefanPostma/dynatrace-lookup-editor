import { useMemo } from 'react';
import { useDql } from '@dynatrace-sdk/react-hooks';
import { isEditablePath } from '../../../shared/paths';
import { fileInfoFromRecord, MAX_RESULT_RECORDS, type FileInfo } from '../../../shared/query';

export interface LookupListItem extends FileInfo {
  size: number | null;
  modified: string | null;
}

// No user.* fields: they are personal data and not needed here.
const QUERY =
  'fetch dt.system.files | filter startsWith(name, "/lookups/") ' +
  '| fields name, display_name, description, lookup_field, records, size, modified.timestamp ' +
  '| sort name asc';

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Editable lookups from dt.system.files (Dynatrace and backup files are filtered out). */
export function useLookupList() {
  const result = useDql({ query: QUERY, maxResultRecords: MAX_RESULT_RECORDS });
  const items = useMemo<LookupListItem[]>(() => {
    const records = (result.data?.records ?? []) as Record<string, unknown>[];
    return records
      .filter((r) => typeof r.name === 'string' && isEditablePath(r.name))
      .map((r) => {
        const modified = r['modified.timestamp'];
        return { ...fileInfoFromRecord(r), size: num(r.size), modified: typeof modified === 'string' ? modified : null };
      });
  }, [result.data]);
  const truncated = (result.data?.metadata?.grail?.notifications ?? []).some(
    (n) => n.severity === 'WARN' || n.severity === 'ERROR',
  );
  return {
    items,
    truncated,
    isLoading: result.isLoading,
    error: result.error,
    refetch: () => result.forceRefetch(),
  };
}
