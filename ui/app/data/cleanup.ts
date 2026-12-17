import { callFunction } from './callFunction';

export interface ExpiredLookup {
  path: string;
  deletedAt: string;
  /** Backups and the _meta file that are removed for this lookup. */
  files: string[];
}

export interface CleanupResult {
  expired: ExpiredLookup[];
  removed: string[];
  warnings: string[];
}

/** Lists the lookups whose backups are past the retention period, without removing anything. */
export function previewCleanup(): Promise<CleanupResult> {
  return callFunction<{ dryRun: true }, CleanupResult>('cleanup-backups', { dryRun: true });
}

/** Removes the expired backups of exactly these lookups (each is checked again on the server). */
export function runCleanup(paths: string[]): Promise<CleanupResult> {
  return callFunction<{ paths: string[] }, CleanupResult>('cleanup-backups', { paths });
}

/** Summary for the result toast: what was removed, per lookup. */
export function cleanupSummary(result: CleanupResult): string {
  if (result.removed.length === 0) return 'No backups were removed.';
  const removed = new Set(result.removed);
  const lines = result.expired
    .map((e) => ({ path: e.path, n: e.files.filter((f) => removed.has(f)).length }))
    .filter((e) => e.n > 0)
    .map((e) => `${e.path}: ${e.n} file${e.n === 1 ? '' : 's'}`);
  return `Removed ${result.removed.length} file${result.removed.length === 1 ? '' : 's'}.\n${lines.join('\n')}`;
}
