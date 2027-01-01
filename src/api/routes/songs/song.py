from typing import cast

from api import rainwave_dto
from api.exceptions import APIException
from api.handle_url import handle_api_url
from api.helpers.rating_preload import attach_rating_to_song, get_rating_preload
from api.rainwave_return_key_to_open_api import RainwaveResponseKey
from api.handler_classes.api_handler import APIHandler
from api.rainwave_typeddicts import ElecBlockedBy, Song
from common.db.cursor import get_cursor
from common.playlist.song.model.song_on_station import (
    SongOnStation,
    SongOnStationNotFoundError,
)


@handle_api_url("song")
class SongHandler(APIHandler):
    description = "Get detailed information about a song."

    @property
    def return_name(self) -> RainwaveResponseKey:
        return "song"

    async def post(self):
        input = self.get_validated_input(rainwave_dto.SongPostRequest)
        async with get_cursor() as cursor:
            try:
                song_on_station = await SongOnStation.load(cursor, input.id, self.sid)
            except SongOnStationNotFoundError:
                raise APIException("song_does_not_exist", status_code=400)
            extra_detail = await song_on_station.load_extra_detail(cursor)
            song: Song = {
                "albums": await song_on_station.to_api_albums(cursor),
                "artist_parseable": song_on_station.data["song_artist_parseable"],
                "artists": song_on_station.to_api_artists(),
                "cool": song_on_station.data["song_cool"],
                "elec_blocked": song_on_station.data["song_elec_blocked"],
                "elec_blocked_by": cast(
                    ElecBlockedBy, song_on_station.data["song_elec_blocked_by"]
                ),
                "fave": False,
                "groups": await song_on_station.to_api_groups(cursor),
                "id": song_on_station.id,
                "length": song_on_station.data["song_length"],
                "link_text": song_on_station.data["song_link_text"],
                "origin_sid": song_on_station.data["song_origin_sid"],
                "rating": round(song_on_station.data["song_rating"], 1),
                "rating_allowed": (
                    True
                    if self.optional_user and self.optional_user.private_data["perks"]
                    else False
                ),
                "rating_count": song_on_station.data["song_rating_count"],
                "rating_rank": extra_detail["song_rating_rank"],
                "rating_rank_percentile": extra_detail["song_rating_rank_percentile"],
                "rating_histogram": extra_detail["song_rating_histogram"],
                "rating_user": None,
                "request_count": 0,
                "request_rank": 0,
                "request_rank_percentile": 0,
                "sid": self.sid,
                "title": song_on_station.data["song_title"],
                "url": song_on_station.data["song_url"],
            }
            if self.optional_user and not self.optional_user.is_anonymous():
                user_id = self.optional_user.id
                ratings = await get_rating_preload(
                    cursor,
                    self.sid,
                    {user_id},
                    [song["id"]],
                    [song["albums"][0]["id"]],
                )
                attach_rating_to_song(
                    ratings.song_ratings_by_user.get(user_id, {}),
                    ratings.album_ratings_by_user.get(user_id, {}),
                    song,
                )
            self.response["song"] = song
