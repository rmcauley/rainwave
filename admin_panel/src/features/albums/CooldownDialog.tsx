import { Button, TextField, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { JSX } from 'react';
import { useState } from 'react';

import { FormDialog } from '../../components/FormDialog';

interface CooldownDialogProps {
  title: string;
  note: string;
  onSet: (multiply: number | null, override: number | null) => Promise<unknown>;
  onReset: () => Promise<unknown>;
  onClose: () => void;
}

export function CooldownDialog(props: CooldownDialogProps): JSX.Element {
  const queryClient = useQueryClient();
  const [multiply, setMultiply] = useState('');
  const [override, setOverride] = useState('');
  const multiplyValid = multiply === '' || /^\d+(\.\d+)?$/.test(multiply);
  const overrideValid = override === '' || /^\d+$/.test(override);
  const mutation = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'albums'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'album-songs'] });
      props.onClose();
    },
  });

  return (
    <FormDialog
      title={props.title}
      submitLabel="Set"
      submitDisabled={
        !multiplyValid || !overrideValid || (!multiply && !override) || mutation.isPending
      }
      error={mutation.error}
      onClose={props.onClose}
      onSubmit={(): void =>
        mutation.mutate(() =>
          props.onSet(multiply ? Number(multiply) : null, override ? Number(override) : null),
        )
      }
      extraActions={
        <Button
          color="warning"
          disabled={mutation.isPending}
          onClick={(): void => mutation.mutate(props.onReset)}
        >
          Reset
        </Button>
      }
    >
      <Typography variant="body2">{props.note}</Typography>
      <TextField
        label="Multiplier"
        value={multiply}
        error={!multiplyValid}
        onChange={(event): void => setMultiply(event.target.value)}
      />
      <TextField
        label="Override (seconds)"
        value={override}
        error={!overrideValid}
        onChange={(event): void => setOverride(event.target.value)}
      />
    </FormDialog>
  );
}
