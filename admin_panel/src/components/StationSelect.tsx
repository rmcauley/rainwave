import { MenuItem, TextField } from '@mui/material';
import type { JSX } from 'react';

import { STATIONS } from '../stations';

interface StationSelectProps {
  sid: number;
  onChange: (sid: number) => void;
}

export function StationSelect({ sid, onChange }: StationSelectProps): JSX.Element {
  return (
    <TextField
      select
      label="Station"
      value={sid}
      onChange={(event): void => onChange(Number(event.target.value))}
      sx={{ minWidth: 220 }}
    >
      {STATIONS.map((station) => (
        <MenuItem key={station.sid} value={station.sid}>
          {station.name}
        </MenuItem>
      ))}
    </TextField>
  );
}
