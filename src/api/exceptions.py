from tornado.web import HTTPError
from typing import Any

from api import rainwave_typeddicts
from api.rainwave_typeddicts import Error as RainwaveErrorObject
from common.locale.rainwave_locale import RainwaveLocale


def make_api_error(
    request_locale: RainwaveLocale,
    tl_key: rainwave_typeddicts.ApiErrorKey,
    code: int,
    translation_args: dict[str, Any] | None = None,
    text: str | None = None,
) -> RainwaveErrorObject:
    return {
        "code": code,
        "success": False,
        "tl_key": tl_key,
        "text": text or request_locale.translate(tl_key, translation_args),
    }


class APIException(HTTPError):
    tl_key: rainwave_typeddicts.ApiErrorKey

    def __init__(
        self,
        translation_key: rainwave_typeddicts.ApiErrorKey,
        text: str | None = None,
        status_code: int = 200,
        **kwargs: Any,
    ) -> None:
        super().__init__(status_code, text, **kwargs)
        self.tl_key = translation_key
        self.reason = text
        self.extra = kwargs

    def to_api(self, request_locale: RainwaveLocale) -> RainwaveErrorObject:
        return make_api_error(request_locale, self.tl_key, self.status_code, self.extra)
