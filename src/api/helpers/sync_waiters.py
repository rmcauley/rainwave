import asyncio
from collections import defaultdict
from dataclasses import dataclass, field
from typing import Final


# eq=False: every waiter is one open request, even if the same user has several.
@dataclass(eq=False)
class SyncWaiter:
    """An open /sync request that is waiting for something to change."""

    user_id: int
    listen_key: str | None
    song_changed: bool = False
    disconnected: bool = False
    wake: asyncio.Event = field(default_factory=asyncio.Event)


sync_waiters_by_sid: Final[defaultdict[int, set[SyncWaiter]]] = defaultdict(set)


def wake_sync_waiters_for_song_change(sid: int) -> None:
    for waiter in sync_waiters_by_sid[sid]:
        waiter.song_changed = True
        waiter.wake.set()


def wake_sync_waiters_for_registered_user(user_id: int) -> None:
    for waiters in sync_waiters_by_sid.values():
        for waiter in waiters:
            if waiter.user_id == user_id:
                waiter.wake.set()


def wake_sync_waiters_for_listen_key(listen_key: str) -> None:
    for waiters in sync_waiters_by_sid.values():
        for waiter in waiters:
            if waiter.listen_key == listen_key:
                waiter.wake.set()
