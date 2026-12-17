import type { LookupMeta } from './types';

/** Backups of a lookup deleted through the app are removed this many days after the deletion. */
export const RETENTION_DAYS = 30;

const STAMP = /(?:^|\/)b(\d{8}T\d{9}Z)$/;

/** Allowed clock difference: a backup stamped further in the future than this is not trusted. */
const MAX_CLOCK_SKEW_MS = 5 * 60_000;

const pad = (n: number, w: number) => String(n).padStart(w, '0');
const stampOf = (at: Date) =>
  `${pad(at.getUTCFullYear(), 4)}${pad(at.getUTCMonth() + 1, 2)}${pad(at.getUTCDate(), 2)}` +
  `T${pad(at.getUTCHours(), 2)}${pad(at.getUTCMinutes(), 2)}${pad(at.getUTCSeconds(), 2)}${pad(at.getUTCMilliseconds(), 3)}Z`;

/**
 * Backup paths to delete: everything beyond the newest `keep`, oldest first. Order follows the timestamp in
 * the name. Backups stamped more than a few minutes after `now` are neither counted nor returned: the app
 * never writes those, so they come from someone else and must not push real backups out.
 */
export function backupsToPrune(backupPaths: string[], keep = 10, now: Date = new Date()): string[] {
  const key = (p: string) => STAMP.exec(p)?.[1] ?? '';
  const latest = stampOf(new Date(now.getTime() + MAX_CLOCK_SKEW_MS));
  // Only real backups count; _meta and other names in the same directory are ignored.
  const sorted = backupPaths
    .filter((p) => STAMP.test(p) && key(p) <= latest)
    .sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  return sorted.slice(0, Math.max(0, sorted.length - keep));
}

/** True when the lookup was deleted more than `days` days before `now`. */
export function isOrphanExpired(meta: LookupMeta, now: Date, days = RETENTION_DAYS): boolean {
  if (!meta.deletedAt) return false;
  const t = Date.parse(meta.deletedAt);
  if (Number.isNaN(t)) return false;
  return now.getTime() - t > days * 86_400_000;
}
