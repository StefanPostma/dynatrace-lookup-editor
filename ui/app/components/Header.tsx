import React from 'react';
import { Link } from 'react-router-dom';
import { AppHeader } from '@dynatrace/strato-components/layouts';
// ui/assets is copied into the app bundle as static files; resolve against the page's <base href>.
// (An svg import would break `dt-app deploy` without code splitting, which has no svg loader.)
const appIcon = new URL('assets/app-icon.svg', document.baseURI).href;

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
