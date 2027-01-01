import re
import time
from typing import Any, cast
import urllib.parse

import fastsimdjson

from api.handler_classes.rainwave_handler import RainwaveHandler
from api.helpers.public_relays import api_relays
from api.helpers.station_list import station_list
from api.helpers.get_station_info import get_station_info
from api.rainwave_typeddicts import BootstrapResponse
from common.db.cursor import get_cursor
import common.locale.locale
from api.handle_url import handle_api_url

from common import config, stations
from common.user.model.anonymous_user import AnonymousUser
from common.user.model.user_base import UserBase

STATION_REGEX = "|".join(
    stream_filename for stream_filename in stations.stream_filename_to_sid.keys()
)
STATION_URL_REGEX = "/(?P<station>{})?/?(?:index.html)?".format(STATION_REGEX)
STATION_URL_REGEX_COMPILED = re.compile(STATION_URL_REGEX)


@handle_api_url("bootstrap")
class Bootstrap(RainwaveHandler):
    content_type = "text/javascript"
    description = (
        "Bootstrap a Rainwave client.  Provides user info, API key, station info, relay info, and more.  "
        "If you run a GET query to this URL, you will receive a Javascript file containing a single variable called BOOTSTRAP.  While this is largely intended for the purposes of the main site, you may use this.  "
        "If you run a POST query to this URL, you will receive a JSON object of the same data."
    )
    auth_required = False
    sid_required = False

    @property
    def return_name(self):
        return "error"

    def set_default_headers(self) -> None:
        # This request sets the content_type based on
        # whether it is GET or POST, so we must override the
        # parent class set_default_headers to not set content_type here.
        pass

    async def prepare(self):
        referer = self.request.headers.get("Referer")
        if referer:
            referer_path = urllib.parse.urlparse(referer).path
            referer_match = STATION_URL_REGEX_COMPILED.search(referer_path)
            if (
                referer_match
                and referer_match.group("station")
                and stations.stream_filename_to_sid.get(referer_match.group("station"))
            ):
                self.sid = (
                    stations.stream_filename_to_sid.get(referer_match.group("station"))
                    or config.default_station
                )

        await super().prepare()

        if not self.optional_user:
            async with get_cursor() as cursor:
                self.optional_user = (
                    await AnonymousUser.create_anonymous_user_with_api_key(
                        cursor, self.sid, cast(str, self.request.remote_ip)
                    )
                )

    def write_error(self, status_code: int, **kwargs: Any) -> None:
        self.set_header("Content-Type", "application/json")
        super().write_error(status_code, **kwargs)

    async def get(self):
        payload = await self._make_payload()
        self.set_header("Content-Type", "text/javascript")
        self.write("var BOOTSTRAP=")
        self.write(fastsimdjson.dumpb(payload))
        self.write(";if(window.rainwaveInit){window.rainwaveInit();}")

    async def post(self):
        payload = await self._make_payload()
        self.set_header("Content-Type", "application/json")
        self.write(fastsimdjson.dumpb(payload))

    async def _make_payload(self) -> BootstrapResponse:
        # prepare() always creates a user if there is none
        user = cast(UserBase, self.optional_user)
        async with get_cursor() as cursor:
            station_state = await get_station_info(
                cursor, user, self.sid, include_live_voting=True
            )
        return {
            # Only bootstrap gives out the API key, which clients need to
            # authenticate every other request with.
            "user": {
                **user.to_api_with_private_data(),
                "api_key": user.private_data["api_key"],
            },
            **station_state,
            "api_info": {
                "exectime": time.monotonic() - self.startclock,
                "time": int(time.time()),
            },
            "build_version": 1000,
            "locale": self.locale.code,
            "locales": common.locale.locale.locale_names,
            "cookie_domain": config.cookie_domain,
            "websocket_host": config.websocket_host,
            "stream_filename": config.stations[self.sid]["stream_filename"],
            "station_list": station_list,
            "relays": api_relays[self.sid],
        }
