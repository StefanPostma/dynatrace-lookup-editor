import React from 'react';
import { Link } from 'react-router-dom';
import { AppHeader } from '@dynatrace/strato-components/layouts';
import appIcon from '../../assets/app-icon.svg?no-inline';

export const Header = () => {
  return (
    <AppHeader>
      <AppHeader.Navigation>
        <AppHeader.Logo as={Link} to="/" appName="Lookup Editor" appIcon={appIcon} />
        <AppHeader.NavigationItem as={Link} to="/">
          Lookups
        </AppHeader.NavigationItem>
        <AppHeader.NavigationItem as={Link} to="/deleted">
          Deleted lookups
        </AppHeader.NavigationItem>
      </AppHeader.Navigation>
    </AppHeader>
  );
};
