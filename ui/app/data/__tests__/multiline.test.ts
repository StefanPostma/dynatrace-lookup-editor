import { cellKey, hasChanges, modelFromTable } from '../editorModel';
import { inputDraft, type Drafts } from '../cellDrafts';
import { commitText, dialogResult, isInlineEditable, isMultiline, multilinePreview } from '../multiline';

describe('isMultiline', () => {
  it('detects \\n and \\r in strings only', () => {
    expect(isMultiline('a\nb')).toBe(true);
    expect(isMultiline('a\rb')).toBe(true);
    expect(isMultiline('a\r\nb')).toBe(true);
    expect(isMultiline('a b')).toBe(false);
    expect(isMultiline(null)).toBe(false);
    expect(isMultiline(undefined)).toBe(false);
    expect(isMultiline(5)).toBe(false);
  });
});

describe('isInlineEditable', () => {
  it('string cells with a line break are not editable inline; other cells are', () => {
    expect(isInlineEditable('string', 'a\nb')).toBe(false);
    expect(isInlineEditable('string', 'ab')).toBe(true);
    expect(isInlineEditable('string', null)).toBe(true);
    expect(isInlineEditable('long', '5')).toBe(true);
  });
});

describe('multilinePreview', () => {
  it('shows each line break (\\r\\n, \\r, \\n) as one marker', () => {
    expect(multilinePreview('a,"b"\nc é')).toBe('a,"b"⏎c é');
    expect(multilinePreview('a\r\nb\rc')).toBe('a⏎b⏎c');
  });

  it('truncates long values with an ellipsis', () => {
    const p = multilinePreview('x'.repeat(100) + '\ny', 20);
    expect(p).toBe('x'.repeat(19) + '…');
    expect(p.length).toBe(20);
  });
});

describe('commitText (multi-line editor)', () => {
  const table = { columns: [{ name: 's', type: 'string' as const }], rows: [{ s: 'a\nb' }] };

  it('stores the exact text, line breaks included', () => {
    const m = modelFromTable(table);
    const r = commitText(m, new Map(), 'r0', 's', 'x\r\ny\n');
    expect(r.model.rows[0].values.s).toBe('x\r\ny\n');
    expect(hasChanges(m, r.model)).toBe(true);
  });

  it('saving the unchanged text is no change', () => {
    const m = modelFromTable(table);
    const r = commitText(m, new Map(), 'r0', 's', 'a\nb');
    expect(r.model).toBe(m);
    expect(hasChanges(m, r.model)).toBe(false);
  });

  it('replaces a pending single-line draft of that cell', () => {
    const m = modelFromTable({ columns: table.columns, rows: [{ s: 'a' }] });
    const d: Drafts = inputDraft(new Map(), 'r0', m.columns[0], 'typed');
    const r = commitText(m, d, 'r0', 's', 'p\nq');
    expect(r.drafts.has(cellKey('r0', 's'))).toBe(false);
    expect(r.model.rows[0].values.s).toBe('p\nq');
  });

  it('refuses non-string columns', () => {
    const m = modelFromTable({ columns: [{ name: 'n', type: 'long' }], rows: [{ n: '1' }] });
    expect(() => commitText(m, new Map(), 'r0', 'n', '2')).toThrow(/string/);
  });
});

describe('dialogResult (textarea line-ending normalization)', () => {
  it('keeps the original value when the user did not change it (textarea turns \\r\\n into \\n)', () => {
    expect(dialogResult('a\r\nb\rc', 'a\nb\nc')).toBe('a\r\nb\rc');
  });

  it('returns the edited text otherwise', () => {
    expect(dialogResult('a\r\nb', 'a\nbX')).toBe('a\nbX');
    expect(dialogResult(null, 'p\nq')).toBe('p\nq');
  });

  it('null stays null when the dialog is saved empty without edits', () => {
    expect(dialogResult(null, '')).toBeNull();
  });
});
