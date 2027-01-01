from typing import TypedDict

from psycopg import sql
from pydantic import BaseModel, IPvAnyAddress
import pydantic

from api.routes.listener_detection.parse_icecast_mount import (
    InvalidIcecastMount,
    parse_icecast_mount,
)
from common.db.build_insert import build_insert, build_insert_on_conflict_do_update
from common.db.cursor import get_cursor, get_tx_cursor

from api.exceptions import APIException
from api.handle_url import handle_api_url
from api.routes.listener_detection.icecast_handler import IcecastHandler
from common.user.get_registered_user import get_authorized_registered_user
from common.zeromq import sync_to_front


class AddListenerDTO(BaseModel):
    client: int
    mount: str
    ip: IPvAnyAddress


class ListenKeyApiKeyUserLookup(TypedDict):
    radio_listenkey: str
    api_key: str


class AnonymousListenerRow(TypedDict):
    listener_id: int
    listener_key: str


@handle_api_url(r"listener_add/(\d+)")
class AddListener(IcecastHandler):
    async def post(self, sid: str | int):
        try:
            input = AddListenerDTO.model_validate(
                {
                    "client": self.get_argument("client"),
                    "mount": self.get_argument("mount"),
                    "ip": self.get_argument("ip"),
                }
            )
            _mount, user_id, listen_key, listener_ip = parse_icecast_mount(input.mount)
        except pydantic.ValidationError, InvalidIcecastMount:
            self.write("Invalid Icecast request")
            return

        if listener_ip is None:
            listener_ip = self.get_argument("ip")

        if sid:
            try:
                sid = int(sid)
            except ValueError:
                raise APIException("invalid_station_id", status_code=400)
        else:
            raise APIException("invalid_station_id", status_code=400)
        if user_id > 1 and listen_key:
            await self.add_registered(
                user_id, sid, listen_key, listener_ip, input.client
            )
        else:
            await self.add_anonymous(sid, listen_key, listener_ip, input.client)

    async def add_registered(
        self,
        user_id: int,
        sid: int,
        listen_key: str,
        listener_ip: str,
        icecast_client_id: int,
    ):
        async with get_cursor() as cursor:
            user_lookup = await cursor.fetch_row(
                "SELECT radio_listenkey, api_key FROM phpbb_users JOIN r4_api_keys USING (user_id) WHERE phpbb_users.user_id = %s LIMIT 1",
                (user_id,),
                row_type=ListenKeyApiKeyUserLookup,
            )
            if not user_lookup or user_lookup["radio_listenkey"] != listen_key:
                raise APIException("invalid_argument", reason="mismatched listen_key.")
            to_upsert = {
                "sid": sid,
                "user_id": user_id,
                "listener_icecast_id": icecast_client_id,
                "listener_ip": listener_ip,
                "listener_purge": False,
                "listener_relay": self.relay,
            }
            await cursor.update(
                build_insert_on_conflict_do_update(
                    "r4_listeners",
                    to_upsert,
                    sql.SQL("(user_id)"),
                ),
                to_upsert,
            )
            self.failed = False
            user = await get_authorized_registered_user(
                cursor,
                sid,
                user_id,
                user_lookup["api_key"],
                listener_ip,
            )
            await user.put_in_request_line_if_necessary(cursor, sid)
            sync_to_front.sync_frontend_user_id(user_id)

    async def add_anonymous(
        self,
        sid: int,
        listen_key: str | None,
        listener_ip: str,
        icecast_client_id: int,
    ):
        if not listen_key:
            # Someone who pressed play without a listen key, e.g. from a bookmark in a
            # media player.  They can listen, but they can't vote, so don't let them
            # take the record away from someone at the same IP address who can.
            self.failed = False
            return

        # Only one anonymous listener is allowed for each IP address, so that one
        # person gets one vote.  The most recent one to tune in replaces the others.
        async with get_tx_cursor() as cursor:
            # Browsers can open the same stream twice at once.  Handle them one by one,
            # or one of them breaks the unique indexes and gets refused by Icecast.
            await cursor.fetch_var(
                "SELECT pg_advisory_xact_lock(hashtext('r4_listeners_anonymous'))",
                var_type=str,
            )
            # A record that has voted sorts last, so that it's the one we keep and the
            # listener can't get a second vote.
            matches = await cursor.fetch_all(
                """
                SELECT listener_id, listener_key
                FROM r4_listeners
                WHERE (listener_ip = %s OR listener_key = %s) AND user_id = 1
                ORDER BY listener_voted_entry IS NOT NULL
                """,
                (listener_ip, listen_key),
                row_type=AnonymousListenerRow,
            )
            records = [match["listener_id"] for match in matches]
            if len(records) == 0:
                to_insert = {
                    "sid": sid,
                    "user_id": 1,
                    "listener_ip": listener_ip,
                    "listener_key": listen_key,
                    "listener_icecast_id": icecast_client_id,
                    "listener_relay": self.relay,
                }
                await cursor.update(build_insert("r4_listeners", to_insert), to_insert)
                self.failed = False
            else:
                # Keep one valid entry on file for the listener by popping once
                listener_id = records.pop()
                if len(records) > 0:
                    await cursor.update(
                        "DELETE FROM r4_listeners WHERE listener_id = ANY(%s::int[])",
                        (records,),
                    )
                await cursor.update(
                    """
                    UPDATE r4_listeners 
                    SET sid = %s, listener_ip = %s, listener_relay = %s, listener_icecast_id = %s, listener_key = %s, listener_purge = FALSE 
                    WHERE listener_id = %s
                    """,
                    (
                        sid,
                        listener_ip,
                        self.relay,
                        icecast_client_id,
                        listen_key,
                        listener_id,
                    ),
                )
                self.failed = False
        # Replaced listeners need to know that they are not tuned in anymore.
        for key in {listen_key, *(match["listener_key"] for match in matches)}:
            sync_to_front.sync_frontend_key(key)
