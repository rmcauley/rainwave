import { Autocomplete, TextField, createFilterOptions } from '@mui/material';
import type { JSX } from 'react';

import type { Album } from '../../api/rainwave';

// A station can have thousands of albums, so only the first matches are rendered.
const filterOptions = createFilterOptions<Album>({ limit: 100 });

interface AlbumPickerProps {
  albums: Album[];
  value: Album | null;
  onChange: (album: Album | null) => void;
}

export function AlbumPicker({ albums, value, onChange }: AlbumPickerProps): JSX.Element {
  return (
    <Autocomplete
      options={albums}
      value={value}
      onChange={(_event, album): void => onChange(album)}
      filterOptions={filterOptions}
      getOptionLabel={(album): string => album.album_name}
      getOptionKey={(album): number => album.album_id}
      isOptionEqualToValue={(a, b): boolean => a.album_id === b.album_id}
      renderInput={(params) => <TextField {...params} label="Find an album" />}
    />
  );
}
