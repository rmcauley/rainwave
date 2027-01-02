import { Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { JSX } from 'react';

import { postRainwave, type PowerHour } from '../../api/rainwave';
import { FormDialog } from '../../components/FormDialog';

interface DeletePowerHourDialogProps {
  powerHour: PowerHour;
  onClose: () => void;
}

export function DeletePowerHourDialog(props: DeletePowerHourDialogProps): JSX.Element {
  const { sched_id, sid, sched_name } = props.powerHour;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => postRainwave('/admin/delete_power_hour', { sched_id }, sid),
    onSuccess: async () => {
      await navigate({ to: '/power-hours' });
      queryClient.removeQueries({ queryKey: ['admin', 'power-hour', sched_id] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'power-hours'] });
    },
  });

  return (
    <FormDialog
      title="Delete Power Hour"
      submitLabel="Delete"
      submitDisabled={mutation.isPending}
      error={mutation.error}
      onSubmit={(): void => mutation.mutate()}
      onClose={props.onClose}
    >
      <Typography>{`Delete "${sched_name ?? sched_id}"? This cannot be undone.`}</Typography>
    </FormDialog>
  );
}
