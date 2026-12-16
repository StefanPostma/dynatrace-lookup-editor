import {
  isValidLookupPath,
  isEditablePath,
  backupDir,
  backupPath,
  metaPath,
  originalPathFromBackup,
} from '../paths';

describe('isValidLookupPath', () => {
  it('accepts valid paths', () => {
    expect(isValidLookupPath('/lookups/teams/owners')).toBe(true);
    expect(isValidLookupPath('/lookups/a_b-c.d/x1')).toBe(true);
  });
  it('rejects invalid paths', () => {
    expect(isValidLookupPath('/lookups/a/')).toBe(false);
    expect(isValidLookupPath('/lookups')).toBe(false);
    expect(isValidLookupPath('/lookups/a b')).toBe(false);
    expect(isValidLookupPath('/other/a/b')).toBe(false);
    expect(isValidLookupPath('/lookups//a')).toBe(false);
    expect(isValidLookupPath('/lookups/_/a')).toBe(false);
    expect(isValidLookupPath('/lookups/a/' + 'x'.repeat(500))).toBe(false);
  });
  it('enforces the 500 char limit exactly', () => {
    const base = '/lookups/';
    expect(isValidLookupPath(base + 'x'.repeat(500 - base.length))).toBe(true);
    expect(isValidLookupPath(base + 'x'.repeat(501 - base.length))).toBe(false);
  });
});

describe('isEditablePath', () => {
  it('accepts normal lookups', () => {
    expect(isEditablePath('/lookups/teams/owners')).toBe(true);
  });
  it('rejects backups and the reserved /lookups/dt/ prefix', () => {
    expect(isEditablePath('/lookups/_lookup_editor_backups/x/y')).toBe(false);
    expect(isEditablePath('/lookups/dt/feeds/x')).toBe(false);
    expect(isEditablePath('/lookups/dt')).toBe(false);
  });
  it('allows a dt segment deeper than the root', () => {
    expect(isEditablePath('/lookups/teams/dt')).toBe(true);
    expect(isEditablePath('/lookups/a/dt/x')).toBe(true);
  });
  it('rejects _meta and backup-stamp segments', () => {
    expect(isEditablePath('/lookups/teams/_meta')).toBe(false);
    expect(isEditablePath('/lookups/_meta/x')).toBe(false);
    expect(isEditablePath('/lookups/teams/b20261216T101500123Z')).toBe(false);
    expect(isEditablePath('/lookups/b20261216T101500123Z/x')).toBe(false);
    expect(isEditablePath('/lookups/teams/b2026')).toBe(true);
  });
  it('rejects invalid paths', () => {
    expect(isEditablePath('/lookups/a/')).toBe(false);
  });
});

describe('backup paths', () => {
  const p = '/lookups/teams/owners';
  it('builds backup dir, backup path and meta path', () => {
    expect(backupDir(p)).toBe('/lookups/_lookup_editor_backups/teams/owners');
    expect(backupPath(p, new Date('2026-12-16T10:15:00.123Z'))).toBe(
      '/lookups/_lookup_editor_backups/teams/owners/b20261216T101500123Z',
    );
    expect(metaPath(p)).toBe('/lookups/_lookup_editor_backups/teams/owners/_meta');
  });
  it('inverts backup and meta paths', () => {
    expect(originalPathFromBackup(backupPath(p, new Date('2026-12-16T10:15:00.123Z')))).toBe(p);
    expect(originalPathFromBackup(metaPath(p))).toBe(p);
  });
  it('returns null for non-backup paths', () => {
    expect(originalPathFromBackup('/lookups/teams/owners')).toBeNull();
    expect(originalPathFromBackup('/lookups/_lookup_editor_backups/teams/owners/other')).toBeNull();
  });
});
