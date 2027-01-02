import { TextField } from '@mui/material';
import type { JSX } from 'react';
import { useState } from 'react';

import { postRainwave, type PowerHour } from '../../api/rainwave';
import { fromEpochSeconds, toEpochSeconds } from '../../api/time';
import { FormDialog } from '../../components/FormDialog';
import { ZonedDateTimeField } from '../../components/ZonedDateTimeField';
import type { PowerHourMutation } from './usePowerHourMutation';

export type EditField = 'name' | 'start' | 'url';

const titles = { name: 'Rename', start: 'Change start time', url: 'Change URL' };

interface EditPowerHourDialogProps {
  field: EditField;
  powerHour: PowerHour;
  mutation: PowerHourMutation;
  onClose: () => void;
}

export function EditPowerHourDialog(props: EditPowerHourDialogProps): JSX.Element {
  const { field, powerHour, mutation } = props;
  const { sched_id, sid, sched_start } = powerHour;
  const [text, setText] = useState(
    (field === 'url' ? powerHour.sched_url : powerHour.sched_name) ?? '',
  );
  const [start, setStart] = useState(() =>
    sched_start === null ? null : fromEpochSeconds(sched_start),
  );
  const invalid = (field === 'name' && !text.trim()) || (field === 'start' && !start);

  const save = (): void => {
    const actions = {
      name: () =>
        postRainwave('/admin/change_power_hour_name', { sched_id, name: text.trim() }, sid),
      url: () =>
        postRainwave('/admin/change_power_hour_url', { sched_id, url: text.trim() || null }, sid),
      start: () =>
        postRainwave(
          '/admin/change_power_hour_start_time',
          { sched_id, utc_time: toEpochSeconds(start as Temporal.ZonedDateTime) },
          sid,
        ),
    };

    mutation.mutate(actions[field], { onSuccess: props.onClose });
  };

  return (
    <FormDialog
      title={titles[field]}
      submitLabel="Save"
      submitDisabled={invalid || mutation.isPending}
      error={mutation.error}
      onSubmit={save}
      onClose={props.onClose}
    >
      {field === 'start' ? (
        <ZonedDateTimeField label="Start" value={start} onChange={setStart} />
      ) : (
        <TextField
          autoFocus
          label={field === 'url' ? 'URL' : 'Name'}
          value={text}
          onChange={(event): void => setText(event.target.value)}
        />
      )}
    </FormDialog>
  );
}
