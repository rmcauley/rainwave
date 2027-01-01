from tornado.web import RequestHandler

from common.locale.locale import find_closest, get_closest
from common.locale.rainwave_locale import RainwaveLocale


def _get_accepted_languages(accept_language: str) -> list[str]:
    """Languages in an Accept-Language header, most preferred first."""
    languages: list[tuple[float, str]] = []
    for entry in accept_language.split(","):
        language, _, quality = entry.partition(";q=")
        try:
            languages.append((float(quality or 1), language.strip()))
        except ValueError:
            languages.append((0, language.strip()))
    languages.sort(key=lambda entry: entry[0], reverse=True)
    return [language for _, language in languages]


def get_browser_locale(
    handler: RequestHandler, default: str = "en-CA"
) -> RainwaveLocale:
    # A language picked on the website takes priority over the browser's language.
    if "rw_lang" in handler.cookies:
        chosen = find_closest(handler.cookies["rw_lang"].value)
        if chosen:
            return chosen
    for language in _get_accepted_languages(
        handler.request.headers.get("Accept-Language", "")
    ):
        accepted = find_closest(language)
        if accepted:
            return accepted
    return get_closest(default)
