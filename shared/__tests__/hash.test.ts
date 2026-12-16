import { contentHash, versionHash } from '../hash';
import { LookupTable } from '../types';

const base = (): LookupTable => ({
  columns: [
    { name: 'k', type: 'string' },
    { name: 'v', type: 'string' },
  ],
  rows: [
    { k: 'a', v: '1' },
    { k: 'b', v: '2' },
  ],
});

describe('contentHash', () => {
  it('is a sha-256 hex string', async () => {
    expect(await contentHash(base())).toMatch(/^[0-9a-f]{64}$/);
  });
  it('ignores row order', async () => {
    const t = base();
    const r = { ...t, rows: [...t.rows].reverse() };
    expect(await contentHash(r)).toBe(await contentHash(t));
  });
  it('changes when a cell changes', async () => {
    const t = base();
    t.rows[0].v = '9';
    expect(await contentHash(t)).not.toBe(await contentHash(base()));
  });
  it('changes when a column is renamed', async () => {
    const t = base();
    t.columns[1].name = 'w';
    t.rows = t.rows.map((r) => ({ k: r.k, w: r.v }));
    expect(await contentHash(t)).not.toBe(await contentHash(base()));
  });
  it('distinguishes empty string from null', async () => {
    const a = base();
    a.rows[0].v = '';
    const b = base();
    b.rows[0].v = null;
    expect(await contentHash(a)).not.toBe(await contentHash(b));
  });
});

describe('contentHash: column order', () => {
  const reordered = (): LookupTable => {
    const t = base();
    return { columns: [...t.columns].reverse(), rows: t.rows.map((r) => ({ v: r.v, k: r.k })) };
  };
  it('is independent of column order', async () => {
    expect(await contentHash(reordered())).toBe(await contentHash(base()));
  });
  it('still changes when a column is renamed (reordered table)', async () => {
    const t = reordered();
    t.columns[0].name = 'w';
    t.rows = t.rows.map((r) => ({ k: r.k, w: r.v }));
    expect(await contentHash(t)).not.toBe(await contentHash(base()));
  });
  it('still changes when a column type changes', async () => {
    const t = base();
    t.columns[1].type = 'long'; // same cell values '1' and '2', valid as long
    expect(await contentHash(t)).not.toBe(await contentHash(base()));
  });
});

describe('versionHash', () => {
  it('equals contentHash when there is no meta', async () => {
    expect(await versionHash(base(), null)).toBe(await contentHash(base()));
  });
  it('includes meta columns missing from the table (all-null columns)', async () => {
    const withExtra: LookupTable = {
      columns: [...base().columns, { name: 'x', type: 'long' }],
      rows: base().rows.map((r) => ({ ...r, x: null })),
    };
    const meta = { lookupField: 'k', columns: withExtra.columns };
    expect(await versionHash(base(), meta)).toBe(await contentHash(withExtra));
  });
});
