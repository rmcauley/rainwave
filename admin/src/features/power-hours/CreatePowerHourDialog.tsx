import { FormControlLabel, Switch, TextField } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { JSX } from 'react';
import { useState } from 'react';

import { postRainwave } from '../../api/rainwave';
import { toEpochSeconds } from '../../api/time';
import { FormDialog } from '../../components/FormDialog';
import { StationSelect } from '../../components/StationSelect';
import { ZonedDateTimeField } from '../../components/ZonedDateTimeField';

export function CreatePowerHourDialog({ onClose }: { onClose: () => void }): JSX.Element {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [sid, setSid] = useState(1);
  const [url, setUrl] = useState('');
  const [fillUnrated, setFillUnrated] = useState(false);
  const [start, setStart] = useState<Temporal.ZonedDateTime | null>(() =>
    Temporal.Now.zonedDateTimeISO().add({ days: 1 }).round({
      smallestUnit: 'hour',
      roundingMode: 'floor',
    }),
  );
  const [end, setEnd] = useState(() => start?.add({ hours: 1 }) ?? null);
  const valid = name.trim() && start && end && Temporal.ZonedDateTime.compare(start, end) < 0;

  // Moving the start keeps the length.
  const changeStart = (newStart: Temporal.ZonedDateTime | null): void => {
    if (newStart && start && end) {
      setEnd(newStart.add({ seconds: toEpochSeconds(end) - toEpochSeconds(start) }));
    }
    setStart(newStart);
  };

  const mutation = useMutation({
    mutationFn: (body: { start_utc_time: number; end_utc_time: number }) =>
      postRainwave(
        '/admin/create_power_hour',
        { ...body, name: name.trim(), url: url.trim() || null, fill_unrated: fillUnrated, sid },
        sid,
      ),
    onSuccess: async ({ admin_power_hour }) => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'power-hours'] });
      onClose();
      await navigate({
        to: '/power-hours/$schedId',
        params: { schedId: String(admin_power_hour.sched_id) },
        search: { sid: admin_power_hour.sid },
      });
    },
  });

  return (
    <FormDialog
      title="Create Power Hour"
      submitLabel="Create"
      submitDisabled={!valid || mutation.isPending}
      error={mutation.error}
      onClose={onClose}
      onSubmit={(): void => {
        if (valid) {
          mutation.mutate({
            start_utc_time: toEpochSeconds(start),
            end_utc_time: toEpochSeconds(end),
          });
        }
      }}
    >
      <TextField
        label="Name"
        value={name}
        onChange={(event): void => setName(event.target.value)}
      />
      <StationSelect sid={sid} onChange={setSid} />
      <TextField label="URL" value={url} onChange={(event): void => setUrl(event.target.value)} />
      <ZonedDateTimeField label="Start" value={start} onChange={changeStart} />
      <ZonedDateTimeField label="End" value={end} onChange={setEnd} />
      <FormControlLabel
        control={
          <Switch
            checked={fillUnrated}
            onChange={(event): void => setFillUnrated(event.target.checked)}
          />
        }
        label="Fill with unrated songs"
      />
    </FormDialog>
  );
}
