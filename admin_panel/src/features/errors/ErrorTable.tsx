import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import type { JSX } from 'react';
import { useState } from 'react';

import { PageSection } from '../../components/PageSection';
import { RainwaveErrorAlert } from '../../components/RainwaveErrorAlert';

interface ErrorTableProps<Row> {
  title: string;
  rows: Row[] | undefined;
  columns: GridColDef[];
  loading: boolean;
  error: unknown;
  details: (row: Row) => string;
}

export function ErrorTable<Row extends object>(props: ErrorTableProps<Row>): JSX.Element {
  const [selected, setSelected] = useState<Row | null>(null);
  // Error rows have no unique id of their own.
  const rows = props.rows ?? [];
  const ids = new Map(rows.map((row, index) => [row, index]));

  return (
    <PageSection title={props.title}>
      {props.error ? <RainwaveErrorAlert error={props.error} /> : null}
      <DataGrid
        autoHeight
        rowHeight={72}
        loading={props.loading}
        rows={rows}
        columns={props.columns}
        getRowId={(row): number => ids.get(row as Row) as number}
        onRowClick={({ row }): void => setSelected(row as Row)}
        pageSizeOptions={[25, 50, 100]}
        initialState={{ pagination: { paginationModel: { pageSize: 25, page: 0 } } }}
        sx={{ '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' } }}
      />
      {selected ? (
        <Dialog open onClose={(): void => setSelected(null)} maxWidth="lg" fullWidth>
          <DialogTitle>Error details</DialogTitle>
          <DialogContent>
            <pre style={{ whiteSpace: 'pre-wrap' }}>{props.details(selected)}</pre>
          </DialogContent>
          <DialogActions>
            <Button onClick={(): void => setSelected(null)}>Close</Button>
          </DialogActions>
        </Dialog>
      ) : null}
    </PageSection>
  );
}
