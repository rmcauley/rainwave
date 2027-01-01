from api.handle_url import handle_api_url
from api.handler_classes.api_handler import APIHandler
from api.rainwave_return_key_to_open_api import RainwaveResponseKey
from common.db.cursor import get_cursor
from common.listeners.get_all_listeners import get_listeners_dict


@handle_api_url("current_listeners")
class CurrentListenersRequest(APIHandler):
    description = "Lists all registered users currently tuned in to a station."
    sid_required = True

    @property
    def return_name(self) -> RainwaveResponseKey:
        return "current_listeners"

    async def post(self):
        async with get_cursor() as cursor:
            self.response["current_listeners"] = await get_listeners_dict(
                cursor, self.sid
            )
