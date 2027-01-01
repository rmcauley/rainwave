from api.helpers.cached_all_artists import cached_all_artists
from api.helpers.cached_all_groups import cached_all_groups
from api.helpers.get_all_albums import get_all_albums
from api.helpers.get_station_info import get_station_info
from api.rainwave_typeddicts import InfoResponse
from common.db.cursor import RainwaveCursor
from common.listeners.get_all_listeners import get_listeners_dict
from common.user.model.user_base import UserBase


async def get_info_response(
    cursor: RainwaveCursor,
    optional_user: UserBase | None,
    sid: int,
    requested_lists: set[str],
) -> InfoResponse:
    """
    What the "info" and "sync" requests reply with.  Clients can ask for complete lists
    to be added by naming them in requested_lists.
    """
    response: InfoResponse = {
        **await get_station_info(cursor, optional_user, sid, include_live_voting=False),
    }
    if optional_user:
        response["user"] = optional_user.to_api_with_private_data()

    if "all_albums" in requested_lists:
        response.pop("album_diff", None)
        response["all_albums"] = await get_all_albums(
            cursor, sid, optional_user.id if optional_user else 1
        )
    if "all_artists" in requested_lists:
        response["all_artists"] = cached_all_artists[sid]
    if "all_groups" in requested_lists:
        response["all_groups"] = cached_all_groups[sid]
    if "current_listeners" in requested_lists:
        response["current_listeners"] = await get_listeners_dict(cursor, sid)

    return response


def get_requested_lists(request_data: dict[str, object]) -> set[str]:
    return {
        key
        for key, value in request_data.items()
        if value not in (False, "false", "False")
    }
