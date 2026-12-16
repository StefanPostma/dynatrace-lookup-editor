import React, { useState } from 'react';
import { Modal } from '@dynatrace/strato-components/overlays';
import { Flex } from '@dynatrace/strato-components/layouts';
import { Button } from '@dynatrace/strato-components/buttons';
import { FormField, Label, Select, TextInput } from '@dynatrace/strato-components/forms';
import { Paragraph } from '@dynatrace/strato-components/typography';
import { MessageContainer } from '@dynatrace/strato-components/content';
import type { Column, ColumnType } from '../../../shared/types';
import { COLUMN_TYPES } from '../data/newLookup';

export type ColumnDialogMode = 'add' | 'rename' | 'delete';

export interface ColumnDialogProps {
  mode: ColumnDialogMode;
  columns: Column[];
  lookupField: string | null;
  onDismiss: () => void;
  /** Applies the change; throws with a user-facing message when it is not possible. */
  onAdd: (name: string, type: ColumnType) => void;
  onRename: (from: string, to: string) => void;
  onDelete: (name: string) => void;
}

const TITLES: Record<ColumnDialogMode, string> = {
  add: 'Add column',
  rename: 'Rename column',
  delete: 'Delete column',
};

export function ColumnDialog(props: ColumnDialogProps) {
  const { mode, columns, lookupField } = props;
  const [name, setName] = useState('');
  const [type, setType] = useState<ColumnType>('string');
  const [column, setColumn] = useState<string | null>(columns[0]?.name ?? null);
  const [error, setError] = useState<string | null>(null);

  const apply = () => {
    try {
      if (mode === 'add') props.onAdd(name.trim(), type);
      else if (!column) throw new Error('Select a column');
      else if (mode === 'rename') props.onRename(column, name.trim());
      else if (column === lookupField) throw new Error('The key column cannot be deleted.');
      else props.onDelete(column);
      props.onDismiss();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Modal
      show
      title={TITLES[mode]}
      size="small"
      onDismiss={props.onDismiss}
      footer={
        <Flex justifyContent="flex-end" gap={8}>
          <Button onClick={props.onDismiss}>Cancel</Button>
          <Button variant="accent" color={mode === 'delete' ? 'critical' : 'primary'} onClick={apply}>
            {TITLES[mode]}
          </Button>
        </Flex>
      }
    >
      <Flex flexDirection="column" gap={16}>
        {mode !== 'add' && (
          <FormField>
            <Label>Column</Label>
            <Select value={column} onChange={(v) => setColumn(v)}>
              <Select.Content>
                {columns.map((c) => (
                  <Select.Option key={c.name} value={c.name}>
                    {c.name}
                  </Select.Option>
                ))}
              </Select.Content>
            </Select>
          </FormField>
        )}
        {mode !== 'delete' && (
          <FormField>
            <Label>{mode === 'add' ? 'Name' : 'New name'}</Label>
            <TextInput value={name} onChange={(v) => setName(v)} placeholder="letters, digits, _ and ." />
          </FormField>
        )}
        {mode === 'add' && (
          <FormField>
            <Label>Type</Label>
            <Select value={type} onChange={(v) => v && setType(v)}>
              <Select.Content>
                {COLUMN_TYPES.map((t) => (
                  <Select.Option key={t} value={t}>
                    {t}
                  </Select.Option>
                ))}
              </Select.Content>
            </Select>
          </FormField>
        )}
        {mode === 'delete' && <Paragraph>The column and all its values are removed when you save.</Paragraph>}
        {error && (
          <MessageContainer variant="critical">
            <MessageContainer.Description>{error}</MessageContainer.Description>
          </MessageContainer>
        )}
      </Flex>
    </Modal>
  );
}
