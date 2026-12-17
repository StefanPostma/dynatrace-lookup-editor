import { parseCsv, toCsv } from '../csv';

describe('parseCsv', () => {
  it('parses header and rows as strings', () => {
    const r = parseCsv('a,b\n1,2\n');
    expect(r.columns).toEqual([{ name: 'a', type: 'string' }, { name: 'b', type: 'string' }]);
    expect(r.rows).toEqual([{ a: '1', b: '2' }]);
  });
  it('handles quoted comma, escaped quote, embedded newline', () => {
    const r = parseCsv('a,b\n"x,y","he said ""hi"""\n"l1\nl2",z');
    expect(r.rows).toEqual([{ a: 'x,y', b: 'he said "hi"' }, { a: 'l1\nl2', b: 'z' }]);
  });
  it('handles CRLF and strips BOM', () => {
    const r = parseCsv('\uFEFFa,b\r\n1,2\r\n3,4\r\n');
    expect(r.columns.map((c) => c.name)).toEqual(['a', 'b']);
    expect(r.rows).toEqual([{ a: '1', b: '2' }, { a: '3', b: '4' }]);
  });
  it('distinguishes unquoted empty (null) from quoted empty (empty string)', () => {
    expect(parseCsv('a,b,c\n,"",x').rows).toEqual([{ a: null, b: '', c: 'x' }]);
  });
  it('rejects duplicate header names and ragged rows', () => {
    expect(() => parseCsv('a,a\n1,2')).toThrow();
    expect(() => parseCsv('a,b\n1')).toThrow();
  });
  it('rejects unterminated quote and empty input', () => {
    expect(() => parseCsv('a\n"x')).toThrow();
    expect(() => parseCsv('')).toThrow();
  });
});

describe('toCsv', () => {
  it('writes null as empty field and empty string as ""', () => {
    const out = toCsv({
      columns: [{ name: 'a', type: 'string' }, { name: 'b', type: 'string' }],
      rows: [{ a: null, b: '' }],
    });
    expect(out).toBe('a,b\r\n,""\r\n');
  });
  it('round-trips', () => {
    const x = 'a,b\r\n"x,y","q""r"\r\n"l1\nl2",z\r\n';
    expect(toCsv(parseCsv(x))).toBe(x);
  });
  it('round-trips empty string and null', () => {
    const t = { columns: [{ name: 'a', type: 'string' as const }, { name: 'b', type: 'string' as const }], rows: [{ a: '', b: null }, { a: 'x', b: '' }] };
    expect(parseCsv(toCsv(t)).rows).toEqual(t.rows);
  });
  it('formats numbers and booleans', () => {
    const out = toCsv({ columns: [{ name: 'n', type: 'double' }, { name: 'b', type: 'boolean' }], rows: [{ n: 1.5, b: true }] });
    expect(out).toBe('n,b\r\n1.5,true\r\n');
  });
});

describe('formula neutralization', () => {
  const t = (vals: (string | number | null)[]) => ({
    columns: [{ name: 'v', type: 'string' as const }],
    rows: vals.map((v) => ({ v })),
  });
  it('prefixes an apostrophe to text a spreadsheet would run as a formula', () => {
    const out = toCsv(t(['=1+1', '+cmd', '-2', '@SUM(A1)', '\tx', "'=x", 'ok', 'a=b']));
    expect(out.split('\r\n').slice(1, 9)).toEqual(["'=1+1", "'+cmd", "'-2", "'@SUM(A1)", "'\tx", "''=x", 'ok', 'a=b']);
  });
  it('quotes a neutralized carriage return as usual', () => {
    expect(toCsv(t(['\rx'])).split('\r\n')[1]).toBe(`"'\rx"`);
  });
  it('leaves numbers alone', () => {
    const out = toCsv({ columns: [{ name: 'n', type: 'double' }], rows: [{ n: -5 }] });
    expect(out).toBe('n\r\n-5\r\n');
  });
  it('round-trips through parseCsv unchanged', () => {
    const vals = ['=1+1', '+cmd', '-2', '@x', '\tx', '\rx', "'=x", "''+y", "'plain", 'ok', '', null];
    expect(parseCsv(toCsv(t(vals))).rows.map((r) => r.v)).toEqual(vals);
  });
  it('an apostrophe before ordinary text is kept on import', () => {
    expect(parseCsv("v\r\n'plain\r\n").rows[0].v).toBe("'plain");
  });
});
