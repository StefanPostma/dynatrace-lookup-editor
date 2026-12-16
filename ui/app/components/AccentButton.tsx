import React from 'react';
import { Button } from '@dynatrace/strato-components/buttons';

type AccentButtonProps = Omit<React.ComponentProps<typeof Button>, 'variant' | 'color' | 'className'>;

/** The main action of a screen or dialog, in Quadero gold (see quadero.css). */
export function AccentButton(props: AccentButtonProps) {
  return <Button {...props} variant="accent" color="primary" className="quadero-accent-button" />;
}
