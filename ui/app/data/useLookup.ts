import { useCallback, useEffect, useRef, useState } from 'react';
import { isNoFilePermissionError, isUnknownFileError, runQuery } from '../../../shared/query';
import { loadForEditing, type LoadedLookup, type QueryRunner } from './loadLookup';

const runner: QueryRunner = { run: runQuery, isMissing: isUnknownFileError, isForbidden: isNoFilePermissionError };

type LookupLoadState =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'done'; result: LoadedLookup };

/** Loads a lookup for editing (table, meta, file info, versionHash). `enabled: false` skips loading (new lookup). */
export function useLookup(path: string, enabled: boolean) {
  const [load, setLoad] = useState<LookupLoadState>({ state: 'loading' });
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++seq.current;
    setLoad({ state: 'loading' });
    try {
      const result = await loadForEditing(path, runner);
      if (mine === seq.current) setLoad({ state: 'done', result });
    } catch (e) {
      if (mine === seq.current) setLoad({ state: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }, [path]);

  useEffect(() => {
    if (enabled) void reload();
    const counter = seq;
    return () => {
      counter.current++;
    };
  }, [enabled, reload]);

  return { load, reload };
}
