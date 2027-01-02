import { Alert, Chip, CircularProgress, Link, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';

import { postRainwave } from '../../api/rainwave';
import { formatDuration } from '../../api/time';
import { PageSection } from '../../components/PageSection';
import { RainwaveErrorAlert } from '../../components/RainwaveErrorAlert';
import { ZonedTimes } from '../../components/ZonedTimes';
import { stationName } from '../../stations';
import { AddSongs } from './AddSongs';
import { PowerHourActions } from './PowerHourActions';
import { SongTable } from './SongTable';
import { usePowerHourMutation } from './usePowerHourMutation';

export function PowerHourDetail({ schedId, sid }: { schedId: number; sid: number }): JSX.Element {
  const mutation = usePowerHourMutation(schedId);
  const query = useQuery({
    queryKey: ['admin', 'power-hour', schedId],
    queryFn: () => postRainwave('/admin/power_hour', { sched_id: schedId }, sid),
  });

  if (query.error) {
    return <RainwaveErrorAlert error={query.error} />;
  }

  if (!query.data) {
    return <CircularProgress />;
  }

  const powerHour = query.data.admin_power_hour;
  const songs = powerHour.songs ?? [];
  const songLength = songs.reduce((total, song) => total + song.song_length, 0);
  const scheduled = (powerHour.sched_end ?? 0) - (powerHour.sched_start ?? 0);

  return (
    <PageSection title={powerHour.sched_name ?? 'Unnamed Power Hour'}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Chip label={stationName(powerHour.sid)} />
        <Chip label={`ID ${powerHour.sched_id}`} />
        {powerHour.sched_used ? <Chip color="warning" label="Used" /> : null}
        {powerHour.sched_url ? (
          <Link href={powerHour.sched_url} target="_blank" rel="noreferrer">
            {powerHour.sched_url}
          </Link>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No URL
          </Typography>
        )}
      </Stack>
      <Stack direction="row" spacing={6}>
        <div>
          <Typography variant="subtitle2">Start</Typography>
          <ZonedTimes epoch={powerHour.sched_start} />
        </div>
        <div>
          <Typography variant="subtitle2">End</Typography>
          <ZonedTimes epoch={powerHour.sched_end} />
        </div>
      </Stack>
      <Typography>
        {`${songs.length} songs, ${formatDuration(songLength)} total. Scheduled length: ${
          scheduled > 0 ? formatDuration(scheduled) : 'none'
        }.`}
      </Typography>
      {powerHour.sched_used ? (
        <Alert severity="info">Used Power Hours cannot be edited.</Alert>
      ) : (
        <PowerHourActions powerHour={powerHour} mutation={mutation} />
      )}
      {mutation.error ? <RainwaveErrorAlert error={mutation.error} /> : null}
      <SongTable powerHour={powerHour} mutation={mutation} />
      {powerHour.sched_used ? null : <AddSongs powerHour={powerHour} mutation={mutation} />}
    </PageSection>
  );
}
