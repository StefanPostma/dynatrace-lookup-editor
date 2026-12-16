export interface ResultNotification {
  notificationType?: string;
  severity?: string;
  message?: string;
}

/**
 * Guards against silently truncated query results (record/byte limits are reported as
 * WARN/ERROR notifications) and against a mismatch with the row count Grail reports for the file.
 */
export function assertCompleteResult(
  recordCount: number,
  notifications: ResultNotification[] | undefined,
  expectedRecords: number | null,
): void {
  for (const n of notifications ?? []) {
    if (n.severity === 'WARN' || n.severity === 'ERROR') {
      throw new Error(
        `Incomplete result: ${n.severity} notification ${n.notificationType ?? ''} ${n.message ?? ''}`.replace(/\s+/g, ' ').trim(),
      );
    }
  }
  if (expectedRecords !== null && recordCount !== expectedRecords) {
    throw new Error(`Incomplete result: received ${recordCount} records, expected ${expectedRecords}`);
  }
}
