import type { GridColDef } from '@mui/x-data-grid';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import type { JSX } from 'react';

import { postRainwave } from '../api/rainwave';
import { ErrorTable } from '../features/errors/ErrorTable';
import { timeColumn } from '../features/errors/timeColumn';

export const Route = createFileRoute('/js-errors')({ component: JsErrorsPage });

const columns: GridColDef[] = [
  timeColumn,
  { field: 'user_id', headerName: 'User ID', width: 90 },
  { field: 'username', headerName: 'Username', width: 160 },
  { field: 'name', headerName: 'Name', width: 160 },
  { field: 'message', headerName: 'Message', flex: 1, minWidth: 260 },
  { field: 'location', headerName: 'Location', flex: 1, minWidth: 200 },
];

function JsErrorsPage(): JSX.Element {
  const query = useQuery({
    queryKey: ['admin', 'js-errors'],
    queryFn: () => postRainwave('/admin/js_errors'),
  });

  return (
    <ErrorTable
      title="JavaScript Errors"
      rows={query.data?.admin_js_errors}
      columns={columns}
      loading={query.isLoading}
      error={query.error}
      details={(row): string =>
        [`${row.name}: ${row.message}`, row.location, row.cause, row.stack]
          .filter(Boolean)
          .join('\n\n')
      }
    />
  );
}
