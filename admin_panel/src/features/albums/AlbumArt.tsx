import { Box, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';

import { postRainwave } from '../../api/rainwave';
import { RainwaveErrorAlert } from '../../components/RainwaveErrorAlert';
import { stationName } from '../../stations';

export function AlbumArt({ albumId, sid }: { albumId: number; sid: number }): JSX.Element | null {
  const query = useQuery({
    queryKey: ['admin', 'album-art', albumId],
    queryFn: () => postRainwave('/admin/album_art', { album_id: albumId }, sid),
  });

  if (query.error) {
    return <RainwaveErrorAlert error={query.error} />;
  }

  return (
    <Box sx={{ display: 'flex', gap: 2 }}>
      {query.data?.admin_album_art.map((item) => (
        <figure key={item.sid} style={{ margin: 0 }}>
          {item.album_art ? (
            <img src={`${item.album_art}_320.jpg`} alt="" width={120} height={120} />
          ) : (
            <Box
              sx={{
                width: 120,
                height: 120,
                display: 'grid',
                placeItems: 'center',
                bgcolor: 'action.hover',
              }}
            >
              <Typography variant="body2">No art</Typography>
            </Box>
          )}
          <Typography component="figcaption" variant="body2">
            {stationName(item.sid)}
          </Typography>
        </figure>
      ))}
    </Box>
  );
}
