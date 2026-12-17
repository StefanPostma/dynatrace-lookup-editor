import React, { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Flex, TitleBar } from '@dynatrace/strato-components/layouts';
import { Button } from '@dynatrace/strato-components/buttons';
import { MessageContainer } from '@dynatrace/strato-components/content';
import { Modal } from '@dynatrace/strato-components/overlays';
import { showToast } from '@dynatrace/strato-components/notifications';
import { DataTable, DataTableDefaultCell, type DataTableColumnDef } from '@dynatrace/strato-components/tables';
import { Link, List, Paragraph, Text } from '@dynatrace/strato-components/typography';
import type { SaveResult } from '../../../shared/types';
import { formatLocalTime, newestBackup, removalDate, restoreOutcome } from '../data/backups';
import { callFunction } from '../data/callFunction';
import { cleanupSummary, previewCleanup, runCleanup, type ExpiredLookup } from '../data/cleanup';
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
    header: 'Removable from (local time)',
    accessor: (r) => (r.deletedAt ? (removalDate(r.deletedAt) ?? '') : ''),
    width: 220,
    // No recorded deletion (deleted outside the app): the app never removes these backups.
    cell: ({ value }) => <DataTableDefaultCell>{value ? formatLocalTime(String(value)) : 'not by this app'}</DataTableDefaultCell>,
  },
  { id: 'backups', header: 'Backups', accessor: (r) => r.backups, columnType: 'number', width: 100 },
];

export const Deleted = () => {
  const navigate = useNavigate();
  const { data, reload } = useDeletedLookups();
  const [target, setTarget] = useState<DeletedItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Expired lookups shown for confirmation; null when the dialog is closed. */
  const [expired, setExpired] = useState<ExpiredLookup[] | null>(null);

  const openCleanup = async () => {
    setBusy(true);
    setError(null);
    try {
      const preview = await previewCleanup();
      if (preview.warnings.length > 0) setError(preview.warnings.join('\n'));
      setExpired(preview.expired);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const removeExpired = async (items: ExpiredLookup[]) => {
    setExpired(null);
    setBusy(true);
    setError(null);
    try {
      const result = await runCleanup(items.map((i) => i.path));
      if (result.warnings.length > 0) setError(result.warnings.join('\n'));
      if (result.removed.length > 0) {
        showToast({ type: 'success', title: 'Expired backups removed', message: cleanupSummary(result), lifespan: 'infinite' });
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      void reload();
    }
  };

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
        <TitleBar.Subtitle>
          Deleted lookups can be restored until their backups are removed. Backups can be removed 30 days after deletion.
        </TitleBar.Subtitle>
        <TitleBar.Action style={{ flexShrink: 0 }}>
          <Flex gap={8}>
            <Button disabled={busy} onClick={() => void openCleanup()}>
              Remove expired backups
            </Button>
            <Button onClick={() => void reload()}>Refresh</Button>
          </Flex>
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
          <MessageContainer.Title>Something went wrong</MessageContainer.Title>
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

      {expired && (
        <Modal
          show
          title="Remove expired backups?"
          size="medium"
          onDismiss={() => setExpired(null)}
          footer={
            <Flex justifyContent="flex-end" gap={8}>
              <Button onClick={() => setExpired(null)}>{expired.length === 0 ? 'Close' : 'Cancel'}</Button>
              {expired.length > 0 && (
                <Button variant="accent" color="critical" onClick={() => void removeExpired(expired)}>
                  Remove
                </Button>
              )}
            </Flex>
          }
        >
          {expired.length === 0 ? (
            <Paragraph>No lookup was deleted more than 30 days ago, so there is nothing to remove.</Paragraph>
          ) : (
            <Flex flexDirection="column" gap={8}>
              <Paragraph>
                These lookups were deleted more than 30 days ago. Their backups are removed for good; the lookups can then no
                longer be restored.
              </Paragraph>
              <List>
                {expired.map((e) => (
                  <Text key={e.path}>
                    {e.path}: deleted {formatLocalTime(e.deletedAt)}, {e.files.length} file{e.files.length === 1 ? '' : 's'}
                  </Text>
                ))}
              </List>
              <Paragraph>
                Check that the deletion dates are what you expect. Anyone who can write to a folder can change them.
              </Paragraph>
            </Flex>
          )}
        </Modal>
      )}
    </Flex>
  );
};
