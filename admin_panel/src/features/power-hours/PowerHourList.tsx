import { Button, Stack } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import type { JSX } from 'react';
import { useState } from 'react';

import { postRainwave, type PowerHour } from '../../api/rainwave';
import { PageSection } from '../../components/PageSection';
import { RainwaveErrorAlert } from '../../components/RainwaveErrorAlert';
import { ZonedTimes } from '../../components/ZonedTimes';
import { stationName } from '../../stations';
import { CreatePowerHourDialog } from './CreatePowerHourDialog';

const columns: GridColDef<PowerHour>[] = [
  { field: 'sched_name', headerName: 'Name', minWidth: 180, flex: 1 },
  { field: 'sid', headerName: 'Station', width: 110, valueFormatter: stationName },
  {
    field: 'sched_start',
    headerName: 'Start',
    width: 360,
    renderCell: ({ row }) => <ZonedTimes epoch={row.sched_start} />,
  },
  {
    field: 'sched_used',
    headerName: 'Used',
    width: 80,
    valueFormatter: (used: boolean) => (used ? 'Yes' : 'No'),
  },
];

export function PowerHourList(): JSX.Element {
  const navigate = useNavigate();
  const { schedId } = useParams({ strict: false });
  const [creating, setCreating] = useState(false);
  const query = useQuery({
    queryKey: ['admin', 'power-hours'],
    queryFn: () => postRainwave('/admin/power_hours'),
  });

  return (
    <PageSection title="Power Hours">
      <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={(): void => setCreating(true)}>
          Create Power Hour
        </Button>
      </Stack>
      {query.error ? <RainwaveErrorAlert error={query.error} /> : null}
      <DataGrid
        autoHeight
        rowHeight={72}
        loading={query.isLoading}
        rows={query.data?.admin_power_hours ?? []}
        columns={columns}
        getRowId={(row): number => row.sched_id}
        rowSelectionModel={{
          type: 'include',
          ids: new Set(schedId ? [Number(schedId)] : []),
        }}
        onRowClick={({ row }): void => {
          void navigate({
            to: '/power-hours/$schedId',
            params: { schedId: String(row.sched_id) },
            search: { sid: row.sid },
          });
        }}
        pageSizeOptions={[10, 25, 50]}
        initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
        sx={{ '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' } }}
      />
      {creating ? <CreatePowerHourDialog onClose={(): void => setCreating(false)} /> : null}
    </PageSection>
  );
}
