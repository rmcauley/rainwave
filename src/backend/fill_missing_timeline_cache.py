from common import log
from common.cache.timeline_cache import (
    get_station_timeline_from_cache,
    update_timeline_api_cache,
)
from common.db.cursor import get_tx_cursor
from common.schedule.advance_timeline import get_timeline
from common.schedule.timelines import timeline_on_stations


async def fill_missing_timeline_cache(sid: int) -> None:
    """
    Makes sure that API clients can be told what is playing before the first song change.
    The API does not start until this has been done for every station.

    Only the station's own backend process may do this, as it can create elections.
    """
    if await get_station_timeline_from_cache(sid):
        return

    log.info("timeline", f"Station {sid} missing cached timeline, backfilling.")
    try:
        async with get_tx_cursor() as cursor:
            timeline = await get_timeline(cursor, sid)
            await update_timeline_api_cache(cursor, sid, timeline, [])
    except Exception:
        # Elections in this timeline were rolled back, so it must not be used.
        timeline_on_stations.pop(sid, None)
        raise
