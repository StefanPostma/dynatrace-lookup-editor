import type { LookupMeta } from './types';

/** Backups of a lookup deleted through the app are removed this many days after the deletion. */
export const RETENTION_DAYS = 30;

const STAMP = /(?:^|\/)b(\d{8}T\d{9}Z)$/;

/** Backup paths to delete: everything beyond the newest `keep`, oldest first. Order follows the timestamp in the name. */
export function backupsToPrune(backupPaths: string[], keep = 10): string[] {
  const key = (p: string) => STAMP.exec(p)?.[1] ?? '';
  // Only real backups count; _meta and other names in the same directory are ignored.
  const sorted = backupPaths.filter((p) => STAMP.test(p)).sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  return sorted.slice(0, Math.max(0, sorted.length - keep));
}

/** True when the lookup was deleted more than `days` days before `now`. */
export function isOrphanExpired(meta: LookupMeta, now: Date, days = RETENTION_DAYS): boolean {
  if (!meta.deletedAt) return false;
  const t = Date.parse(meta.deletedAt);
  if (Number.isNaN(t)) return false;
  return now.getTime() - t > days * 86_400_000;
}
