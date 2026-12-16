import React, { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Flex, TitleBar } from '@dynatrace/strato-components/layouts';
import { Button } from '@dynatrace/strato-components/buttons';
import { MessageContainer } from '@dynatrace/strato-components/content';
import { Modal } from '@dynatrace/strato-components/overlays';
import { showToast } from '@dynatrace/strato-components/notifications';
import { DataTable, DataTableDefaultCell, type DataTableColumnDef } from '@dynatrace/strato-components/tables';
import { Link, Paragraph } from '@dynatrace/strato-components/typography';
import type { SaveResult } from '../../../shared/types';
import { formatLocalTime, newestBackup, removalDate, restoreOutcome } from '../data/backups';
import { callFunction } from '../data/callFunction';
import { useDeletedLookups, type BackupItem, type DeletedItem } from '../data/useBackups';
import { AccentButton } from '../components/AccentButton';

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const columns: DataTableColumnDef<DeletedItem>[] = [
  { id: 'path', header: 'Path', accessor: 'path', width: '1fr', minWidth: 240 },
  {
    id: 'deletedAt',
    header: 'Deleted (local time)',
    accessor: (r) => r.deletedAt ?? '',
    width: 220,
    cell: ({ value }) => <DataTableDefaultCell>{value ? formatLocalTime(String(value)) : 'unknown'}</DataTableDefaultCell>,
  },
  {
    id: 'removedOn',
    header: 'Removed on (local time)',
    accessor: (r) => (r.deletedAt ? (removalDate(r.deletedAt) ?? '') : ''),
    width: 220,
    // No recorded deletion (deleted outside the app): the backups are never removed automatically.
    cell: ({ value }) => <DataTableDefaultCell>{value ? formatLocalTime(String(value)) : 'not automatically'}</DataTableDefaultCell>,
  },
  { id: 'backups', header: 'Backups', accessor: (r) => r.backups, columnType: 'number', width: 100 },
];

export const Deleted = () => {
  const navigate = useNavigate();
  const { data, reload } = useDeletedLookups();
  const [target, setTarget] = useState<DeletedItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const restore = async (item: DeletedItem) => {
    setTarget(null);
    setBusy(true);
    setError(null);
    let result: SaveResult;
    try {
      const list = await callFunction<{ path: string }, { ok: true; items: BackupItem[] } | { ok: false; message: string }>(
        'list-backups',
        { path: item.path },
      );
      if (!list.ok) throw new Error(list.message);
      const newest = newestBackup(list.items);
      if (!newest) throw new Error('This lookup has no backup to restore.');
      result = await callFunction<{ path: string; backupPath: string; expectedHash: null }, SaveResult>('restore-lookup', {
        path: item.path,
        backupPath: newest.path,
        expectedHash: null,
      });
    } catch (e) {
      result = { ok: false, code: 'FAILED', message: errorText(e) };
    } finally {
      setBusy(false);
    }
    const outcome = restoreOutcome(result);
    if (outcome.kind === 'error') {
      setError(outcome.message);
      void reload();
      return;
    }
    for (const w of outcome.warnings) showToast({ type: 'warning', title: 'Restored with a warning', message: w, lifespan: 'infinite' });
    showToast({ type: 'success', title: 'Lookup restored', message: item.path });
    navigate(`/edit${item.path}`);
  };

  return (
    <Flex flexDirection="column" padding={16} gap={16}>
      <TitleBar>
        <TitleBar.Navigation>
          <Link as={RouterLink} to="/">
            Lookups
          </Link>
        </TitleBar.Navigation>
        <TitleBar.Title>Deleted lookups</TitleBar.Title>
        <TitleBar.Subtitle>Deleted lookups can be restored until their backups are removed, 30 days after deletion</TitleBar.Subtitle>
        <TitleBar.Action style={{ flexShrink: 0 }}>
          <Button onClick={() => void reload()}>Refresh</Button>
        </TitleBar.Action>
      </TitleBar>

      {data.state === 'error' && (
        <MessageContainer variant="critical">
          <MessageContainer.Title>Deleted lookups could not be loaded</MessageContainer.Title>
          <MessageContainer.Description>{data.message}</MessageContainer.Description>
        </MessageContainer>
      )}
      {error && (
        <MessageContainer variant="critical" onDismiss={() => setError(null)}>
          <MessageContainer.Title>Restore failed</MessageContainer.Title>
          <MessageContainer.Description>{error}</MessageContainer.Description>
        </MessageContainer>
      )}

      <DataTable
        data={data.state === 'done' ? data.items : []}
        columns={columns}
        rowId={(r) => r.path}
        loading={data.state === 'loading'}
        sortable
        resizable
        fullWidth
        variant={{ rowDensity: 'default', verticalAlignment: 'center' }}
      >
        <DataTable.EmptyState>No deleted lookups.</DataTable.EmptyState>
        <DataTable.Pagination defaultPageSize={50} />
        <DataTable.RowActions>
          {(row: DeletedItem) => (
            <Button size="condensed" disabled={busy || row.backups === 0} onClick={() => setTarget(row)}>
              Restore
            </Button>
          )}
        </DataTable.RowActions>
      </DataTable>

      {target && (
        <Modal
          show
          title="Restore deleted lookup?"
          size="small"
          onDismiss={() => setTarget(null)}
          footer={
            <Flex justifyContent="flex-end" gap={8}>
              <Button onClick={() => setTarget(null)}>Cancel</Button>
              <AccentButton onClick={() => void restore(target)}>
                Restore
              </AccentButton>
            </Flex>
          }
        >
          <Paragraph>{target.path} is restored from its most recent backup.</Paragraph>
        </Modal>
      )}
    </Flex>
  );
};
