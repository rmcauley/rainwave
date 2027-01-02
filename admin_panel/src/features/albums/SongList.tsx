import {
  Button,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { JSX } from 'react';
import { useState } from 'react';

import { postRainwave, type AlbumSong } from '../../api/rainwave';
import { RainwaveErrorAlert } from '../../components/RainwaveErrorAlert';
import { CooldownDialog } from './CooldownDialog';

export function SongList({ songs, sid }: { songs: AlbumSong[]; sid: number }): JSX.Element {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AlbumSong | null>(null);
  const requestOnly = useMutation({
    mutationFn: (body: { song_id: number; request_only: boolean }) =>
      postRainwave('/admin/set_song_request_only', { ...body, sid }, sid),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'album-songs'] }),
  });

  return (
    <>
      {requestOnly.error ? <RainwaveErrorAlert error={requestOnly.error} /> : null}
      <TableContainer sx={{ maxHeight: 600 }}>
        <Table size="small" stickyHeader aria-label="Album songs">
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Filename</TableCell>
              <TableCell>Rating</TableCell>
              <TableCell>Ratings</TableCell>
              <TableCell>Cooldown x</TableCell>
              <TableCell>Override (s)</TableCell>
              <TableCell>Request only</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {songs.map((song) => (
              <TableRow key={song.song_id} hover>
                <TableCell>{song.song_id}</TableCell>
                <TableCell sx={{ wordBreak: 'break-all' }}>{song.song_filename}</TableCell>
                <TableCell>{song.rating}</TableCell>
                <TableCell>{song.rating_count}</TableCell>
                <TableCell>{song.song_cool_multiply}</TableCell>
                <TableCell>{song.song_cool_override}</TableCell>
                <TableCell>
                  <Switch
                    checked={song.song_request_only}
                    disabled={requestOnly.isPending}
                    slotProps={{ input: { 'aria-label': `Request only ${song.song_id}` } }}
                    onChange={(event): void =>
                      requestOnly.mutate({
                        song_id: song.song_id,
                        request_only: event.target.checked,
                      })
                    }
                  />
                </TableCell>
                <TableCell>
                  <Button onClick={(): void => setEditing(song)}>Cooldown</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {editing ? (
        <CooldownDialog
          title={`Cooldown for song ${editing.song_id}`}
          note="Blank fields stay unchanged, Reset restores both values, and song cooldown applies to every station."
          onSet={(multiply, override) =>
            postRainwave(
              '/admin/set_song_cooldown',
              { song_id: editing.song_id, multiply, override },
              sid,
            )
          }
          onReset={() =>
            postRainwave('/admin/reset_song_cooldown', { song_id: editing.song_id }, sid)
          }
          onClose={(): void => setEditing(null)}
        />
      ) : null}
    </>
  );
}
