import { ClientRequestError } from '@dynatrace-sdk/shared-errors';
import { lookupDataClient } from '@dynatrace-sdk/client-resource-store';
import { queryExecutionClient } from '@dynatrace-sdk/client-query';
import { buildParsePattern, toJsonl } from '../../../shared/serialize';
import { metaPath } from '../../../shared/paths';
import type { LookupTable } from '../../../shared/types';
import { readMeta, writeMeta } from '../meta';
import { fileInfo, listFileInfos, listFiles, loadLookup, runQuery, testPattern, uploadTable } from '../grail';

jest.mock('@dynatrace-sdk/client-resource-store', () => ({
  lookupDataClient: { upload: jest.fn(), uploadToTestPattern: jest.fn(), delete: jest.fn() },
}));
jest.mock('@dynatrace-sdk/client-query', () => ({
  isClientRequestError: jest.requireActual('@dynatrace-sdk/client-query').isClientRequestError,
  queryExecutionClient: { queryExecute: jest.fn(), queryPoll: jest.fn() },
}));

const upload = lookupDataClient.upload as unknown as jest.Mock;
const testPatternMock = lookupDataClient.uploadToTestPattern as unknown as jest.Mock;
const execute = queryExecutionClient.queryExecute as unknown as jest.Mock;
const poll = queryExecutionClient.queryPoll as unknown as jest.Mock;

const PATH = '/lookups/team/ips';
const ok = (records: unknown[], types: unknown[] = [], notifications: unknown[] = []) => ({
  state: 'SUCCEEDED',
  result: { records, types, metadata: { grail: { notifications } } },
});
const httpError = (status: number, message: string, errorType?: string) =>
  new ClientRequestError(
    'ErrorEnvelopeError',
    { status } as never,
    { error: { code: status, message, details: errorType ? { errorType } : undefined } },
    message,
  );

beforeEach(() => jest.resetAllMocks());

describe('writeMeta', () => {
  it('uploads the meta row with lookupField key, overwrite and the metaPath', async () => {
    upload.mockResolvedValue({});
    await writeMeta(PATH, {
      lookupField: 'ip',
      displayName: 'IPs',
      columns: [{ name: 'ip', type: 'string' }],
    });
    expect(upload).toHaveBeenCalledTimes(1);
    const { body } = upload.mock.calls[0][0];
    expect(body.request.filePath).toBe(metaPath(PATH));
    expect(body.request.overwrite).toBe(true);
    expect(body.request.lookupField).toBe('key');
    const text = await (body.content as Blob).text();
    const row = JSON.parse(text);
    expect(row.key).toBe('meta');
    expect(row.lookupField).toBe('ip');
    expect(row.displayName).toBe('IPs');
    expect(row.description).toBeNull();
    expect(row.deletedAt).toBeNull();
    expect(JSON.parse(row.columns)).toEqual([{ name: 'ip', type: 'string' }]);
  });
});

describe('readMeta', () => {
  it('maps the row back, null fields stay absent', async () => {
    execute.mockResolvedValueOnce(
      ok([
        {
          key: 'meta',
          lookupField: 'ip',
          displayName: 'IPs',
          description: null,
          deletedAt: null,
          columns: '[{"name":"ip","type":"string"}]',
        },
      ]),
    );
    const meta = await readMeta(PATH);
    expect(meta).toEqual({ lookupField: 'ip', displayName: 'IPs', columns: [{ name: 'ip', type: 'string' }] });
    expect('description' in meta!).toBe(false);
    expect(execute.mock.calls[0][0].body.query).toBe(`load "${metaPath(PATH)}"`);
    // one query only: no dt.system.files record count for the 1-row _meta
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('rejects a WARN/ERROR notification on the meta load', async () => {
    execute.mockResolvedValueOnce(ok([{ key: 'meta', lookupField: 'ip' }], [], [{ severity: 'ERROR', notificationType: 'X' }]));
    await expect(readMeta(PATH)).rejects.toThrow(/Incomplete result/);
  });

  it('ignores invalid columns json', async () => {
    execute.mockResolvedValueOnce(ok([{ key: 'meta', lookupField: 'ip', columns: 'not json' }]));
    expect(await readMeta(PATH)).toEqual({ lookupField: 'ip' });
  });

  it('returns null when the meta file does not exist', async () => {
    execute.mockRejectedValue(httpError(400, 'UNKNOWN_TABULAR_FILE'));
    expect(await readMeta(PATH)).toBeNull();
  });
});

describe('uploadTable', () => {
  const table: LookupTable = { columns: [{ name: 'ip', type: 'string' }, { name: 'n', type: 'long' }], rows: [{ ip: 'a', n: '1' }] };

  it('passes displayName/description and parsePattern', async () => {
    upload.mockResolvedValue({ records: 1 });
    const res = await uploadTable(PATH, table, { lookupField: 'ip', displayName: 'D', description: 'E' }, true);
    expect(res).toEqual({ records: 1 });
    const { body } = upload.mock.calls[0][0];
    expect(body.request).toEqual({
      filePath: PATH,
      lookupField: 'ip',
      parsePattern: buildParsePattern(table.columns),
      overwrite: true,
      displayName: 'D',
      description: 'E',
    });
    expect(await (body.content as Blob).text()).toBe(toJsonl(table));
  });

  it('omits displayName/description when undefined', async () => {
    upload.mockResolvedValue({});
    await uploadTable(PATH, table, { lookupField: 'ip' }, false);
    const req = upload.mock.calls[0][0].body.request;
    expect('displayName' in req).toBe(false);
    expect('description' in req).toBe(false);
    expect(req.overwrite).toBe(false);
  });
});

describe('testPattern', () => {
  it('returns numberOfRecords and types', async () => {
    testPatternMock.mockResolvedValue({ numberOfRecords: 3, types: [{ mappings: {} }] });
    const table: LookupTable = { columns: [{ name: 'a', type: 'string' }], rows: [{ a: 'x' }] };
    const r = await testPattern(table, 'a');
    expect(r).toEqual({ numberOfRecords: 3, types: [{ mappings: {} }] });
    expect(testPatternMock.mock.calls[0][0].body.request).toEqual({
      parsePattern: buildParsePattern(table.columns),
      lookupField: 'a',
    });
  });
});

describe('runQuery', () => {
  it('returns an immediate result', async () => {
    execute.mockResolvedValue(ok([{ a: 1 }], [{ mappings: {} }]));
    expect(await runQuery('fetch x')).toEqual({ records: [{ a: 1 }], types: [{ mappings: {} }], notifications: [] });
    expect(poll).not.toHaveBeenCalled();
  });

  it('polls until finished', async () => {
    execute.mockResolvedValue({ state: 'RUNNING', requestToken: 't' });
    poll.mockResolvedValueOnce({ state: 'RUNNING' }).mockResolvedValueOnce(ok([{ a: 2 }]));
    expect((await runQuery('fetch x')).records).toEqual([{ a: 2 }]);
    expect(poll).toHaveBeenCalledWith(expect.objectContaining({ requestToken: 't' }));
  });

  it('throws with the state on failure', async () => {
    execute.mockResolvedValue({ state: 'RUNNING', requestToken: 't' });
    poll.mockResolvedValue({ state: 'FAILED' });
    await expect(runQuery('fetch x')).rejects.toThrow(/FAILED/);
  });
});

describe('loadLookup', () => {
  const types = [{ mappings: { ip: { type: 'string' } } }];
  const files = (records: unknown) => ok(records === undefined ? [] : [{ name: PATH, records }]);

  it('builds a table when count matches and only INFO notifications', async () => {
    execute
      .mockResolvedValueOnce(ok([{ ip: 'a' }], types, [{ severity: 'INFO', notificationType: 'LIMIT_ADDED' }]))
      .mockResolvedValueOnce(files('1'));
    const t = await loadLookup(PATH);
    expect(t?.columns).toEqual([{ name: 'ip', type: 'string' }]);
    expect(t?.rows).toEqual([{ ip: 'a' }]);
    expect(execute.mock.calls[0][0].body.query).toBe(`load "${PATH}"`);
    expect(execute.mock.calls[1][0].body.query).toContain(`name == "${PATH}"`);
  });

  it('rejects on a WARN notification', async () => {
    execute
      .mockResolvedValueOnce(ok([{ ip: 'a' }], types, [{ severity: 'WARN', notificationType: 'RESULT_TRUNCATED' }]))
      .mockResolvedValueOnce(files('1'));
    await expect(loadLookup(PATH)).rejects.toThrow(/Incomplete result/);
  });

  it('rejects when the record count differs from dt.system.files', async () => {
    execute.mockResolvedValueOnce(ok([{ ip: 'a' }], types)).mockResolvedValueOnce(files('5'));
    await expect(loadLookup(PATH)).rejects.toThrow(/expected 5/);
  });

  it.each([null, ''])('treats records %p in dt.system.files as unknown (severity check only)', async (records) => {
    execute.mockResolvedValueOnce(ok([{ ip: 'a' }], types)).mockResolvedValueOnce(files(records));
    expect((await loadLookup(PATH))?.rows).toHaveLength(1);
  });

  it('accepts when dt.system.files has no row (severity check only)', async () => {
    execute.mockResolvedValueOnce(ok([{ ip: 'a' }], types)).mockResolvedValueOnce(files(undefined));
    expect((await loadLookup(PATH))?.rows).toHaveLength(1);
  });

  it('returns null for the real UNKNOWN_TABULAR_FILE 400', async () => {
    execute.mockRejectedValue(httpError(400, 'UNKNOWN_TABULAR_FILE', 'UNKNOWN_TABULAR_FILE'));
    expect(await loadLookup(PATH)).toBeNull();
  });

  it('rethrows another 400', async () => {
    execute.mockRejectedValue(httpError(400, 'SYNTAX_ERROR', 'SYNTAX_ERROR'));
    await expect(loadLookup(PATH)).rejects.toThrow('SYNTAX_ERROR');
  });

  it('rethrows other errors', async () => {
    execute.mockRejectedValue(new Error('boom'));
    await expect(loadLookup(PATH)).rejects.toThrow('boom');
  });

  it('rejects invalid paths before querying', async () => {
    await expect(loadLookup('/lookups/a"b')).rejects.toThrow();
    expect(execute).not.toHaveBeenCalled();
  });
});

describe('fileInfo', () => {
  it('returns the exact file with lookup field, records and modified timestamp', async () => {
    execute.mockResolvedValue(
      ok([{ name: PATH, lookup_field: 'ip', records: '3', 'modified.timestamp': '2026-12-16T10:15:00.718123456Z' }]),
    );
    expect(await fileInfo(PATH)).toEqual({
      path: PATH,
      displayName: null,
      description: null,
      lookupField: 'ip',
      records: 3,
      modified: '2026-12-16T10:15:00.718123456Z',
    });
    const q = execute.mock.calls[0][0].body.query as string;
    expect(q).toContain(`name == "${PATH}"`);
    expect(q).toContain('modified.timestamp');
  });

  it('returns null when the file is not listed', async () => {
    execute.mockResolvedValue(ok([]));
    expect(await fileInfo(PATH)).toBeNull();
  });

  it('rejects invalid paths before querying', async () => {
    await expect(fileInfo('/lookups/a"b')).rejects.toThrow();
    expect(execute).not.toHaveBeenCalled();
  });
});

describe('listFiles / listFileInfos', () => {
  it('lists paths filtered by prefix', async () => {
    execute.mockResolvedValue(ok([{ name: '/lookups/a/b' }, { name: '/lookups/a/c' }]));
    expect(await listFiles('/lookups/a/')).toEqual(['/lookups/a/b', '/lookups/a/c']);
    expect(execute.mock.calls[0][0].body.query).toContain('startsWith(name, "/lookups/a/")');
  });

  it('maps infos and parses records', async () => {
    execute.mockResolvedValue(
      ok([
        { name: '/lookups/a/b', display_name: 'B', description: null, lookup_field: 'k', records: '42' },
        { name: '/lookups/a/c' },
      ]),
    );
    expect(await listFileInfos('/lookups/')).toEqual([
      { path: '/lookups/a/b', displayName: 'B', description: null, lookupField: 'k', records: 42 },
      { path: '/lookups/a/c', displayName: null, description: null, lookupField: null, records: null },
    ]);
  });

  it('rejects a prefix with quotes', async () => {
    await expect(listFiles('/lookups/"x')).rejects.toThrow();
  });
});
