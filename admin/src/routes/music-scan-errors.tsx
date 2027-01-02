import type { GridColDef } from '@mui/x-data-grid';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import type { JSX } from 'react';

import { postRainwave } from '../api/rainwave';
import { ErrorTable } from '../features/errors/ErrorTable';
import { timeColumn } from '../features/errors/timeColumn';

export const Route = createFileRoute('/music-scan-errors')({ component: MusicScanErrorsPage });

const columns: GridColDef[] = [
  timeColumn,
  { field: 'file', headerName: 'File', flex: 1, minWidth: 360 },
  { field: 'type', headerName: 'Type', width: 220 },
  { field: 'error', headerName: 'Error', flex: 1, minWidth: 260 },
];

function MusicScanErrorsPage(): JSX.Element {
  const query = useQuery({
    queryKey: ['admin', 'music-scan-errors'],
    queryFn: () => postRainwave('/admin/music_scan_errors'),
  });

  return (
    <ErrorTable
      title="Music Scan Errors"
      rows={query.data?.admin_music_scan_errors}
      columns={columns}
      loading={query.isLoading}
      error={query.error}
      details={(row): string => `${row.file}\n\n${row.type}: ${row.error}\n\n${row.traceback}`}
    />
  );
}
