import { Grid } from '@mui/material';
import { Outlet, createFileRoute } from '@tanstack/react-router';
import type { JSX } from 'react';

import { AlbumList } from '../features/albums/AlbumList';
import { validateStationSearch } from '../stations';

export const Route = createFileRoute('/albums')({
  validateSearch: validateStationSearch,
  component: AlbumsPage,
});

function AlbumsPage(): JSX.Element {
  return (
    <Grid container spacing={3} sx={{ alignItems: 'flex-start' }}>
      <Grid size={{ xs: 12, xl: 5 }}>
        <AlbumList />
      </Grid>
      <Grid size={{ xs: 12, xl: 7 }}>
        <Outlet />
      </Grid>
    </Grid>
  );
}
