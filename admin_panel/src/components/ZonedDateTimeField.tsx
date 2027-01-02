import { Stack } from '@mui/material';
import { DateTimePicker } from '@mui/x-date-pickers';
import { TemporalZonedDateTimeProvider } from 'mui-temporal-pickers';
import type { JSX } from 'react';

import { toEpochSeconds } from '../api/time';
import { ZonedTimes } from './ZonedTimes';

interface ZonedDateTimeFieldProps {
  label: string;
  value: Temporal.ZonedDateTime | null;
  onChange: (value: Temporal.ZonedDateTime | null) => void;
}

// Picks a browser local time and previews it in all three zones.
export function ZonedDateTimeField(props: ZonedDateTimeFieldProps): JSX.Element {
  return (
    <Stack spacing={1}>
      <TemporalZonedDateTimeProvider>
        <DateTimePicker
          label={props.label}
          value={props.value}
          onChange={props.onChange}
          format="yyyy-MM-dd HH:mm"
          ampm={false}
        />
      </TemporalZonedDateTimeProvider>
      <ZonedTimes epoch={props.value ? toEpochSeconds(props.value) : null} />
    </Stack>
  );
}
