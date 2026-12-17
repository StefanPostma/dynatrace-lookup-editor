import { RETENTION_DAYS } from '../../../shared/retention';
import type { SaveErrorCode, SaveResult } from '../../../shared/types';

/** ISO timestamp in the user's local time zone (or the given one, for tests). */
export function formatLocalTime(iso: string, timeZone?: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium', hourCycle: 'h23', timeZone }).format(d);
}

/** deletedAt + RETENTION_DAYS as ISO string; null when deletedAt is not a date. */
export function removalDate(deletedAt: string): string | null {
  const d = new Date(deletedAt);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

/** The most recent backup by time; does not rely on the list order. */
export function newestBackup<T extends { at: string }>(items: T[]): T | null {
  let best: T | null = null;
  for (const i of items) {
    if (best === null || new Date(i.at).getTime() > new Date(best.at).getTime()) best = i;
  }
  return best;
}

export function restoreFailureText(code: SaveErrorCode, message: string): string {
  switch (code) {
    case 'CONFLICT':
      return `The lookup changed since this page was loaded, so nothing was restored. The list and the current version were reloaded; try again. (${message})`;
    case 'EXISTS':
      return `A lookup already exists at this path, so the deleted lookup was not restored. (${message})`;
    case 'NO_BACKUP_RIGHT':
      return `You do not have permission to create the backup that a restore needs. (${message})`;
    case 'INVALID':
      return `The backup is not a valid lookup. (${message})`;
    case 'DUPLICATE_KEYS':
      return `The backup has duplicate or empty key values. (${message})`;
    case 'TYPE_MISMATCH':
      return `The column types of the backup do not match. (${message})`;
    case 'FAILED':
      return `The restore failed. (${message})`;
  }
}

type RestoreOutcome =
  | { kind: 'restored'; warnings: string[] }
  | { kind: 'error'; code: SaveErrorCode; message: string; reload: boolean };

export function restoreOutcome(result: SaveResult): RestoreOutcome {
  if (result.ok) return { kind: 'restored', warnings: result.warnings };
  return {
    kind: 'error',
    code: result.code,
    message: restoreFailureText(result.code, result.message),
    reload: result.code === 'CONFLICT',
  };
}

const STAMP = /\/b(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(\d{3})Z$/;

/** ISO 8601 UTC time encoded in a backup name; null when the name has no stamp. */
function backupTimeOf(p: string): string | null {
  const m = STAMP.exec(p);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.${m[7]}Z` : null;
}

/** Toast text for old backups a save or restore removed to keep the 10 most recent; undefined when none. */
export function removedBackupsNote(result: SaveResult): string | undefined {
  const removed = result.ok ? (result.removedBackups ?? []) : [];
  if (removed.length === 0) return undefined;
  const times = removed.map((p) => formatLocalTime(backupTimeOf(p) ?? p)).join(', ');
  return `${removed.length === 1 ? 'The oldest backup was' : `${removed.length} oldest backups were`} removed to keep the 10 most recent: ${times}.`;
}
