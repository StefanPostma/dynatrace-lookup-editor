import { toCsv } from '../../../../shared/csv';
import { versionHash } from '../../../../shared/hash';
import { metaPath } from '../../../../shared/paths';
import type { QueryOutput } from '../../../../shared/query';
import { loadForEditing } from '../loadLookup';

const PATH = '/lookups/team/ips';
const out = (records: unknown[], types: unknown[] = [], notifications: unknown[] = []): QueryOutput =>
  ({ records, types, notifications }) as QueryOutput;
const types = [{ indexRange: [0, 1], mappings: { ip: { type: 'string' } } }];
const missing = Object.assign(new Error('missing'), { missing: true });
const forbidden = Object.assign(new Error('forbidden'), { forbidden: true });

function runner(answers: Record<string, QueryOutput | Error>) {
  const calls: string[] = [];
  const run = (dql: string) => {
    calls.push(dql);
    const key = Object.keys(answers).find((k) => dql.includes(k));
    if (!key) return Promise.reject(new Error(`unexpected query ${dql}`));
    const a = answers[key];
    return a instanceof Error ? Promise.reject(a) : Promise.resolve(a);
  };
  return {
    run,
    calls,
    isMissing: (e: unknown) => (e as { missing?: boolean }).missing === true,
    isForbidden: (e: unknown) => (e as { forbidden?: boolean }).forbidden === true,
  };
}

describe('loadForEditing', () => {
  it('loads table, file info and meta, merges meta columns and computes versionHash', async () => {
    const r = runner({
      'dt.system.files': out([{ name: PATH, display_name: 'IPs', lookup_field: 'ip', records: '2' }]),
      [`load "${metaPath(PATH)}"`]: out([
        { key: 'meta', lookupField: 'ip', columns: '[{"name":"ip","type":"string"},{"name":"note","type":"string"}]' },
      ]),
      [`load "${PATH}"`]: out([{ ip: 'a' }, { ip: 'b' }], types),
    });
    const res = await loadForEditing(PATH, r);
    if (res.status !== 'ok') throw new Error(res.status);
    expect(res.table.columns.map((c) => c.name)).toEqual(['ip', 'note']);
    expect(res.meta).toEqual({ lookupField: 'ip', columns: expect.any(Array) });
    expect(res.file?.displayName).toBe('IPs');
    expect(res.versionHash).toBe(await versionHash({ columns: [{ name: 'ip', type: 'string' }], rows: [{ ip: 'a' }, { ip: 'b' }] }, res.meta));
    expect(res.readOnlyReason).toBeUndefined();
    expect(r.calls.find((c) => c.includes('dt.system.files'))).toContain(`name == "${PATH}"`);
    expect(r.calls.join('\n')).not.toMatch(/user\./);
  });

  it('meta missing -> null', async () => {
    const r = runner({
      'dt.system.files': out([{ name: PATH, records: '1' }]),
      [`load "${metaPath(PATH)}"`]: missing,
      [`load "${PATH}"`]: out([{ ip: 'a' }], types),
    });
    const res = await loadForEditing(PATH, r);
    expect(res.status === 'ok' && res.meta).toBeNull();
  });

  it('no permission on the backup folder -> opens read-only without meta, with the folder in the reason', async () => {
    const r = runner({
      'dt.system.files': out([{ name: PATH, lookup_field: 'ip', records: '1' }]),
      [`load "${metaPath(PATH)}"`]: forbidden,
      [`load "${PATH}"`]: out([{ ip: 'a' }], types),
    });
    const res = await loadForEditing(PATH, r);
    if (res.status !== 'ok') throw new Error(res.status);
    expect(res.meta).toBeNull();
    expect(res.table.rows).toEqual([{ ip: 'a' }]);
    expect(res.versionHash).toBeNull();
    expect(res.readOnlyReason).toContain('/lookups/_lookup_editor_backups/team/ips/');
  });

  it('no permission on the lookup itself is still an error', async () => {
    const r = runner({ 'dt.system.files': out([]), [`load "${PATH}"`]: forbidden });
    await expect(loadForEditing(PATH, r)).rejects.toThrow('forbidden');
  });

  it('lookup missing -> missing', async () => {
    const r = runner({ 'dt.system.files': out([]), [`load "${PATH}"`]: missing, [`load "${metaPath(PATH)}"`]: missing });
    expect((await loadForEditing(PATH, r)).status).toBe('missing');
  });

  it('incomplete result: read-only, no versionHash', async () => {
    const r = runner({
      'dt.system.files': out([{ name: PATH, records: '5' }]),
      [`load "${metaPath(PATH)}"`]: missing,
      [`load "${PATH}"`]: out([{ ip: 'a' }], types),
    });
    const res = await loadForEditing(PATH, r);
    if (res.status !== 'ok') throw new Error(res.status);
    expect(res.versionHash).toBeNull();
    expect(res.readOnlyReason).toMatch(/Incomplete result.*expected 5/);
  });

  it('WARN notification: read-only, no versionHash', async () => {
    const r = runner({
      'dt.system.files': out([{ name: PATH, records: '1' }]),
      [`load "${metaPath(PATH)}"`]: missing,
      [`load "${PATH}"`]: out([{ ip: 'a' }], types, [{ severity: 'WARN', notificationType: 'RESULT_TRUNCATED' }]),
    });
    const res = await loadForEditing(PATH, r);
    expect(res.status === 'ok' && res.versionHash).toBeNull();
  });

  it('unsupported data keeps the table readOnlyReason; versionHash is null', async () => {
    const r = runner({
      'dt.system.files': out([{ name: PATH, records: '1' }]),
      [`load "${metaPath(PATH)}"`]: missing,
      [`load "${PATH}"`]: out([{ ip: 'a', x: 1 }], [{ indexRange: [0, 1], mappings: { ip: { type: 'string' }, x: { type: 'record' } } }]),
    });
    const res = await loadForEditing(PATH, r);
    if (res.status !== 'ok') throw new Error(res.status);
    expect(res.readOnlyReason).toMatch(/unsupported type record/);
    expect(res.versionHash).toBeNull();
  });

  it('ns-precision timestamp opens read-only with the reason, never throws, exportable', async () => {
    const r = runner({
      'dt.system.files': out([{ name: PATH, records: '1' }]),
      [`load "${metaPath(PATH)}"`]: missing,
      [`load "${PATH}"`]: out(
        [{ ip: 'a', t: '2026-12-16T10:15:00.718123456Z' }],
        [{ indexRange: [0, 1], mappings: { ip: { type: 'string' }, t: { type: 'timestamp' } } }],
      ),
    });
    const res = await loadForEditing(PATH, r);
    if (res.status !== 'ok') throw new Error(res.status);
    expect(res.versionHash).toBeNull();
    expect(res.readOnlyReason).toMatch(/sub-millisecond/);
    expect(toCsv(res.table)).toContain('2026-12-16T10:15:00.718123456Z');
  });

  it('non-finite double opens read-only, versionHash null', async () => {
    const r = runner({
      'dt.system.files': out([{ name: PATH, records: '1' }]),
      [`load "${metaPath(PATH)}"`]: missing,
      [`load "${PATH}"`]: out([{ ip: 'a', d: 'NaN' }], [{ indexRange: [0, 1], mappings: { ip: { type: 'string' }, d: { type: 'double' } } }]),
    });
    const res = await loadForEditing(PATH, r);
    if (res.status !== 'ok') throw new Error(res.status);
    expect(res.versionHash).toBeNull();
    expect(res.readOnlyReason).toMatch(/non-finite/);
  });

  it('rejects non-editable paths without querying', async () => {
    const r = runner({});
    expect((await loadForEditing('/lookups/dt/x', r)).status).toBe('invalid');
    expect(r.calls).toEqual([]);
  });

  it('other query errors are thrown', async () => {
    const r = runner({ 'dt.system.files': new Error('boom') });
    await expect(loadForEditing(PATH, r)).rejects.toThrow('boom');
  });
});
