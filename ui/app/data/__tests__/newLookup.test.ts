import { parseColumnSpec, validateNewLookup } from '../newLookup';

describe('parseColumnSpec', () => {
  it('parses names with optional types, default string', () => {
    expect(parseColumnSpec('ip, port:long ,active:boolean')).toEqual([
      { name: 'ip', type: 'string' },
      { name: 'port', type: 'long' },
      { name: 'active', type: 'boolean' },
    ]);
  });

  it('ignores empty entries', () => {
    expect(parseColumnSpec('a,,b,')).toEqual([
      { name: 'a', type: 'string' },
      { name: 'b', type: 'string' },
    ]);
  });

  it('rejects unknown types, invalid and duplicate names', () => {
    expect(() => parseColumnSpec('a:int')).toThrow(/Unknown type "int"/);
    expect(() => parseColumnSpec('a-b')).toThrow(/Invalid column name "a-b"/);
    expect(() => parseColumnSpec('a,a:long')).toThrow(/Duplicate column "a"/);
  });
});

describe('validateNewLookup', () => {
  const cols = [{ name: 'ip', type: 'string' as const }];

  it('accepts a valid request', () => {
    expect(validateNewLookup({ path: '/lookups/team/ips', columns: cols, lookupField: 'ip' })).toEqual([]);
  });

  it('rejects invalid and non-editable paths', () => {
    expect(validateNewLookup({ path: '/lookups/x"', columns: cols, lookupField: 'ip' })[0]).toMatch(/path/i);
    expect(validateNewLookup({ path: '/lookups/dt/x', columns: cols, lookupField: 'ip' })[0]).toMatch(/cannot be edited/);
    expect(validateNewLookup({ path: '/lookups/_lookup_editor_backups/a', columns: cols, lookupField: 'ip' })[0]).toMatch(
      /cannot be edited/,
    );
  });

  it('needs columns and a key column among them', () => {
    expect(validateNewLookup({ path: '/lookups/a/b', columns: [], lookupField: '' })).toContain('Add at least one column');
    expect(validateNewLookup({ path: '/lookups/a/b', columns: cols, lookupField: 'x' })).toContain(
      'The key column must be one of the columns',
    );
  });
});
