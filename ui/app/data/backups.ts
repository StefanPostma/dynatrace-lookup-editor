import type { SaveErrorCode, SaveResult } from '../../../shared/types';

/** Backups of a deleted lookup are removed this many days after deletion. */
export const RETENTION_DAYS = 30;

/** ISO timestamp in the user's local time zone (or the given one, for tests). */
export function formatLocalTime(iso: string, timeZone?: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium', hourCycle: 'h23', timeZone }).format(d);
}

/** deletedAt + 30 days as ISO string; null when deletedAt is not a date. */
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

export type RestoreOutcome =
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
