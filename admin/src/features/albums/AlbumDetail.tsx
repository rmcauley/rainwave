import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';
import { useState } from 'react';

import { postRainwave } from '../../api/rainwave';
import { PageSection } from '../../components/PageSection';
import { RainwaveErrorAlert } from '../../components/RainwaveErrorAlert';
import { stationName } from '../../stations';
import { AlbumArt } from './AlbumArt';
import { CooldownDialog } from './CooldownDialog';
import { albumSongsQuery, albumsQuery } from './queries';
import { SongList } from './SongList';

export function AlbumDetail({ albumId, sid }: { albumId: number; sid: number }): JSX.Element {
  const [editing, setEditing] = useState(false);
  const albums = useQuery(albumsQuery(sid));
  const songs = useQuery(albumSongsQuery(sid, albumId));
  const album = albums.data?.admin_albums.find((item) => item.album_id === albumId);
  const error = albums.error ?? songs.error;

  if (error) {
    return <RainwaveErrorAlert error={error} />;
  }

  if (!albums.data || !songs.data) {
    return <CircularProgress />;
  }

  if (!album) {
    return <Typography>This album is not on this station.</Typography>;
  }

  return (
    <PageSection title={album.album_name}>
      <AlbumArt albumId={albumId} sid={sid} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Typography>
          {`Album cooldown on ${stationName(sid)}: multiplier ${album.album_cool_multiply ?? 'none'}, override ${
            album.album_cool_override ?? 'none'
          }`}
        </Typography>
        <Button variant="outlined" onClick={(): void => setEditing(true)}>
          Album cooldown
        </Button>
      </Box>
      <Stack>
        <Typography variant="h6">Songs</Typography>
        <SongList songs={songs.data.admin_album_songs} sid={sid} />
      </Stack>
      {editing ? (
        <CooldownDialog
          title={`Cooldown for ${album.album_name}`}
          note={`Blank fields stay unchanged, Reset restores both values, and album cooldown applies to ${stationName(sid)} only.`}
          onSet={(multiply, override) =>
            postRainwave(
              '/admin/set_album_cooldown',
              { album_id: albumId, multiply, override },
              sid,
            )
          }
          onReset={() => postRainwave('/admin/reset_album_cooldown', { album_id: albumId }, sid)}
          onClose={(): void => setEditing(false)}
        />
      ) : null}
    </PageSection>
  );
}
