import { callFunction } from './callFunction';

interface CleanupResult {
  removed: string[];
  warnings: string[];
}

let started = false;

/**
 * Fires cleanup-backups once per app session (fire and forget). `onError` is only called when the
 * cleanup reports warnings (it never throws) or the call itself fails.
 */
export function runCleanupOnce(onError: (message: string) => void): void {
  if (started) return;
  started = true;
  callFunction<Record<string, never>, CleanupResult>('cleanup-backups', {})
    .then((res) => {
      if (res.warnings && res.warnings.length > 0) onError(res.warnings.join('\n'));
    })
    .catch((e: unknown) => onError(e instanceof Error ? e.message : String(e)));
}
