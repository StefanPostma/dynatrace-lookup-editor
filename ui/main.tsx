import React from 'react';
import ReactDOM from 'react-dom/client';
import { AppRoot } from '@dynatrace/strato-components/core';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { App } from './app/App';
import './app/quadero.css';

// A data router is required for useBlocker (unsaved-changes guard in the editor).
const router = createBrowserRouter([{ path: '*', element: <App /> }], { basename: '/ui' });

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(
  <AppRoot>
    <RouterProvider router={router} />
  </AppRoot>,
);
