import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from '@mui/material';
import type { JSX, ReactNode, SubmitEvent } from 'react';

import { RainwaveErrorAlert } from './RainwaveErrorAlert';

interface FormDialogProps {
  title: string;
  submitLabel: string;
  submitDisabled?: boolean;
  error: unknown;
  onSubmit: () => void;
  onClose: () => void;
  extraActions?: ReactNode;
  children: ReactNode;
}

export function FormDialog(props: FormDialogProps): JSX.Element {
  const handleSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    props.onSubmit();
  };

  return (
    <Dialog open onClose={props.onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{props.title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {props.children}
            {props.error ? <RainwaveErrorAlert error={props.error} /> : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          {props.extraActions}
          <Button onClick={props.onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={props.submitDisabled}>
            {props.submitLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
