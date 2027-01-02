import { Alert } from '@mui/material';
import { createFileRoute } from '@tanstack/react-router';
import type { JSX } from 'react';

export const Route = createFileRoute('/power-hours/')({ component: NoSelection });

function NoSelection(): JSX.Element {
  return <Alert severity="info">Select a Power Hour to see and edit it.</Alert>;
}
