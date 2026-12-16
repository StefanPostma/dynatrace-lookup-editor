import type { Cell, ColumnType } from '../../../shared/types';
import { cancelDraft, type Drafts } from './cellDrafts';
import { setCell, type EditorModel } from './editorModel';

const LINE_BREAK = /\r\n|\r|\n/g;
export const LINE_BREAK_MARKER = '⏎';

export function isMultiline(value: Cell | undefined): boolean {
  return typeof value === 'string' && /[\r\n]/.test(value);
}

/**
 * A single-line <input> drops line breaks, so string values containing one are shown read-only
 * and edited in the multi-line dialog instead.
 */
export function isInlineEditable(type: ColumnType, value: Cell | undefined): boolean {
  return !(type === 'string' && isMultiline(value));
}

/** Inline display of a multi-line value: each line break as one marker, truncated to `max` characters. */
export function multilinePreview(value: string, max = 80): string {
  const flat = value.replace(LINE_BREAK, LINE_BREAK_MARKER);
  return flat.length > max ? flat.slice(0, max - 1) + '…' : flat;
}

/** Commits the exact text (or null) from the multi-line dialog; any single-line draft of that cell is discarded. */
export function commitText(
  model: EditorModel,
  drafts: Drafts,
  rowId: string,
  column: string,
  text: string | null,
): { model: EditorModel; drafts: Drafts } {
  const col = model.columns.find((c) => c.name === column);
  if (!col || col.type !== 'string') throw new Error(`Column "${column}" is not a string column`);
  const row = model.rows.find((r) => r.id === rowId);
  const next = !row || row.values[column] === text ? model : setCell(model, rowId, column, text);
  return { model: next, drafts: cancelDraft(drafts, rowId, column) };
}

/**
 * The value to commit from the dialog. A textarea reports every line break as \n, so when the text
 * equals the original with normalized line breaks the user changed nothing and the original value
 * (including \r\n or \r) is kept. A null cell saved empty stays null.
 */
export function dialogResult(original: Cell | undefined, text: string): string | null {
  if (original === null || original === undefined) return text === '' ? null : text;
  const shown = String(original).replace(/\r\n|\r/g, '\n');
  return text === shown ? String(original) : text;
}
