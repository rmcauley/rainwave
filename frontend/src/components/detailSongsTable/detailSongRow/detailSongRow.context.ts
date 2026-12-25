import type { components } from '../../../rainwaveApi/rainwave-openapi';

type AlbumSongWithAlbumId = components['schemas']['album']['songs'][number] & { album_id: number };

type DetailSong =
  | components['schemas']['songs'][number]
  | AlbumSongWithAlbumId
  | components['schemas']['_song_in_cross_station_query'];

interface detailSongRowContext {
  song: DetailSong & {
    artist_parseable?: components['schemas']['album']['songs'][number]['artist_parseable'];
  };
  power: boolean;
  artists: Array<components['schemas']['_artist']>;
}

export type { detailSongRowContext, DetailSong, AlbumSongWithAlbumId };
