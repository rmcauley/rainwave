import type { GridColDef } from '@mui/x-data-grid';

import { ZonedTimes } from '../../components/ZonedTimes';

export const timeColumn: GridColDef = {
  field: 'time',
  headerName: 'Time',
  width: 360,
  renderCell: ({ row }) => <ZonedTimes epoch={row.time as number} />,
};
