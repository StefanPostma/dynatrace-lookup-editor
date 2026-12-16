import type { Column } from '../../../../shared/types';
import { importCsv, MAX_IMPORT_BYTES, readCsvFile } from '../importCsv';

const existing: Column[] = [
  { name: 'ip', type: 'string' },
  { name: 'port', type: 'long' },
  { name: 'seen', type: 'timestamp' },
];

describe('importCsv', () => {
  it('new columns are string, matching names keep the existing type', () => {
    const t = importCsv('ip,port,note\r\na,7,x\r\n', existing);
    expect(t.columns).toEqual([
      { name: 'ip', type: 'string' },
      { name: 'port', type: 'long' },
      { name: 'note', type: 'string' },
    ]);
    expect(t.rows).toEqual([{ ip: 'a', port: '7', note: 'x' }]);
  });

  it('normalizes typed values with validateCell and keeps nulls', () => {
    const t = importCsv('port,seen\n+5,2026-01-02T03:04:05Z\n,\n', existing);
    expect(t.rows).toEqual([
      { port: '5', seen: '2026-01-02T03:04:05.000Z' },
      { port: null, seen: null },
    ]);
  });

  it('keeps the empty string for string columns', () => {
    expect(importCsv('ip\n""\n', existing).rows).toEqual([{ ip: '' }]);
  });

  it('rejects values that do not fit an existing type, naming row and column', () => {
    expect(() => importCsv('port\nabc\n', existing)).toThrow(/row 2.*port/);
  });

  it('rejects invalid column names', () => {
    expect(() => importCsv('a-b\n1\n', existing)).toThrow(/Invalid column name "a-b"/);
  });

  it('rejects a CSV without columns', () => {
    expect(() => importCsv('', existing)).toThrow();
  });

  it('passes on csv parse errors', () => {
    expect(() => importCsv('a\n"x\n', existing)).toThrow(/unterminated/);
  });
});

describe('readCsvFile', () => {
  it('reads a file up to the limit', async () => {
    await expect(readCsvFile({ size: 3, text: async () => 'a,b' })).resolves.toBe('a,b');
  });
  it('refuses a larger file without reading it', async () => {
    const text = jest.fn(async () => '');
    await expect(readCsvFile({ size: MAX_IMPORT_BYTES + 1, text })).rejects.toThrow(/too large/);
    expect(text).not.toHaveBeenCalled();
  });
});
