import { Button, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';
import { useState } from 'react';

import { postRainwave, type Album, type PowerHour } from '../../api/rainwave';
import { RainwaveErrorAlert } from '../../components/RainwaveErrorAlert';
import { AlbumPicker } from '../albums/AlbumPicker';
import { albumSongsQuery, albumsQuery } from '../albums/queries';
import { AddById } from './AddById';
import type { PowerHourMutation } from './usePowerHourMutation';

interface AddSongsProps {
  powerHour: PowerHour;
  mutation: PowerHourMutation;
}

export function AddSongs({ powerHour, mutation }: AddSongsProps): JSX.Element {
  const { sched_id, sid } = powerHour;
  const [album, setAlbum] = useState<Album | null>(null);
  const albums = useQuery(albumsQuery(sid));
  const songs = useQuery({
    ...albumSongsQuery(sid, album?.album_id ?? 0),
    enabled: album !== null,
  });

  const addSong = (song_id: number): void =>
    mutation.mutate(() =>
      postRainwave('/admin/add_song_to_power_hour', { sched_id, song_id }, sid),
    );
  const addAlbum = (album_id: number): void =>
    mutation.mutate(() =>
      postRainwave('/admin/add_album_to_power_hour', { sched_id, album_id }, sid),
    );

  return (
    <Stack spacing={2}>
      <Typography variant="h6">Add songs</Typography>
      {albums.error ? <RainwaveErrorAlert error={albums.error} /> : null}
      <AlbumPicker albums={albums.data?.admin_albums ?? []} value={album} onChange={setAlbum} />
      {songs.error ? <RainwaveErrorAlert error={songs.error} /> : null}
      {album && songs.data ? (
        <>
          <Button
            variant="contained"
            sx={{ alignSelf: 'flex-start' }}
            disabled={mutation.isPending}
            onClick={(): void => addAlbum(album.album_id)}
          >
            Add whole album
          </Button>
          <List dense sx={{ maxHeight: 360, overflow: 'auto' }}>
            {songs.data.admin_album_songs.map((song) => (
              <ListItem
                key={song.song_id}
                divider
                secondaryAction={
                  <Button disabled={mutation.isPending} onClick={(): void => addSong(song.song_id)}>
                    Add
                  </Button>
                }
              >
                <ListItemText primary={song.song_filename} secondary={`ID ${song.song_id}`} />
              </ListItem>
            ))}
          </List>
        </>
      ) : null}
      <Stack direction="row" spacing={3}>
        <AddById label="Song ID" disabled={mutation.isPending} onAdd={addSong} />
        <AddById label="Album ID" disabled={mutation.isPending} onAdd={addAlbum} />
      </Stack>
    </Stack>
  );
}
