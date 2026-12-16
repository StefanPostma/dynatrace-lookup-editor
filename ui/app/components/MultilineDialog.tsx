import React, { useState } from 'react';
import { Modal } from '@dynatrace/strato-components/overlays';
import { Flex } from '@dynatrace/strato-components/layouts';
import { Button } from '@dynatrace/strato-components/buttons';
import { FormField, Label, TextArea } from '@dynatrace/strato-components/forms';

export interface MultilineDialogProps {
  column: string;
  /** Initial text; line breaks are kept. */
  initialText: string;
  readOnly: boolean;
  onCancel: () => void;
  /** Called with the textarea content (line breaks reported as \n by the browser). */
  onSave: (text: string) => void;
}

/** Edits a string cell as multi-line text, so line breaks are not lost in a single-line input. */
export function MultilineDialog({ column, initialText, readOnly, onCancel, onSave }: MultilineDialogProps) {
  const [text, setText] = useState(initialText);
  return (
    <Modal
      show
      title={readOnly ? `Value of ${column}` : `Edit ${column}`}
      size="medium"
      onDismiss={onCancel}
      footer={
        <Flex justifyContent="flex-end" gap={8}>
          <Button onClick={onCancel}>{readOnly ? 'Close' : 'Cancel'}</Button>
          {!readOnly && (
            <Button variant="accent" color="primary" className="quadero-accent-button" onClick={() => onSave(text)}>
              Apply
            </Button>
          )}
        </Flex>
      }
    >
      <FormField>
        <Label>{column}</Label>
        <TextArea value={text} onChange={(v) => setText(v)} rows={10} resize="vertical" readOnly={readOnly} />
      </FormField>
    </Modal>
  );
}
