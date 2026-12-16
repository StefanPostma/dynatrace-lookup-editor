import { lookupDataClient } from '@dynatrace-sdk/client-resource-store';
import type { ResourceUploadResponse } from '@dynatrace-sdk/client-resource-store';
import type { Binary } from '@dynatrace-sdk/http-client';
import { assertCompleteResult } from '../../shared/complete';
import { fileInfoFromRecord, isUnknownFileError, runQuery, type FileInfo, type QueryOutput } from '../../shared/query';
import { isValidLookupPath } from '../../shared/paths';
import { buildParsePattern, tableFromQueryResult, toJsonl } from '../../shared/serialize';
import type { LookupMeta, LookupTable, QueryTypeBucket } from '../../shared/types';

export { isUnknownFileError, runQuery, type FileInfo };

const PREFIX_CHARS = /^[a-zA-Z0-9\-_./]*$/;

function assertPath(path: string): void {
  if (!isValidLookupPath(path)) throw new Error(`Invalid lookup path: ${path}`);
}

function assertPrefix(prefix: string): void {
  if (typeof prefix !== 'string' || prefix.length > 500 || !PREFIX_CHARS.test(prefix) || !prefix.startsWith('/lookups')) {
    throw new Error(`Invalid lookup prefix: ${String(prefix)}`);
  }
}

// The SDK types `content` as Binary; a Blob is accepted at runtime (verified on the tenant).
function textContent(text: string): Binary {
  return new Blob([text], { type: 'text/plain' }) as unknown as Binary;
}

/** FileInfo plus the last modification time (ns precision, as returned by Grail). */
export interface FileState extends FileInfo {
  modified: string | null;
}

/** The dt.system.files entry of exactly `path`, or null when it is not listed. */
export async function fileInfo(path: string): Promise<FileState | null> {
  assertPath(path);
  const { records } = await runQuery(
    `fetch dt.system.files | filter name == "${path}" | fields name, display_name, description, lookup_field, records, modified.timestamp | limit 1`,
  );
  const r = records[0] as Record<string, unknown> | undefined;
  if (!r) return null;
  const nested = r.modified as { timestamp?: unknown } | null | undefined;
  const m = r['modified.timestamp'] ?? nested?.timestamp;
  const modified = typeof m === 'string' && m !== '' ? m : typeof m === 'number' ? String(m) : null;
  return { ...fileInfoFromRecord(r), modified };
}

async function loadRaw(path: string): Promise<QueryOutput | null> {
  try {
    return await runQuery(`load "${path}"`);
  } catch (e) {
    if (isUnknownFileError(e)) return null;
    throw e;
  }
}

/** Loads a lookup and checks it is complete against the record count in dt.system.files (unknown count: severity only). */
export async function loadLookup(path: string): Promise<LookupTable | null> {
  assertPath(path);
  const loaded = await loadRaw(path);
  if (loaded === null) return null;
  assertCompleteResult(loaded.records.length, loaded.notifications, (await fileInfo(path))?.records ?? null);
  return tableFromQueryResult(loaded.records, loaded.types);
}

/** Loads a small app-owned file (the 1-row _meta) with only the severity check: no extra record-count query. */
export async function loadSmall(path: string): Promise<LookupTable | null> {
  assertPath(path);
  const loaded = await loadRaw(path);
  if (loaded === null) return null;
  assertCompleteResult(loaded.records.length, loaded.notifications, null);
  return tableFromQueryResult(loaded.records, loaded.types);
}

export async function listFileInfos(prefix: string): Promise<FileInfo[]> {
  assertPrefix(prefix);
  const { records } = await runQuery(
    `fetch dt.system.files | filter startsWith(name, "${prefix}") | fields name, display_name, description, lookup_field, records`,
  );
  return (records as Record<string, unknown>[]).map((r) => fileInfoFromRecord(r));
}

export async function listFiles(prefix: string): Promise<string[]> {
  return (await listFileInfos(prefix)).map((f) => f.path);
}

export async function uploadJsonl(
  path: string,
  jsonl: string,
  columns: LookupTable['columns'],
  lookupField: string,
  overwrite: boolean,
  extra: { displayName?: string; description?: string } = {},
): Promise<ResourceUploadResponse> {
  const request: {
    filePath: string;
    lookupField: string;
    parsePattern: string;
    overwrite: boolean;
    displayName?: string;
    description?: string;
  } = { filePath: path, lookupField, parsePattern: buildParsePattern(columns), overwrite };
  if (extra.displayName !== undefined) request.displayName = extra.displayName;
  if (extra.description !== undefined) request.description = extra.description;
  return lookupDataClient.upload({ body: { content: textContent(jsonl), request } });
}

export async function uploadTable(
  path: string,
  table: LookupTable,
  meta: LookupMeta,
  overwrite: boolean,
): Promise<ResourceUploadResponse> {
  assertPath(path);
  return uploadJsonl(path, toJsonl(table), table.columns, meta.lookupField, overwrite, {
    displayName: meta.displayName,
    description: meta.description,
  });
}

export async function testPattern(
  table: LookupTable,
  lookupField: string,
): Promise<{ numberOfRecords: number; types: QueryTypeBucket[] }> {
  const res = await lookupDataClient.uploadToTestPattern({
    body: {
      content: textContent(toJsonl(table)),
      request: { parsePattern: buildParsePattern(table.columns), lookupField },
    },
  });
  return { numberOfRecords: res.numberOfRecords ?? 0, types: (res.types ?? []) as unknown as QueryTypeBucket[] };
}
