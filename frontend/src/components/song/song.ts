import { preferences } from '../../preferences/preferences';
import { api } from '../../rainwaveApi/api';
import { setAlbumArt } from '../albumArt/albumArt';
import { AlbumFave } from '../fave/albumFave/albumFave';
import { SongFave } from '../fave/songFave/songFave';
import { AlbumRating } from '../ratings/albumRating/albumRating';
import { SongRating } from '../ratings/songRating/songRating';
import type { songContext } from './song.context';
import { songTemplate } from './song.template';

type SongConstructorData = Omit<songContext, 'isPowerUserMode' | 'sid' | 'userId'>;

const normalModeSongHeight = document.getElementById('normal-song-measure')!.offsetHeight;
const powerModeSongHeight = document.getElementById('power-song-measure')!.offsetHeight;
const songHeight = preferences.store.powerUserMode ? powerModeSongHeight : normalModeSongHeight;

abstract class Song {
  template: ReturnType<typeof songTemplate>;

  protected song: songContext['song'];

  constructor(data: SongConstructorData) {
    this.song = data.song;
    this.template = songTemplate({
      ...data,
      isPowerUserMode: preferences.store.powerUserMode,
      sid: api.sid,
      song: data.song,
      userId: api.userId,
    });
    setAlbumArt(this.template.artImage, this.song.albums[0].art);
    const rating = SongRating.create(this.song.id, this.song);
    this.template.rating.appendChild(rating);
    this.template.fave.appendChild(
      SongFave.create(this.song.id, this.song, this.template.title, rating),
    );
    const albumRating = AlbumRating.create(this.song.albums[0].id, this.song.albums[0]);
    this.template.albumRating.appendChild(albumRating);
    this.template.albumFave.appendChild(
      AlbumFave.create(
        this.song.albums[0].id,
        this.song.albums[0],
        this.template.title,
        albumRating,
      ),
    );
  }
}

export { Song, powerModeSongHeight, normalModeSongHeight, songHeight };
export type { SongConstructorData };
