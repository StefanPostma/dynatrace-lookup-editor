import { useCallback, useEffect, useRef, useState } from 'react';
import { callFunction } from './callFunction';

export interface BackupItem {
  path: string;
  at: string;
}

export interface DeletedItem {
  path: string;
  /** null: gone, but the deletion time is not recorded yet (the next cleanup records it). */
  deletedAt: string | null;
  backups: number;
}

type ListResponse<T> = { ok: true; items: T[] } | { ok: false; message: string };

export type BackupsState<T> =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'done'; items: T[] };

function useList<T>(payload: { path?: string }, enabled = true) {
  const [data, setData] = useState<BackupsState<T>>({ state: 'loading' });
  const seq = useRef(0);
  const path = payload.path;

  const reload = useCallback(async () => {
    const mine = ++seq.current;
    setData({ state: 'loading' });
    try {
      const res = await callFunction<{ path?: string }, ListResponse<T>>('list-backups', path === undefined ? {} : { path });
      if (mine !== seq.current) return;
      setData(res.ok ? { state: 'done', items: res.items } : { state: 'error', message: res.message });
    } catch (e) {
      if (mine === seq.current) setData({ state: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }, [path]);

  useEffect(() => {
    if (enabled) void reload();
    const counter = seq;
    return () => {
      counter.current++;
    };
  }, [enabled, reload]);

  return { data, reload };
}

/** Backups of one lookup, newest first. */
export const useBackups = (path: string) => useList<BackupItem>({ path });

/** Deleted lookups that still have backups. */
export const useDeletedLookups = () => useList<DeletedItem>({});
