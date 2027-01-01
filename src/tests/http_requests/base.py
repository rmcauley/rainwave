import json
import os
from typing import Any, Mapping, TypeAlias
from urllib.parse import urlencode

from tornado.httpclient import AsyncHTTPClient, HTTPRequest, HTTPResponse
from pydantic import TypeAdapter
from tornado.testing import AsyncTestCase

from api.rainwave_return_key_to_open_api import RainwaveResponse
from common import config

FormValue: TypeAlias = str | int | float | bool
FormData: TypeAlias = Mapping[str, FormValue]
AuthData: TypeAlias = dict[str, FormValue]

# mypy can't check values that come out of SQL or JSON, so every reply the tests
# receive is validated against the types generated from the OpenAPI spec.
rainwave_response_validator = TypeAdapter(RainwaveResponse)


class RequestClassesTestCase(AsyncTestCase):
    http_client: AsyncHTTPClient | None = None
    base_url = ""

    def app_settings(self) -> dict[str, Any]:
        return {}

    def setUp(self) -> None:
        super().setUp()
        self.http_client = AsyncHTTPClient()
        self.base_url = os.getenv(
            "RW_TEST_API_BASE_URL", f"http://127.0.0.1:{config.api_base_port}"
        )

    def get_url(self, path: str) -> str:
        return f"{self.base_url}{path}"

    async def get_path(
        self,
        path: str,
        *,
        raise_error: bool = True,
        follow_redirects: bool = True,
        headers: dict[str, str] | None = None,
        request_timeout: float | None = None,
    ) -> HTTPResponse:
        assert self.http_client is not None
        request = HTTPRequest(
            url=self.get_url(path),
            method="GET",
            follow_redirects=follow_redirects,
            headers=headers,
            request_timeout=request_timeout,
        )
        return await self.http_client.fetch(request, raise_error=raise_error)

    async def post_form(
        self,
        path: str,
        data: FormData,
        *,
        raise_error: bool = True,
        headers: dict[str, str] | None = None,
        request_timeout: float | None = None,
    ) -> HTTPResponse:
        assert self.http_client is not None
        request_headers = {"Content-Type": "application/x-www-form-urlencoded"}
        if headers:
            request_headers.update(headers)

        request = HTTPRequest(
            url=self.get_url(path),
            method="POST",
            body=urlencode(data),
            headers=request_headers,
            request_timeout=request_timeout,
        )
        return await self.http_client.fetch(request, raise_error=raise_error)

    def payload(self, response: HTTPResponse) -> Any:
        payload = json.loads(response.body)
        assert payload.keys() <= RainwaveResponse.__annotations__.keys()
        rainwave_response_validator.validate_json(response.body, strict=True)
        return payload
