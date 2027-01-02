import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import {
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { JSX } from 'react';

import { postRainwave, type PowerHour, type PowerHourSong } from '../../api/rainwave';
import { formatDuration } from '../../api/time';
import type { PowerHourMutation } from './usePowerHourMutation';

interface SongTableProps {
  powerHour: PowerHour;
  mutation: PowerHourMutation;
}

function songState(song: PowerHourSong): string {
  if (song.one_up_used) {
    return 'Used';
  }

  return song.one_up_queued ? 'Queued' : '';
}

export function SongTable({ powerHour, mutation }: SongTableProps): JSX.Element {
  const { sched_id, sid, sched_used } = powerHour;
  const songs = powerHour.songs ?? [];
  const disabled = sched_used || mutation.isPending;

  if (!songs.length) {
    return <Typography color="text.secondary">No songs yet.</Typography>;
  }

  const move = (from: number, to: number): void => {
    const ids = songs.map((song) => song.one_up_id);

    ids.splice(to, 0, ...ids.splice(from, 1));
    mutation.mutate(() =>
      postRainwave('/admin/order_power_hour_songs', { sched_id, order: ids.join(',') }, sid),
    );
  };

  const remove = (one_up_id: number): void =>
    mutation.mutate(() => postRainwave('/admin/power_hour_remove_song', { one_up_id }, sid));

  return (
    <TableContainer sx={{ maxHeight: 560 }}>
      <Table size="small" stickyHeader aria-label="Power Hour songs">
        <TableHead>
          <TableRow>
            <TableCell>#</TableCell>
            <TableCell>Song</TableCell>
            <TableCell>Album</TableCell>
            <TableCell>Length</TableCell>
            <TableCell>State</TableCell>
            <TableCell align="right">Order / remove</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {songs.map((song, index) => (
            <TableRow key={song.one_up_id} hover>
              <TableCell>{index + 1}</TableCell>
              <TableCell>{song.song_title}</TableCell>
              <TableCell>{song.album_name}</TableCell>
              <TableCell>{formatDuration(song.song_length)}</TableCell>
              <TableCell>{songState(song)}</TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                <IconButton
                  size="small"
                  aria-label={`Move ${song.song_title} up`}
                  disabled={disabled || index === 0}
                  onClick={(): void => move(index, index - 1)}
                >
                  <ArrowUpwardIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-label={`Move ${song.song_title} down`}
                  disabled={disabled || index === songs.length - 1}
                  onClick={(): void => move(index, index + 1)}
                >
                  <ArrowDownwardIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-label={`Remove ${song.song_title}`}
                  disabled={disabled}
                  onClick={(): void => remove(song.one_up_id)}
                >
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
