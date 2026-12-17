import { cleanupSummary } from '../cleanup';

describe('cleanupSummary', () => {
  it('says so when nothing was removed', () => {
    expect(cleanupSummary({ expired: [], removed: [], warnings: [] })).toBe('No backups were removed.');
  });
  it('counts removed files per lookup', () => {
    const res = cleanupSummary({
      expired: [
        { path: '/lookups/a/x', deletedAt: '2026-01-01T00:00:00.000Z', files: ['f1', 'f2'] },
        { path: '/lookups/a/y', deletedAt: '2026-01-01T00:00:00.000Z', files: ['f3'] },
        { path: '/lookups/a/z', deletedAt: '2026-01-01T00:00:00.000Z', files: ['f4'] },
      ],
      removed: ['f1', 'f2', 'f3'],
      warnings: [],
    });
    expect(res).toBe('Removed 3 files.\n/lookups/a/x: 2 files\n/lookups/a/y: 1 file');
  });
});
