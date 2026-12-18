import React, { useEffect, useState } from 'react';
import { Flex } from '@dynatrace/strato-components/layouts';
import { ProgressCircle } from '@dynatrace/strato-components/content';

/** Delay before the spinner shows, so short loads do not flicker (Dynatrace loading guidance: ~500 ms). */
const DELAY_MS = 500;

/** A progress circle that only appears when loading takes longer than a moment. */
export function DelayedProgress({ label }: { label: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <Flex justifyContent="center">
      <ProgressCircle aria-label={label} />
    </Flex>
  );
}
