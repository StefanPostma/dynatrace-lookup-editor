import type { Column, LookupTable, Row } from './types';

/**
 * RFC 4180 parser. All columns are `string`.
 * An unquoted empty field is null, a quoted empty field ("") is the empty string,
 * so toCsv(parseCsv(x)) keeps the null / '' distinction.
 */
export function parseCsv(text: string): { columns: Column[]; rows: Row[] } {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  type Field = string | null;
  const records: Field[][] = [];
  let record: Field[] = [];
  let field = '';
  let quoted = false; // current field was quoted
  let inQuotes = false;
  let i = 0;
  let pending = false; // anything seen since last record end

  const endField = () => {
    record.push(!quoted && field === '' ? null : field);
    field = '';
    quoted = false;
  };
  const endRecord = () => {
    endField();
    records.push(record);
    record = [];
    pending = false;
  };

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
      } else {
        field += ch;
      }
      i++;
      continue;
    }
    pending = true;
    if (ch === '"' && field === '' && !quoted) {
      inQuotes = true;
      quoted = true;
    } else if (ch === ',') {
      endField();
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      endRecord();
    } else {
      if (quoted) throw new Error('Invalid CSV: unexpected character after closing quote');
      field += ch;
    }
    i++;
  }
  if (inQuotes) throw new Error('Invalid CSV: unterminated quoted field');
  if (pending) endRecord();

  if (records.length === 0) throw new Error('Invalid CSV: no header row');
  const header = records[0].map((h) => h ?? '');
  if (new Set(header).size !== header.length) throw new Error('Invalid CSV: duplicate column names in header');
  const columns: Column[] = header.map((name) => ({ name, type: 'string' }));
  const rows: Row[] = records.slice(1).map((r, idx) => {
    if (r.length !== header.length) {
      throw new Error(`Invalid CSV: row ${idx + 2} has ${r.length} fields, expected ${header.length}`);
    }
    const row: Row = {};
    header.forEach((h, j) => {
      row[h] = r[j];
    });
    return row;
  });
  return { columns, rows };
}

function field(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (s === '' || /[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** CRLF line endings; null -> empty field, '' -> "". */
export function toCsv(table: LookupTable): string {
  const lines = [table.columns.map((c) => field(c.name)).join(',')];
  for (const r of table.rows) lines.push(table.columns.map((c) => field(r[c.name])).join(','));
  return lines.join('\r\n') + '\r\n';
}
