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

  it('rejects invalid and non-editable paths on the path field', () => {
    const invalid = validateNewLookup({ path: '/lookups/x"', columns: cols, lookupField: 'ip' });
    expect(invalid).toHaveLength(1);
    expect(invalid[0].field).toBe('path');
    expect(invalid[0].message).toMatch(/path/i);
    for (const path of ['/lookups/dt/x', '/lookups/_lookup_editor_backups/a']) {
      const errors = validateNewLookup({ path, columns: cols, lookupField: 'ip' });
      expect(errors).toEqual([{ field: 'path', message: expect.stringMatching(/cannot be edited/) }]);
    }
  });

  it('needs columns, reported on the columns field', () => {
    expect(validateNewLookup({ path: '/lookups/a/b', columns: [], lookupField: '' })).toEqual([
      { field: 'columns', message: 'Add at least one column' },
    ]);
  });

  it('needs a key column among the columns, reported on the key field', () => {
    expect(validateNewLookup({ path: '/lookups/a/b', columns: cols, lookupField: 'x' })).toEqual([
      { field: 'key', message: 'The key column must be one of the columns' },
    ]);
  });
});
