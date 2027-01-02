import { queryOptions } from '@tanstack/react-query';

import { postRainwave } from '../../api/rainwave';

export function albumsQuery(sid: number) {
  return queryOptions({
    queryKey: ['admin', 'albums', sid],
    queryFn: () => postRainwave('/admin/albums', { sid }, sid),
  });
}

export function albumSongsQuery(sid: number, albumId: number) {
  return queryOptions({
    queryKey: ['admin', 'album-songs', sid, albumId],
    queryFn: () => postRainwave('/admin/album_songs', { sid, album_id: albumId }, sid),
  });
}
