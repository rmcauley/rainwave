from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

AMERICA = ZoneInfo("America/Los_Angeles")
EUROPE = ZoneInfo("Europe/Amsterdam")


def get_next_start(now: datetime, hour: int, tz: ZoneInfo) -> datetime:
    """
    The next time it is `hour` o'clock in the given timezone.

    Always decide things like the weekday from the date this returns, as that is when
    the listeners hear it.  When the scheduling runs, it can still be the day before
    in America.
    """
    start = now.astimezone(tz).replace(hour=hour, minute=0, second=0, microsecond=0)
    if start <= now:
        start += timedelta(days=1)
    return start
