import { Alert } from '@mui/material';
import { createFileRoute } from '@tanstack/react-router';
import type { JSX } from 'react';

export const Route = createFileRoute('/albums/')({ component: NoSelection });

function NoSelection(): JSX.Element {
  return <Alert severity="info">Select an album to see its songs and art.</Alert>;
}
