import React, { useState } from 'react';
import { Modal } from '@dynatrace/strato-components/overlays';
import { Flex } from '@dynatrace/strato-components/layouts';
import { Button } from '@dynatrace/strato-components/buttons';
import { FormField, Label, TextInput } from '@dynatrace/strato-components/forms';
import { Paragraph } from '@dynatrace/strato-components/typography';
import { MAX_DESCRIPTION, MAX_DISPLAY_NAME } from '../../../shared/validate';
import type { Descriptive } from '../data/saveLogic';

export interface DetailsDialogProps {
  initial: Descriptive;
  onCancel: () => void;
  /** Called with the trimmed values; an empty field is left out. */
  onApply: (next: Descriptive) => void;
}

/** Edits the display name and description of a lookup; the change is stored with the next save. */
export function DetailsDialog({ initial, onCancel, onApply }: DetailsDialogProps) {
  const [displayName, setDisplayName] = useState(initial.displayName ?? '');
  const [description, setDescription] = useState(initial.description ?? '');
  const apply = () => {
    const next: Descriptive = {};
    if (displayName.trim()) next.displayName = displayName.trim();
    if (description.trim()) next.description = description.trim();
    onApply(next);
  };
  return (
    <Modal
      show
      title="Edit details"
      size="small"
      onDismiss={onCancel}
      footer={
        <Flex justifyContent="flex-end" gap={8}>
          <Button onClick={onCancel}>Cancel</Button>
          <Button variant="accent" color="primary" className="quadero-accent-button" onClick={apply}>
            Apply
          </Button>
        </Flex>
      }
    >
      <Flex flexDirection="column" gap={16}>
        <Paragraph>The change is stored when you save the lookup.</Paragraph>
        <FormField>
          <Label>Display name</Label>
          <TextInput value={displayName} maxLength={MAX_DISPLAY_NAME} onChange={(v) => setDisplayName(v)} />
        </FormField>
        <FormField>
          <Label>Description</Label>
          <TextInput value={description} maxLength={MAX_DESCRIPTION} onChange={(v) => setDescription(v)} />
        </FormField>
      </Flex>
    </Modal>
  );
}
