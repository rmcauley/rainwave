import { Grid } from '@mui/material';
import { Outlet, createFileRoute } from '@tanstack/react-router';
import type { JSX } from 'react';

import { PowerHourList } from '../features/power-hours/PowerHourList';
import { validateStationSearch } from '../stations';

export const Route = createFileRoute('/power-hours')({
  validateSearch: validateStationSearch,
  component: PowerHoursPage,
});

function PowerHoursPage(): JSX.Element {
  return (
    <Grid container spacing={3} sx={{ alignItems: 'flex-start' }}>
      <Grid size={{ xs: 12, xl: 5 }}>
        <PowerHourList />
      </Grid>
      <Grid size={{ xs: 12, xl: 7 }}>
        <Outlet />
      </Grid>
    </Grid>
  );
}
