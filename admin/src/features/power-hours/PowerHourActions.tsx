import { Button, Stack } from '@mui/material';
import type { JSX } from 'react';
import { useState } from 'react';

import { postRainwave, type PowerHour } from '../../api/rainwave';
import { DeletePowerHourDialog } from './DeletePowerHourDialog';
import { EditPowerHourDialog, type EditField } from './EditPowerHourDialog';
import type { PowerHourMutation } from './usePowerHourMutation';

interface PowerHourActionsProps {
  powerHour: PowerHour;
  mutation: PowerHourMutation;
}

export function PowerHourActions({ powerHour, mutation }: PowerHourActionsProps): JSX.Element {
  const [editing, setEditing] = useState<EditField | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { sched_id, sid } = powerHour;

  const run = (
    path:
      | '/admin/duplicate_power_hour'
      | '/admin/europify_power_hour'
      | '/admin/shuffle_power_hour',
  ): void => mutation.mutate(() => postRainwave(path, { sched_id }, sid));

  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
      <Button variant="outlined" onClick={(): void => setEditing('name')}>
        Rename
      </Button>
      <Button variant="outlined" onClick={(): void => setEditing('start')}>
        Change start
      </Button>
      <Button variant="outlined" onClick={(): void => setEditing('url')}>
        Change URL
      </Button>
      <Button
        variant="outlined"
        disabled={mutation.isPending}
        onClick={(): void => run('/admin/duplicate_power_hour')}
      >
        Duplicate
      </Button>
      <Button
        variant="outlined"
        disabled={mutation.isPending}
        onClick={(): void => run('/admin/europify_power_hour')}
      >
        Europify
      </Button>
      <Button
        variant="outlined"
        disabled={mutation.isPending}
        onClick={(): void => run('/admin/shuffle_power_hour')}
      >
        Shuffle
      </Button>
      <Button variant="outlined" color="error" onClick={(): void => setDeleting(true)}>
        Delete
      </Button>
      {editing ? (
        <EditPowerHourDialog
          field={editing}
          powerHour={powerHour}
          mutation={mutation}
          onClose={(): void => setEditing(null)}
        />
      ) : null}
      {deleting ? (
        <DeletePowerHourDialog powerHour={powerHour} onClose={(): void => setDeleting(false)} />
      ) : null}
    </Stack>
  );
}
