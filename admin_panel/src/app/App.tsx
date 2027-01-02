import { RouterProvider, createRouter } from '@tanstack/react-router';
import type { JSX } from 'react';

import { routeTree } from '../routeTree.gen';
import { AppProviders } from './AppProviders';

const router = createRouter({ routeTree, basepath: import.meta.env.BASE_URL });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

export function App(): JSX.Element {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
