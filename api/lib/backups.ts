import { isClientRequestError } from '@dynatrace-sdk/client-query';
import { backupPath, originalPathFromBackup } from '../../shared/paths';
import { mergeMetaColumns } from '../../shared/serialize';
import type { LookupMeta, LookupTable, SaveResult } from '../../shared/types';
import type { FileInfo } from './grail';

export type SaveFailure = Exclude<SaveResult, { ok: true }>;

export const BACKUP_ROOT_PREFIX = '/lookups/_lookup_editor_backups/';

export const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const isForbidden = (e: unknown) => isClientRequestError(e) && e.response.status === 403;
export const fail = (code: SaveFailure['code'], message: string): SaveFailure => ({ ok: false, code, message });

export const NO_BACKUP_RIGHT_MESSAGE =
  'Saving needs a backup first, but you lack storage:files:write on /lookups/_lookup_editor_backups/. Nothing was changed.';

const STAMP = /\/b(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(\d{3})Z$/;

/** Backup files (stamp names, not _meta) that belong directly to `path`; nested lookups' backups excluded. */
export function ownBackups(path: string, files: string[]): string[] {
  return files.filter((p) => STAMP.test(p) && originalPathFromBackup(p) === path);
}

/** ISO 8601 UTC time encoded in a backup name, e.g. .../b20261216T101500123Z -> 2026-12-16T10:15:00.123Z. */
export function backupTime(p: string): string | null {
  const m = STAMP.exec(p);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.${m[7]}Z` : null;
}

/**
 * lookupField of the current file. The file's own `lookup_field` (dt.system.files) comes first: it is
 * the key Grail deduplicated the stored rows on, so a backup made with it cannot lose rows. The
 * `_meta` value is only a fallback (it can drift, e.g. when the file was replaced outside the app).
 */
export function currentLookupField(
  info: Pick<FileInfo, 'lookupField'> | null,
  currentMeta: LookupMeta | null,
  fallback?: string,
): string | undefined {
  return info?.lookupField ?? currentMeta?.lookupField ?? fallback;
}

export interface UploadResult {
  discardedDuplicates?: number;
  records?: number;
}

export interface BackupDeps {
  grail: {
    uploadTable(path: string, table: LookupTable, meta: LookupMeta, overwrite: boolean): Promise<UploadResult>;
  };
  deleteFile(path: string): Promise<void>;
  now(): Date;
}

/**
 * Writes the current version (merged with the meta column schema) to a new backup file.
 * Returns the backup path, or a failure (403 -> NO_BACKUP_RIGHT) when nothing may be changed.
 * A backup in which Grail dropped rows (duplicates of the lookup field) is a failure too: it is not a
 * faithful copy, so nothing may be overwritten or deleted on the strength of it.
 */
export async function backupCurrent(
  path: string,
  current: LookupTable,
  currentMeta: LookupMeta | null,
  lookupField: string,
  deps: BackupDeps,
): Promise<{ ok: true; target: string } | SaveFailure> {
  const target = backupPath(path, deps.now());
  const table = mergeMetaColumns(current, currentMeta?.columns);
  let uploaded: UploadResult | undefined;
  try {
    uploaded = await deps.grail.uploadTable(target, table, { lookupField }, false);
  } catch (e) {
    if (isForbidden(e)) return fail('NO_BACKUP_RIGHT', NO_BACKUP_RIGHT_MESSAGE);
    return fail('FAILED', `Backup failed, nothing was changed: ${reason(e)}`);
  }
  const discarded = uploaded?.discardedDuplicates ?? 0;
  const records = uploaded?.records;
  if (discarded > 0 || (typeof records === 'number' && records !== table.rows.length)) {
    try {
      await deps.deleteFile(target); // an incomplete copy must not show up as a version
    } catch {
      // best effort; the failure below is what matters
    }
    const kept = typeof records === 'number' ? records : table.rows.length - discarded;
    return fail(
      'FAILED',
      `Backup failed, nothing was changed: Grail kept ${kept} of ${table.rows.length} rows (${discarded} dropped as duplicates of "${lookupField}").`,
    );
  }
  return { ok: true, target };
}
