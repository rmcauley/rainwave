import asyncio
import time
from typing import Any

from tornado.iostream import StreamClosedError

from api import fieldtypes
from api.exceptions import APIException, make_api_error
from api.handle_url import handle_api_url
from api.handler_classes.auth_required_handler import AuthRequiredAPIHandler
from api.helpers.get_info_response import get_info_response, get_requested_lists
from api.helpers.sync_waiters import SyncWaiter, sync_waiters_by_sid
from api.helpers.user_to_api_private import user_to_api_private
from api.rainwave_return_key_to_open_api import RainwaveResponse, RainwaveResponseKey
from common import log
from common.cache.station_cache import cache_get_station
from common.cache.timeline_cache import get_timeline_api_cache
from common.db.cursor import get_cursor

# How often to send whitespace, so that nothing between us and the client
# closes the connection for being idle.
KEEP_ALIVE_SECONDS = 20.0
# Media players can connect and disconnect rapidly while tuning in.  Wait for
# that to settle before telling the client about it.
USER_UPDATE_DELAY_SECONDS = 2.0


@handle_api_url("sync")
class SyncRequest(AuthRequiredAPIHandler):
    """
    Long poll for clients that don't use the websocket.  The Android app and the
    stream widget depend on this, including on these details:
     - Errors are in "sync_result".  An offline station is not an HTTP error.
     - Arguments we can't understand are ignored.  For example, the stream widget
       sends known_event_id=0 when it does not know the event yet.
    """

    description = (
        "Presents the same information as the 'info' requests, but will wait until the next song change in order to deliver the information. "
        "Will send whitespace every 20 seconds in a bid to keep the connection alive.  Use offline_ack to have the connection long poll until "
        "the station is back online, and use resync to get all information immediately rather than waiting.  known_event_id can be added "
        "to the request - if the currently playing event ID (i.e. sched_current.id) is different than the one provided, information will be sent immediately. "
        "This allows for gaps inbetween requests to be handled elegantly.  If only the user has changed, e.g. by tuning in, only 'user' is sent."
    )
    _waiter: SyncWaiter | None = None

    @property
    def return_name(self) -> RainwaveResponseKey:
        return "sync_result"

    async def post(self) -> None:
        if self.websocket_handling:
            # Websockets are sent the same information without having to ask.
            raise APIException("invalid_request", status_code=400)

        request_data = self.get_request_data()
        offline_ack = fieldtypes.boolean(request_data.get("offline_ack"))
        resync = fieldtypes.boolean(request_data.get("resync"))
        known_event_id = fieldtypes.positive_integer(request_data.get("known_event_id"))

        if not offline_ack:
            await self._check_station_is_online()

        # Start listening for changes before looking at what is playing, otherwise
        # a song change in between the two would be missed.
        waiter = SyncWaiter(self.user.id, self.user.private_data["listen_key"])
        self._waiter = waiter
        sync_waiters_by_sid[self.sid].add(waiter)
        try:
            send_everything = resync or await self._is_event_outdated(known_event_id)
            if not send_everything:
                await self._wait_for_change(waiter)
                send_everything = waiter.song_changed
            if waiter.disconnected:
                return
            # Don't count the time spent waiting as execution time
            self.startclock = time.monotonic()
            self.response.update(
                await self._get_full_response(get_requested_lists(request_data))
                if send_everything
                else await self._get_user_response()
            )
        except StreamClosedError:
            return
        except APIException as e:
            self._set_status_if_possible(e.status_code)
            self.response = {"sync_result": e.to_api(self.rainwave_locale)}
        except Exception as e:
            log.exception("sync", "Exception during sync.", e)
            self._set_status_if_possible(500)
            self.response = {
                "sync_result": make_api_error(
                    self.rainwave_locale, "internal_error", 500
                )
            }
        finally:
            sync_waiters_by_sid[self.sid].discard(waiter)

    def _set_status_if_possible(self, status_code: int) -> None:
        # It's too late for an HTTP error once whitespace has been sent, which is why
        # clients have to look for errors in sync_result.
        if not self._headers_written:
            self.set_status(status_code)

    async def _check_station_is_online(self) -> None:
        if not await cache_get_station(self.sid, "backend_ok"):
            raise APIException("station_offline")

    async def _is_event_outdated(self, known_event_id: int | None) -> bool:
        if not known_event_id:
            return False
        timeline = (await get_timeline_api_cache(self.sid))[0]
        return (
            timeline is not None and timeline["sched_current"]["id"] != known_event_id
        )

    async def _wait_for_change(self, waiter: SyncWaiter) -> None:
        while not waiter.wake.is_set():
            try:
                await asyncio.wait_for(waiter.wake.wait(), KEEP_ALIVE_SECONDS)
            except TimeoutError:
                self.write(" ")
                await self.flush()
        if not waiter.song_changed and not waiter.disconnected:
            await asyncio.sleep(USER_UPDATE_DELAY_SECONDS)

    async def _get_full_response(self, requested_lists: set[str]) -> RainwaveResponse:
        await self._check_station_is_online()
        async with get_cursor() as cursor:
            await self.user.refresh(cursor)
            return {
                **await get_info_response(cursor, self.user, self.sid, requested_lists)
            }

    async def _get_user_response(self) -> RainwaveResponse:
        await self._check_station_is_online()
        async with get_cursor() as cursor:
            await self.user.refresh(cursor)
        return {"user": user_to_api_private(self.user)}

    def on_connection_close(self) -> None:
        if self._waiter:
            self._waiter.disconnected = True
            self._waiter.wake.set()
        super().on_connection_close()

    def write_error(self, status_code: int, **kwargs: Any) -> None:
        super().write_error(status_code, **kwargs)
        if "error" in self.response:
            self.response["sync_result"] = self.response.pop("error")
