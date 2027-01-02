import { Alert } from '@mui/material';
import type { JSX } from 'react';

import { RainwaveApiError } from '../api/rainwave';

export function RainwaveErrorAlert({ error }: { error: unknown }): JSX.Element {
  if (error instanceof RainwaveApiError) {
    const detail = error.tlKey ? ` (${error.tlKey})` : '';

    return <Alert severity="error">{`${error.message}${detail}`}</Alert>;
  }

  return <Alert severity="error">The request failed.</Alert>;
}
