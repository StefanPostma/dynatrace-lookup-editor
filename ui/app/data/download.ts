/** Starts a browser download of text content. */
export function downloadText(fileName: string, text: string, mime = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** File name for a lookup export: last path segment plus .csv. */
export function csvFileName(path: string): string {
  const last = path.split('/').filter(Boolean).pop() ?? 'lookup';
  return `${last}.csv`;
}
