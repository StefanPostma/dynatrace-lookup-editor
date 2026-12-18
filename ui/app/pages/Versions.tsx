import React, { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { Flex, TitleBar } from '@dynatrace/strato-components/layouts';
import { Button } from '@dynatrace/strato-components/buttons';
import { MessageContainer } from '@dynatrace/strato-components/content';
import { Modal } from '@dynatrace/strato-components/overlays';
import { showToast } from '@dynatrace/strato-components/notifications';
import { DataTable, DataTableDefaultCell, type DataTableColumnDef } from '@dynatrace/strato-components/tables';
import { Heading, Link, Paragraph } from '@dynatrace/strato-components/typography';
import { toCsv } from '../../../shared/csv';
import { isEditablePath } from '../../../shared/paths';
import { isNoFilePermissionError, isUnknownFileError, runQuery } from '../../../shared/query';
import type { SaveResult } from '../../../shared/types';
import { DelayedProgress } from '../components/DelayedProgress';
import { EditableGrid } from '../components/EditableGrid';
import { formatLocalTime, removedBackupsNote, restoreOutcome } from '../data/backups';
import { callFunction } from '../data/callFunction';
import { csvFileName, downloadText } from '../data/download';
import { modelFromTable, modelToTable } from '../data/editorModel';
import { loadBackupPreview, type LoadedBackup } from '../data/loadBackup';
import { loadForEditing, type LoadedLookup } from '../data/loadLookup';
import { useBackups, type BackupItem } from '../data/useBackups';
import { AccentButton } from '../components/AccentButton';

const runner = { run: runQuery, isMissing: isUnknownFileError, isForbidden: isNoFilePermissionError };
const noop = () => undefined;
const NO_CHANGES = new Set<string>();
const NO_DRAFTS = new Map();
const NO_SELECTION: Record<string, boolean> = {};

type PreviewState =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'done'; result: LoadedBackup };

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const columns: DataTableColumnDef<BackupItem>[] = [
  {
    id: 'at',
    header: 'Saved (local time)',
    accessor: (r) => r.at,
    width: 220,
    cell: ({ value }) => <DataTableDefaultCell>{formatLocalTime(String(value))}</DataTableDefaultCell>,
  },
  { id: 'path', header: 'Backup', accessor: (r) => r.path, width: '1fr', minWidth: 240 },
];

/** Route element for /versions/*. */
export const VersionsRoute = () => {
  const params = useParams();
  const path = '/' + (params['*'] ?? '');
  if (!isEditablePath(path)) {
    return (
      <Flex flexDirection="column" padding={16} gap={16}>
        <MessageContainer variant="warning">
          <MessageContainer.Title>This path cannot be edited</MessageContainer.Title>
          <MessageContainer.Description>{path} is not an editable lookup path, so it has no versions here.</MessageContainer.Description>
        </MessageContainer>
        <Link as={RouterLink} to="/">
          Back to lookups
        </Link>
      </Flex>
    );
  }
  return <Versions key={path} path={path} />;
};

export function Versions({ path }: { path: string }) {
  const navigate = useNavigate();
  const { data, reload } = useBackups(path);
  const [current, setCurrent] = useState<LoadedLookup | { status: 'error'; message: string } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCurrent = async () => {
    setCurrent(null);
    try {
      setCurrent(await loadForEditing(path, runner));
    } catch (e) {
      setCurrent({ status: 'error', message: errorText(e) });
    }
  };

  useEffect(() => {
    if (isEditablePath(path)) void loadCurrent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(() => {
    if (!selected) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    setPreview({ state: 'loading' });
    loadBackupPreview(selected, runner).then(
      (result) => !cancelled && setPreview({ state: 'done', result }),
      (e: unknown) => !cancelled && setPreview({ state: 'error', message: errorText(e) }),
    );
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const previewModel = useMemo(
    () => (preview?.state === 'done' && preview.result.status === 'ok' ? modelFromTable(preview.result.table) : null),
    [preview],
  );

  // Restore needs the hash of the current version; without a complete load it is not possible.
  let restoreBlock: string | null = null;
  let currentHash: string | null = null;
  if (current === null) restoreBlock = 'Loading the current version...';
  else if (current.status === 'error') restoreBlock = `The current version could not be loaded: ${current.message}`;
  else if (current.status === 'invalid') restoreBlock = 'This path cannot be edited.';
  else if (current.status === 'missing') restoreBlock = 'This lookup no longer exists. Restore it from Deleted lookups.';
  else if (current.versionHash === null) {
    restoreBlock = `The current version cannot be read exactly, so it cannot be backed up and replaced here: ${current.readOnlyReason ?? 'unknown reason'}`;
  } else currentHash = current.versionHash;

  const restore = async () => {
    if (!selected || currentHash === null) return;
    setConfirm(false);
    setBusy(true);
    setError(null);
    let result: SaveResult;
    try {
      result = await callFunction<{ path: string; backupPath: string; expectedHash: string }, SaveResult>('restore-lookup', {
        path,
        backupPath: selected,
        expectedHash: currentHash,
      });
    } catch (e) {
      result = { ok: false, code: 'FAILED', message: errorText(e) };
    } finally {
      setBusy(false);
    }
    const outcome = restoreOutcome(result);
    if (outcome.kind === 'error') {
      setError(outcome.message);
      if (outcome.reload) {
        void reload();
        void loadCurrent();
      }
      return;
    }
    for (const w of outcome.warnings) showToast({ type: 'warning', title: 'Restored with a warning', message: w, lifespan: 'infinite' });
    showToast({
      type: 'success',
      title: 'Version restored',
      message: [`${path} now has the selected version.`, removedBackupsNote(result)].filter(Boolean).join(' '),
    });
    navigate(`/edit${path}`);
  };

  const onExport = () => {
    if (previewModel) downloadText(csvFileName(path), toCsv(modelToTable(previewModel)));
  };

  const selectedAt = data.state === 'done' ? data.items.find((i) => i.path === selected)?.at : undefined;

  return (
    <Flex flexDirection="column" padding={16} gap={16}>
      <TitleBar>
        <TitleBar.Navigation>
          <Link as={RouterLink} to={`/edit${path}`}>
            Back to the lookup
          </Link>
        </TitleBar.Navigation>
        <TitleBar.Title>Versions</TitleBar.Title>
        <TitleBar.Subtitle>{path}</TitleBar.Subtitle>
        <TitleBar.Action style={{ flexShrink: 0 }}>
          <Button onClick={() => void reload()}>Refresh</Button>
        </TitleBar.Action>
      </TitleBar>

      {data.state === 'error' && (
        <MessageContainer variant="critical">
          <MessageContainer.Title>Versions could not be loaded</MessageContainer.Title>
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
        fullWidth
        resizable
        variant={{ rowDensity: 'default', verticalAlignment: 'center' }}
      >
        <DataTable.EmptyState>No versions yet. A backup is made every time the lookup is saved.</DataTable.EmptyState>
        <DataTable.Pagination defaultPageSize={20} />
        <DataTable.RowActions>
          {(row: BackupItem) => (
            <Button size="condensed" onClick={() => setSelected(row.path)}>
              Preview
            </Button>
          )}
        </DataTable.RowActions>
      </DataTable>

      {selected && (
        <Flex flexDirection="column" gap={12}>
          <Flex justifyContent="space-between" alignItems="center" gap={8} flexWrap="wrap">
            <Heading level={3}>Preview of {selectedAt ? formatLocalTime(selectedAt) : selected} (read-only)</Heading>
            <Flex gap={8}>
              <Button onClick={onExport} disabled={!previewModel}>
                Export CSV
              </Button>
              <AccentButton
                loading={busy}
                disabled={busy || restoreBlock !== null || preview?.state !== 'done' || preview.result.status !== 'ok'}
                onClick={() => setConfirm(true)}
              >
                Restore this version
              </AccentButton>
              <Button onClick={() => setSelected(null)}>Close preview</Button>
            </Flex>
          </Flex>
          {restoreBlock && (
            <MessageContainer variant="warning">
              <MessageContainer.Title>Restore is not available</MessageContainer.Title>
              <MessageContainer.Description>{restoreBlock}</MessageContainer.Description>
            </MessageContainer>
          )}
          {preview?.state === 'loading' && <DelayedProgress label="Loading preview" />}
          {preview?.state === 'error' && (
            <MessageContainer variant="critical">
              <MessageContainer.Title>The preview could not be loaded</MessageContainer.Title>
              <MessageContainer.Description>{preview.message}</MessageContainer.Description>
            </MessageContainer>
          )}
          {preview?.state === 'done' && preview.result.status !== 'ok' && (
            <MessageContainer variant="warning">
              <MessageContainer.Title>This backup cannot be shown</MessageContainer.Title>
              <MessageContainer.Description>
                {preview.result.status === 'missing' ? 'The backup no longer exists.' : 'Invalid backup path.'}
              </MessageContainer.Description>
            </MessageContainer>
          )}
          {preview?.state === 'done' && preview.result.status === 'ok' && preview.result.incompleteReason && (
            <MessageContainer variant="warning">
              <MessageContainer.Title>The preview may be incomplete</MessageContainer.Title>
              <MessageContainer.Description>{preview.result.incompleteReason}</MessageContainer.Description>
            </MessageContainer>
          )}
          {previewModel && (
            <EditableGrid
              columns={previewModel.columns}
              rows={previewModel.rows}
              lookupField={null}
              readOnly
              changed={NO_CHANGES}
              drafts={NO_DRAFTS}
              selectedRows={NO_SELECTION}
              onSelectedRowsChange={noop}
              onInput={noop}
              onCommit={noop}
              onCancel={noop}
              onSetNull={noop}
              onDeleteRow={noop}
            />
          )}
        </Flex>
      )}

      {confirm && (
        <Modal
          show
          title="Restore this version?"
          size="small"
          onDismiss={() => setConfirm(false)}
          footer={
            <Flex justifyContent="flex-end" gap={8}>
              <Button onClick={() => setConfirm(false)}>Cancel</Button>
              <AccentButton onClick={() => void restore()}>
                Restore
              </AccentButton>
            </Flex>
          }
        >
          <Paragraph>
            {path} gets the contents of the version from {selectedAt ? formatLocalTime(selectedAt) : selected}. The current
            version is backed up first, so you can go back to it.
          </Paragraph>
        </Modal>
      )}
    </Flex>
  );
}
