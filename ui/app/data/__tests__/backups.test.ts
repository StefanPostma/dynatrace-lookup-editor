import { RETENTION_DAYS } from '../../../../shared/retention';
import {
  formatLocalTime,
  newestBackup,
  removedBackupsNote,
  removalDate,
  restoreFailureText,
  restoreOutcome,
} from '../backups';

describe('formatLocalTime', () => {
  it('formats in the given time zone', () => {
    const s = formatLocalTime('2026-03-01T23:30:00.000Z', 'Europe/Amsterdam');
    expect(s).toMatch(/2026/);
    expect(s).toMatch(/00:30/);
  });
  it('returns the input for an unparsable value', () => {
    expect(formatLocalTime('nope')).toBe('nope');
  });
});

describe('removalDate', () => {
  it('adds the 30 day retention to deletedAt', () => {
    expect(RETENTION_DAYS).toBe(30);
    expect(removalDate('2026-01-01T10:00:00.000Z')).toBe('2026-01-31T10:00:00.000Z');
  });
  it('returns null for an invalid date', () => {
    expect(removalDate('x')).toBeNull();
  });
});

describe('newestBackup', () => {
  it('picks the latest by time regardless of order', () => {
    const items = [
      { path: '/a/1', at: '2026-01-01T00:00:00.000Z' },
      { path: '/a/3', at: '2026-03-01T00:00:00.000Z' },
      { path: '/a/2', at: '2026-02-01T00:00:00.000Z' },
    ];
    expect(newestBackup(items)?.path).toBe('/a/3');
  });
  it('returns null for an empty list', () => {
    expect(newestBackup([])).toBeNull();
  });
});

describe('restoreFailureText', () => {
  it('gives a clear text per code', () => {
    expect(restoreFailureText('CONFLICT', 'x')).toMatch(/changed/i);
    expect(restoreFailureText('EXISTS', 'x')).toMatch(/already exists/i);
    expect(restoreFailureText('NO_BACKUP_RIGHT', 'x')).toMatch(/permission/i);
    expect(restoreFailureText('FAILED', 'boom')).toMatch(/boom/);
  });
});

describe('restoreOutcome', () => {
  it('maps success with warnings', () => {
    expect(restoreOutcome({ ok: true, versionHash: 'h', warnings: ['w'] })).toEqual({
      kind: 'restored',
      warnings: ['w'],
    });
  });
  it('maps a conflict so the caller reloads', () => {
    const o = restoreOutcome({ ok: false, code: 'CONFLICT', message: 'm' });
    expect(o).toMatchObject({ kind: 'error', code: 'CONFLICT', reload: true });
  });
  it('maps other errors without reload', () => {
    const o = restoreOutcome({ ok: false, code: 'FAILED', message: 'm' });
    expect(o).toMatchObject({ kind: 'error', code: 'FAILED', reload: false });
  });
});

describe('removedBackupsNote', () => {
  it('is undefined when nothing was removed or the save failed', () => {
    expect(removedBackupsNote({ ok: true, versionHash: 'h', warnings: [] })).toBeUndefined();
    expect(removedBackupsNote({ ok: true, versionHash: 'h', warnings: [], removedBackups: [] })).toBeUndefined();
    expect(removedBackupsNote({ ok: false, code: 'FAILED', message: 'x' })).toBeUndefined();
  });
  it('names the removed backups by time', () => {
    const one = removedBackupsNote({
      ok: true,
      versionHash: 'h',
      warnings: [],
      removedBackups: ['/lookups/_lookup_editor_backups/a/b20261216T101500123Z'],
    });
    expect(one).toMatch(/^The oldest backup was removed to keep the 10 most recent: .*2026/);
    const two = removedBackupsNote({
      ok: true,
      versionHash: 'h',
      warnings: [],
      removedBackups: ['/x/b20261216T101500123Z', '/x/b20261217T101500123Z'],
    });
    expect(two).toMatch(/^2 oldest backups were removed/);
  });
});
