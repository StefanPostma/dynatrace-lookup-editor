import { isEditablePath, isValidLookupPath } from '../../../shared/paths';
import { isValidColumnName } from '../../../shared/serialize';
import type { Column, ColumnType } from '../../../shared/types';

export const COLUMN_TYPES: ColumnType[] = ['string', 'long', 'double', 'boolean', 'timestamp'];

/** Parses "ip, port:long, active:boolean" into columns; the type defaults to string. Throws on errors. */
export function parseColumnSpec(text: string): Column[] {
  const columns: Column[] = [];
  for (const part of text.split(',')) {
    const entry = part.trim();
    if (entry === '') continue;
    const [rawName, rawType] = entry.split(':').map((s) => s.trim());
    const type = (rawType ?? 'string') as ColumnType;
    if (!COLUMN_TYPES.includes(type)) throw new Error(`Unknown type "${rawType}" (use ${COLUMN_TYPES.join(', ')})`);
    if (!isValidColumnName(rawName)) throw new Error(`Invalid column name "${rawName}"`);
    if (columns.some((c) => c.name === rawName)) throw new Error(`Duplicate column "${rawName}"`);
    columns.push({ name: rawName, type });
  }
  return columns;
}

/** The input a validation error belongs to, so the UI can show it directly below that input. */
export type NewLookupField = 'path' | 'columns' | 'key';

export interface NewLookupError {
  field: NewLookupField;
  message: string;
}

export function validateNewLookup(req: { path: string; columns: Column[]; lookupField: string }): NewLookupError[] {
  const errors: NewLookupError[] = [];
  if (!isValidLookupPath(req.path)) {
    errors.push({
      field: 'path',
      message:
        'Invalid path: it must start with /lookups/, contain only letters, digits, - _ . / and end with a letter or digit',
    });
  } else if (!isEditablePath(req.path)) {
    errors.push({ field: 'path', message: 'This path cannot be edited (Dynatrace or backup location)' });
  }
  if (req.columns.length === 0) errors.push({ field: 'columns', message: 'Add at least one column' });
  else if (!req.columns.some((c) => c.name === req.lookupField))
    errors.push({ field: 'key', message: 'The key column must be one of the columns' });
  return errors;
}
