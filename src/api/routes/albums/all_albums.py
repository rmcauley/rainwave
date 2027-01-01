from api.handle_url import handle_api_url
from api.handler_classes.api_handler import APIHandler
from api.helpers.get_all_albums import get_all_albums
from api.rainwave_return_key_to_open_api import RainwaveResponseKey
from common.db.cursor import get_cursor


@handle_api_url("all_albums")
class AllAlbumsHandler(APIHandler):
    description = "Returns all albums on the station playlist."

    @property
    def return_name(self) -> RainwaveResponseKey:
        return "all_albums"

    async def post(self):
        async with get_cursor() as cursor:
            user_id = self.optional_user.id if self.optional_user else 1
            self.response["all_albums"] = await get_all_albums(
                cursor, self.sid, user_id
            )
