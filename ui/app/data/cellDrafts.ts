import type { Column } from '../../../shared/types';
import { validateCell } from '../../../shared/validate';
import { cellKey, setCell, type EditorModel } from './editorModel';

/**
 * The raw text of a cell being edited. The input always shows this text, so partial input such
 * as "1." or "-0" is not rewritten while typing. `error` is null when the text is a valid value.
 * The normalized value reaches the model only on commit (blur, Enter, or Save).
 */
export interface CellDraft {
  text: string;
  error: string | null;
}

export type Drafts = Map<string, CellDraft>;

const SEP = '\u0000';

function splitKey(key: string): { rowId: string; column: string } {
  const i = key.indexOf(SEP);
  return { rowId: key.slice(0, i), column: key.slice(i + 1) };
}

/** Records a keystroke: stores the text and whether it is valid for the column type. */
export function inputDraft(drafts: Drafts, rowId: string, column: Column, text: string): Drafts {
  const res = validateCell(column.type, text);
  return new Map(drafts).set(cellKey(rowId, column.name), { text, error: res.ok ? null : res.error });
}

/** Escape: forget the draft, the cell shows the model value again. */
export function cancelDraft(drafts: Drafts, rowId: string, column: string): Drafts {
  const key = cellKey(rowId, column);
  if (!drafts.has(key)) return drafts;
  const next = new Map(drafts);
  next.delete(key);
  return next;
}

/**
 * Commits one draft when its text is valid for the column's current type. Invalid drafts are
 * kept unchanged; drafts of rows or columns that no longer exist are dropped.
 */
export function commitDraft(
  model: EditorModel,
  drafts: Drafts,
  rowId: string,
  column: string,
): { model: EditorModel; drafts: Drafts } {
  const key = cellKey(rowId, column);
  const draft = drafts.get(key);
  if (!draft) return { model, drafts };
  const col = model.columns.find((c) => c.name === column);
  const rowExists = model.rows.some((r) => r.id === rowId);
  if (!col || !rowExists) return { model, drafts: cancelDraft(drafts, rowId, column) };
  const res = validateCell(col.type, draft.text);
  if (!res.ok) {
    if (draft.error === res.error) return { model, drafts };
    return { model, drafts: new Map(drafts).set(key, { text: draft.text, error: res.error }) };
  }
  const row = model.rows.find((r) => r.id === rowId)!;
  const next = row.values[column] === res.value ? model : setCell(model, rowId, column, res.value);
  return { model: next, drafts: cancelDraft(drafts, rowId, column) };
}

/** Save: commits every valid draft; what remains in `drafts` is invalid and blocks saving. */
export function commitAll(model: EditorModel, drafts: Drafts): { model: EditorModel; drafts: Drafts } {
  let state = { model, drafts };
  for (const key of drafts.keys()) {
    const { rowId, column } = splitKey(key);
    state = commitDraft(state.model, state.drafts, rowId, column);
  }
  return state;
}

export function invalidDraftCount(drafts: Drafts): number {
  let n = 0;
  for (const d of drafts.values()) if (d.error !== null) n++;
  return n;
}

/** Column rename: pending drafts follow the column. */
export function renameDraftColumn(drafts: Drafts, from: string, to: string): Drafts {
  const suffix = SEP + from;
  if (![...drafts.keys()].some((k) => k.endsWith(suffix))) return drafts;
  return new Map(
    [...drafts].map(([k, v]) => {
      if (!k.endsWith(suffix)) return [k, v];
      return [cellKey(splitKey(k).rowId, to), v];
    }),
  );
}
