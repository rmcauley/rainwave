from datetime import datetime
from time import time as timestamp
from typing import Any
from zoneinfo import ZoneInfo

from api import rainwave_typeddicts
from api.handle_url import handle_api_html_url, handle_api_url
from api.handler_classes.api_handler import APIHandler
from api.rainwave_return_key_to_open_api import RainwaveResponseKey
from common.db.cursor import get_cursor

SHOW_TIMEZONES = [
    ZoneInfo("America/Los_Angeles"),
    ZoneInfo("America/New_York"),
    ZoneInfo("Europe/London"),
    ZoneInfo("Europe/Berlin"),
    ZoneInfo("Asia/Tokyo"),
]


@handle_api_url("power_hours")
class PowerHoursRequest(APIHandler):
    description = "Get the Power Hours that have yet to start, on all stations."
    allow_get = True
    auth_required = False
    sid_required = False

    @property
    def return_name(self) -> RainwaveResponseKey:
        return "power_hours"

    async def post(self) -> None:
        async with get_cursor() as cursor:
            self.response["power_hours"] = await cursor.fetch_all(
                """
                SELECT
                    sid,
                    sched_id AS id,
                    sched_name AS name,
                    sched_start AS start,
                    sched_end AS end,
                    sched_url AS url
                FROM r4_schedule
                WHERE sched_type = 'OneUpProducer' AND sched_start > %s
                ORDER BY sched_start
                """,
                (int(timestamp()),),
                row_type=rainwave_typeddicts.PowerHour,
            )


def format_power_hour_time(start: int, end: int, timezone: ZoneInfo) -> str:
    return "%s to %s" % (
        datetime.fromtimestamp(start, timezone).strftime("%a %b %d/%Y %H:%M"),
        datetime.fromtimestamp(end, timezone).strftime("%H:%M %Z"),
    )


@handle_api_html_url("power_hours")
class PowerHoursHTML(PowerHoursRequest):
    pretty_print_html = True
    columns = ["sid", "name", "url"]

    def pretty_print_header_special(self) -> None:
        self.write("<th>Date and Time</th>")

    def pretty_print_row_special(self, row: dict[str, Any]) -> None:
        self.write("<td style='font-family: monospace;'>")
        for timezone in SHOW_TIMEZONES:
            self.write(
                "<div>%s</div>"
                % format_power_hour_time(row["start"], row["end"], timezone)
            )
        self.write("</td>")
