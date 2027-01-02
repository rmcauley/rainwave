import { Box, Typography } from '@mui/material';
import type { JSX } from 'react';

import { LONDON_ZONE, TORONTO_ZONE, formatInZone } from '../api/time';

export function ZonedTimes({ epoch }: { epoch: number | null }): JSX.Element {
  if (epoch === null) {
    return <Typography variant="body2">Not set</Typography>;
  }

  const zones = [
    { label: 'Local', zone: Temporal.Now.timeZoneId() },
    { label: 'Toronto', zone: TORONTO_ZONE },
    { label: 'London', zone: LONDON_ZONE },
  ];

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'max-content max-content', columnGap: 1 }}>
      {zones.map(({ label, zone }) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="body2">{formatInZone(epoch, zone)}</Typography>
        </Box>
      ))}
    </Box>
  );
}
