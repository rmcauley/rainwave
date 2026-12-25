import type { RainwaveResponse } from '../../rainwaveApi/types';
import type { detailSongRow } from '../detailSongsTable/detailSongRow/detailSongRow';
import type { DetailSong } from '../detailSongsTable/detailSongRow/detailSongRow.context';

type DetailRoute = 'album' | 'artist' | 'group' | 'listener';
type DetailSongRow = { song: DetailSong; row: ReturnType<typeof detailSongRow> };
type DetailRenderer<T extends DetailRoute> = (payload: RainwaveResponse<T>) => {
  header: string;
  body: HTMLElement | DocumentFragment;
  detailSongRows: DetailSongRow[];
};

type DetailRenderers = {
  [K in DetailRoute]: DetailRenderer<K>;
};

export type { DetailRenderers, DetailRoute, DetailSongRow, DetailRenderer };
