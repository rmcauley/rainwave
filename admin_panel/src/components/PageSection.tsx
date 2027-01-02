import { Paper, Stack, Typography } from '@mui/material';
import type { JSX, ReactNode } from 'react';

interface PageSectionProps {
  title: string;
  children: ReactNode;
}

export function PageSection({ title, children }: PageSectionProps): JSX.Element {
  return (
    <Paper sx={{ p: 2.5 }}>
      <Stack spacing={2}>
        <Typography variant="h5">{title}</Typography>
        {children}
      </Stack>
    </Paper>
  );
}
