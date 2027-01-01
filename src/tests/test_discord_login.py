# pyright: reportMissingSuperCall=false, reportUnknownMemberType=false

import asyncio
from collections.abc import Iterator
from http.cookies import SimpleCookie
from typing import Any, TypedDict, cast
from unittest.mock import patch
from urllib.parse import parse_qs, urlencode, urlparse

import pytest
from tornado.httpclient import AsyncHTTPClient, HTTPResponse
from tornado.httpserver import HTTPServer
from tornado.testing import bind_unused_port
from tornado.web import Application, RequestHandler

from api.routes.auth.discord import DiscordAuth
from common.db import connection
from common.db.connection import db_connect
from tests.db import get_test_cursor

DISCORD_USER_ID = "80351110224678912"


class DiscordUserRow(TypedDict):
    user_id: int
    radio_username: str
    user_avatar: str


class FakeDiscordToken(RequestHandler):
    def post(self) -> None:
        # Discord only accepts form data, and the code it gave to the user.
        assert (
            self.request.headers["Content-Type"] == "application/x-www-form-urlencoded"
        )
        assert self.request.headers["User-Agent"].startswith("DiscordBot (")
        assert self.get_body_argument("grant_type") == "authorization_code"
        assert self.get_body_argument("redirect_uri").endswith("/oauth/discord")
        if self.get_body_argument("code") != "goodcode":
            self.set_status(400)
            self.write({"error": "invalid_grant"})
            return
        self.write({"access_token": "goodtoken", "token_type": "Bearer"})


class FakeDiscordUser(RequestHandler):
    avatar: str | None = "avatarhash"

    def get(self) -> None:
        # Discord ignores tokens that are in the URL.
        if self.request.headers.get("Authorization") != "Bearer goodtoken":
            self.set_status(401)
            return
        self.write(
            {
                "id": DISCORD_USER_ID,
                "username": "DiscordPerson",
                "avatar": FakeDiscordUser.avatar,
            }
        )


class DiscordLoginClient:
    def __init__(self, port: int) -> None:
        self.url = f"http://127.0.0.1:{port}/oauth/discord"
        self.cookies: SimpleCookie = SimpleCookie()

    async def get(self, **arguments: str) -> HTTPResponse:
        response = await AsyncHTTPClient().fetch(
            self.url + "?" + urlencode(arguments),
            follow_redirects=False,
            raise_error=False,
            headers={
                "Cookie": "; ".join(f"{k}={v.value}" for k, v in self.cookies.items())
            },
        )
        for cookie in response.headers.get_list("Set-Cookie"):
            # Strict cookies are not sent by browsers when Discord redirects to us.
            assert "samesite=lax" in cookie.lower()
            self.cookies.load(cookie)
        return response

    async def start(self, **arguments: str) -> str:
        """Returns the state that Discord sends back to us."""
        response = await self.get(**arguments)
        assert response.code == 302
        location = urlparse(response.headers["Location"])
        assert location.netloc == "discord.com"
        query = parse_qs(location.query)
        assert query["response_type"] == ["code"]
        assert query["scope"] == ["identify"]
        return query["state"][0]


@pytest.fixture(autouse=True)
def reset_fake_discord() -> Iterator[None]:
    FakeDiscordUser.avatar = "avatarhash"
    yield
    FakeDiscordUser.avatar = "avatarhash"


def _run_with_fake_discord(test: Any) -> None:
    async def _run() -> None:
        socket, port = bind_unused_port()
        server = HTTPServer(
            Application(
                cast(
                    Any,
                    [
                        ("/oauth/discord", DiscordAuth),
                        ("/token", FakeDiscordToken),
                        ("/me", FakeDiscordUser),
                    ],
                )
            )
        )
        server.add_sockets([socket])
        if connection.db_pool is not None:
            await connection.db_pool.close()
            connection.db_pool = None
        try:
            with (
                patch.object(
                    DiscordAuth,
                    "_OAUTH_ACCESS_TOKEN_URL",
                    f"http://127.0.0.1:{port}/token",
                ),
                patch.object(
                    DiscordAuth, "_CURRENT_USER_URL", f"http://127.0.0.1:{port}/me"
                ),
            ):
                async with get_test_cursor() as cursor:
                    # The seeded users have fixed IDs, which the sequence doesn't know.
                    await cursor.update(
                        "SELECT setval(pg_get_serial_sequence('phpbb_users', 'user_id'), (SELECT MAX(user_id) FROM phpbb_users))"
                    )
                async with db_connect(auto_retry=False):
                    await test(port)
        finally:
            server.stop()
            async with get_test_cursor() as cursor:
                await cursor.update(
                    "DELETE FROM phpbb_users WHERE discord_user_id = %s",
                    (DISCORD_USER_ID,),
                )

    asyncio.run(_run())


async def _get_user() -> DiscordUserRow | None:
    async with get_test_cursor() as cursor:
        return await cursor.fetch_row(
            "SELECT user_id, radio_username, user_avatar FROM phpbb_users WHERE discord_user_id = %s",
            (DISCORD_USER_ID,),
            row_type=DiscordUserRow,
        )


def test_discord_login_creates_user_then_logs_in_again() -> None:
    async def _test(port: int) -> None:
        client = DiscordLoginClient(port)
        state = await client.start()
        response = await client.get(code="goodcode", state=state, iss="x")
        assert response.code == 302
        assert response.headers["Location"] == "/"
        assert client.cookies["r4_session_id"].value

        user = await _get_user()
        assert user is not None
        assert user["radio_username"] == "DiscordPerson"
        assert f"/avatars/{DISCORD_USER_ID}/avatarhash.png" in user["user_avatar"]

        # Someone who removed their Discord avatar, logging in from the app.
        FakeDiscordUser.avatar = None
        app = DiscordLoginClient(port)
        state = await app.start(destination="app")
        response = await app.get(code="goodcode", state=state)
        assert response.code == 302
        assert response.headers["Location"].startswith(f"rw://{user['user_id']}:")
        assert await _get_user() == {**user, "user_avatar": ""}

    _run_with_fake_discord(_test)


def test_discord_login_cancelled_goes_home() -> None:
    async def _test(port: int) -> None:
        client = DiscordLoginClient(port)
        state = await client.start()
        response = await client.get(error="access_denied", state=state)
        assert response.code == 302
        assert response.headers["Location"] == "/"
        assert "r4_session_id" not in client.cookies

    _run_with_fake_discord(_test)


def test_discord_login_rejects_bad_state_and_code() -> None:
    async def _test(port: int) -> None:
        client = DiscordLoginClient(port)
        state = await client.start()
        for code, sent_state, cookies in (
            ("goodcode", "web$wrong", client.cookies),
            ("goodcode", "", client.cookies),
            ("goodcode", state, SimpleCookie()),
            ("badcode", state, client.cookies),
        ):
            attempt = DiscordLoginClient(port)
            attempt.cookies = SimpleCookie(cookies.output(header="", sep=";"))
            response = await attempt.get(code=code, state=sent_state)
            assert response.code == 500
            assert not response.headers.get_list("Set-Cookie") or (
                "r4_session_id" not in attempt.cookies
            )
        assert await _get_user() is None

    _run_with_fake_discord(_test)
