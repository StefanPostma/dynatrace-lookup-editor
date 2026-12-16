import React from 'react';
import { Flex } from '@dynatrace/strato-components/layouts';
import { Link, Text } from '@dynatrace/strato-components/typography';

export const QUADERO_URL = 'https://quadero.com';
export const QUADERO_CONTACT_URL = 'https://quadero.com/contact/';

/** Provider notice shown at the bottom of every page. */
export const Footer = () => {
  return (
    <Flex as="footer" justifyContent="center" paddingY={12} paddingX={16}>
      <Text textStyle="small" style={{ textAlign: 'center', maxWidth: 760 }}>
        Lookup Editor is a free app by{' '}
        <Link href={QUADERO_URL} target="_blank" rel="noopener noreferrer">
          Quadero
        </Link>
        . We believe in helping each other and creating value together, and we are happy to share what we build. Ideas
        or questions? We would love to hear from you via{' '}
        <Link href={QUADERO_CONTACT_URL} target="_blank" rel="noopener noreferrer">
          our website
        </Link>
        .
      </Text>
    </Flex>
  );
};
