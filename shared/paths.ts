const ROOT = '/lookups';
const BACKUP_ROOT = '/lookups/_lookup_editor_backups';
const MAX_PATH = 500;
const BACKUP_NAME = /^b\d{8}T\d{9}Z$/;

export function isValidLookupPath(p: string): boolean {
  if (typeof p !== 'string' || p.length > MAX_PATH) return false;
  if (!/^[a-zA-Z0-9\-_./]+$/.test(p)) return false;
  if (!p.startsWith(ROOT)) return false;
  if (!/[a-zA-Z0-9]$/.test(p)) return false;
  const parts = p.split('/'); // first element is '' (leading slash)
  if (parts.length < 3) return false; // at least 2 slashes
  return parts.slice(1).every((s) => /[a-zA-Z0-9]/.test(s));
}

const DT_ROOT = '/lookups/dt';

/**
 * A lookup the app may edit: not the backup tree, not the Dynatrace-reserved /lookups/dt/ prefix,
 * and no segment that the backup tree uses for its own files (`_meta`, backup stamps), so a lookup's
 * backup folder can never collide with another lookup's _meta or backups.
 */
export function isEditablePath(p: string): boolean {
  if (!isValidLookupPath(p) || !p.startsWith(ROOT + '/')) return false;
  if (p === BACKUP_ROOT || p.startsWith(BACKUP_ROOT + '/')) return false;
  if (p === DT_ROOT || p.startsWith(DT_ROOT + '/')) return false;
  return !p.split('/').some((s) => s === '_meta' || BACKUP_NAME.test(s));
}

function rest(path: string): string {
  return path.slice(ROOT.length + 1);
}

export function backupDir(path: string): string {
  return `${BACKUP_ROOT}/${rest(path)}`;
}

const pad = (n: number, w: number) => String(n).padStart(w, '0');

export function backupPath(path: string, at: Date): string {
  const stamp =
    `${pad(at.getUTCFullYear(), 4)}${pad(at.getUTCMonth() + 1, 2)}${pad(at.getUTCDate(), 2)}` +
    `T${pad(at.getUTCHours(), 2)}${pad(at.getUTCMinutes(), 2)}${pad(at.getUTCSeconds(), 2)}${pad(at.getUTCMilliseconds(), 3)}Z`;
  return `${backupDir(path)}/b${stamp}`;
}

export function metaPath(path: string): string {
  return `${backupDir(path)}/_meta`;
}

export function originalPathFromBackup(p: string): string | null {
  if (!p.startsWith(BACKUP_ROOT + '/')) return null;
  const parts = p.slice(BACKUP_ROOT.length + 1).split('/');
  const last = parts.pop();
  if (!last || parts.length === 0) return null;
  if (last !== '_meta' && !BACKUP_NAME.test(last)) return null;
  return `${ROOT}/${parts.join('/')}`;
}
