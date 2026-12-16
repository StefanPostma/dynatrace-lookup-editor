import type { LookupTable } from '../../../../shared/types';
import { cellKey, modelFromTable, deleteRows, deleteColumn, hasChanges } from '../editorModel';
import { cancelDraft, commitAll, commitDraft, invalidDraftCount, inputDraft, renameDraftColumn, type Drafts } from '../cellDrafts';

const table: LookupTable = {
  columns: [
    { name: 'k', type: 'string' },
    { name: 'd', type: 'double' },
    { name: 'n', type: 'long' },
    { name: 't', type: 'timestamp' },
  ],
  rows: [{ k: 'a', d: 2, n: '5', t: '2026-01-01T00:00:00.000Z' }],
};
const base = () => modelFromTable(table);
const type = (seq: string[], column: string, drafts: Drafts = new Map()) => {
  const m = base();
  const col = m.columns.find((c) => c.name === column)!;
  let d = drafts;
  for (const text of seq) d = inputDraft(d, 'r0', col, text);
  return { m, d };
};

describe('inputDraft', () => {
  it('keeps the raw text of every keystroke, valid or not', () => {
    const { d } = type(['1', '1.'], 'd');
    expect(d.get(cellKey('r0', 'd'))).toEqual({ text: '1.', error: null });
    const bad = type(['1', '1x'], 'd').d.get(cellKey('r0', 'd'));
    expect(bad?.text).toBe('1x');
    expect(bad?.error).toMatch(/Invalid number/);
  });

  it('does not touch the model', () => {
    const { m, d } = type(['1', '1.', '1.5'], 'd');
    expect(m.rows[0].values.d).toBe(2);
    expect(d.size).toBe(1);
  });
});

describe('commitDraft', () => {
  it('"1", "1.", "1.5" commits 1.5', () => {
    const { m, d } = type(['1', '1.', '1.5'], 'd');
    const r = commitDraft(m, d, 'r0', 'd');
    expect(r.model.rows[0].values.d).toBe(1.5);
    expect(r.drafts.size).toBe(0);
  });

  it('"-0" for a long stays text until commit, then commits "0"', () => {
    const { m, d } = type(['-', '-0'], 'n');
    expect(d.get(cellKey('r0', 'n'))).toEqual({ text: '-0', error: null });
    expect(commitDraft(m, d, 'r0', 'n').model.rows[0].values.n).toBe('0');
  });

  it('a timestamp with an offset commits normalized to UTC', () => {
    const { m, d } = type(['2026-01-01T02:00:00+02:00'], 't');
    expect(commitDraft(m, d, 'r0', 't').model.rows[0].values.t).toBe('2026-01-01T00:00:00.000Z');
  });

  it('an invalid draft is kept and the model unchanged', () => {
    const { m, d } = type(['abc'], 'n');
    const r = commitDraft(m, d, 'r0', 'n');
    expect(r.model).toBe(m);
    expect(r.drafts).toBe(d);
  });

  it('committing the unchanged value leaves no change', () => {
    const { m, d } = type(['5'], 'n');
    const r = commitDraft(m, d, 'r0', 'n');
    expect(hasChanges(m, r.model)).toBe(false);
    expect(r.drafts.size).toBe(0);
  });

  it('without a draft it is a no-op', () => {
    const m = base();
    const d: Drafts = new Map();
    expect(commitDraft(m, d, 'r0', 'd')).toEqual({ model: m, drafts: d });
  });
});

describe('cancelDraft', () => {
  it('drops the draft so the cell shows the model value again', () => {
    const { d } = type(['1.'], 'd');
    expect(cancelDraft(d, 'r0', 'd').size).toBe(0);
  });
});

describe('commitAll', () => {
  it('commits every valid draft and keeps the invalid ones', () => {
    const m = base();
    let d: Drafts = new Map();
    d = inputDraft(d, 'r0', m.columns[1], '0.5');
    d = inputDraft(d, 'r0', m.columns[2], 'x');
    const r = commitAll(m, d);
    expect(r.model.rows[0].values.d).toBe(0.5);
    expect([...r.drafts.keys()]).toEqual([cellKey('r0', 'n')]);
    expect(invalidDraftCount(r.drafts)).toBe(1);
  });

  it('drops drafts of deleted rows and columns', () => {
    const m0 = base();
    let d: Drafts = new Map();
    d = inputDraft(d, 'r0', m0.columns[1], '7');
    d = inputDraft(d, 'r0', m0.columns[2], 'x');
    const r = commitAll(deleteColumn(m0, 'n'), d);
    expect(r.drafts.size).toBe(0);
    expect(r.model.rows[0].values.d).toBe(7);
    expect(commitAll(deleteRows(m0, ['r0']), d).drafts.size).toBe(0);
  });

  it('uses the current column type (a type change re-validates the text)', () => {
    const m = base();
    const d = inputDraft(new Map(), 'r0', { name: 'k', type: 'string' }, '1.5');
    expect(commitAll(m, d).model.rows[0].values.k).toBe('1.5');
  });
});

describe('renameDraftColumn', () => {
  it('moves pending drafts to the new column name', () => {
    const m = base();
    let d: Drafts = inputDraft(new Map(), 'r0', m.columns[2], 'x');
    d = inputDraft(d, 'r0', m.columns[1], '1.');
    const r = renameDraftColumn(d, 'n', 'num');
    expect([...r.keys()].sort()).toEqual([cellKey('r0', 'd'), cellKey('r0', 'num')].sort());
    expect(r.get(cellKey('r0', 'num'))?.text).toBe('x');
  });
});
