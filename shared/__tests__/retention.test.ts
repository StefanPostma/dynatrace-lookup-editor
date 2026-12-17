import { backupsToPrune, isOrphanExpired } from '../retention';
import { backupPath } from '../paths';

const mk = (n: number) =>
  Array.from({ length: n }, (_, i) => backupPath('/lookups/a/b', new Date(Date.UTC(2026, 0, 1, 0, 0, i))));

describe('backupsToPrune', () => {
  it('returns the 2 oldest of 12, regardless of input order', () => {
    const all = mk(12);
    const shuffled = [...all].reverse();
    expect(backupsToPrune(shuffled).sort()).toEqual([all[0], all[1]]);
  });
  it('returns oldest first', () => {
    const all = mk(12);
    expect(backupsToPrune([...all].reverse())).toEqual([all[0], all[1]]);
  });
  it('returns [] for 10', () => {
    expect(backupsToPrune(mk(10))).toEqual([]);
  });
  it('ignores _meta and unrelated names: never counted, never returned', () => {
    const all = mk(11);
    const dir = all[0].slice(0, all[0].lastIndexOf('/'));
    const input = [`${dir}/_meta`, `${dir}/notes`, `${dir}/xb20260101T000000000Z`, ...all];
    expect(backupsToPrune(input)).toEqual([all[0]]);
    expect(backupsToPrune([`${dir}/_meta`, ...mk(10)])).toEqual([]);
  });
  it('honours keep', () => {
    expect(backupsToPrune(mk(5), 3)).toHaveLength(2);
  });
});

describe('isOrphanExpired', () => {
  const now = new Date('2026-12-16T12:00:00.000Z');
  const ago = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
  it('true after 31 days', () => expect(isOrphanExpired({ lookupField: 'k', deletedAt: ago(31) }, now)).toBe(true));
  it('false after 29 days', () => expect(isOrphanExpired({ lookupField: 'k', deletedAt: ago(29) }, now)).toBe(false));
  it('false without deletedAt', () => expect(isOrphanExpired({ lookupField: 'k' }, now)).toBe(false));
  it('false on unparsable deletedAt', () => expect(isOrphanExpired({ lookupField: 'k', deletedAt: 'x' }, now)).toBe(false));
});

describe('backupsToPrune with future stamps', () => {
  const now = new Date(Date.UTC(2026, 0, 1, 0, 1, 0));
  it('ignores backups stamped more than 5 minutes after now: not counted, not returned', () => {
    const real = mk(10);
    const future = [backupPath('/lookups/a/b', new Date(Date.UTC(2030, 0, 1))), backupPath('/lookups/a/b', new Date(Date.UTC(2099, 0, 1)))];
    expect(backupsToPrune([...future, ...real], 10, now)).toEqual([]);
    expect(backupsToPrune([...future, ...mk(11)], 10, now)).toEqual([mk(11)[0]]);
  });
  it('allows a few minutes of clock skew', () => {
    const soon = backupPath('/lookups/a/b', new Date(now.getTime() + 4 * 60_000));
    expect(backupsToPrune([soon, ...mk(10)], 10, now)).toEqual([mk(10)[0]]);
  });
});
