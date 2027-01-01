from api.handle_url import handle_api_url
from api.handler_classes.api_handler import APIHandler
from api.helpers.get_info_response import get_info_response, get_requested_lists
from api.rainwave_return_key_to_open_api import RainwaveResponseKey
from common.db.cursor import get_cursor


@handle_api_url("info")
class InfoRequest(APIHandler):
    auth_required = False
    description = "Returns current user and station information.  Add all_albums, all_artists, all_groups, or current_listeners to the request to have those lists added to the response. (will slow down your request)"
    allow_cors = True
    allow_get = True

    @property
    def return_name(cls) -> RainwaveResponseKey:
        # Only used during an error for this endpoint, nothing else uses
        # the "return_name" property on this.
        return "error"

    async def post(self):
        async with get_cursor() as cursor:
            self.response = {
                **await get_info_response(
                    cursor,
                    self.optional_user,
                    self.sid,
                    get_requested_lists(self.get_request_data()),
                )
            }
