import { Box, TextField } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import type { JSX } from 'react';
import { useState } from 'react';

import type { Album } from '../../api/rainwave';
import { PageSection } from '../../components/PageSection';
import { RainwaveErrorAlert } from '../../components/RainwaveErrorAlert';
import { StationSelect } from '../../components/StationSelect';
import { albumsQuery } from './queries';

const columns: GridColDef<Album>[] = [
  { field: 'album_name', headerName: 'Album', flex: 1, minWidth: 200 },
  { field: 'rating', headerName: 'Rating', width: 90 },
  { field: 'rating_count', headerName: 'Ratings', width: 90 },
  { field: 'album_cool_multiply', headerName: 'Cooldown x', width: 110 },
  { field: 'album_cool_override', headerName: 'Override (s)', width: 110 },
  { field: 'album_id', headerName: 'ID', width: 80 },
];

export function AlbumList(): JSX.Element {
  const navigate = useNavigate();
  const { sid = 1 } = useSearch({ from: '/albums' });
  const { albumId } = useParams({ strict: false });
  const [filter, setFilter] = useState('');
  const query = useQuery(albumsQuery(sid));
  const needle = filter.toLowerCase();
  const rows = (query.data?.admin_albums ?? []).filter((album) =>
    album.album_name.toLowerCase().includes(needle),
  );

  return (
    <PageSection title="Albums">
      <Box sx={{ display: 'flex', gap: 2 }}>
        <StationSelect
          sid={sid}
          onChange={(newSid): void => {
            void navigate({ to: '/albums', search: { sid: newSid } });
          }}
        />
        <TextField
          fullWidth
          label="Search albums"
          value={filter}
          onChange={(event): void => setFilter(event.target.value)}
        />
      </Box>
      {query.error ? <RainwaveErrorAlert error={query.error} /> : null}
      <Box sx={{ height: 'calc(100vh - 300px)', minHeight: 400 }}>
        <DataGrid
          density="compact"
          loading={query.isLoading}
          rows={rows}
          columns={columns}
          getRowId={(row): number => row.album_id}
          rowSelectionModel={{ type: 'include', ids: new Set(albumId ? [Number(albumId)] : []) }}
          onRowClick={({ row }): void => {
            void navigate({
              to: '/albums/$albumId',
              params: { albumId: String(row.album_id) },
              search: { sid },
            });
          }}
        />
      </Box>
    </PageSection>
  );
}
