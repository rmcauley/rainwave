from typing import Literal, TypedDict

# These names are stored in the database in r4_schedule.sched_type.  They are not the
# types that API clients see on timeline entries, which are "OneUp" and "Election".
ScheduleOneUpProducerType = Literal["OneUpProducer"]
SchedulePVPElectionType = Literal["PVPElectionProducer"]

ScheduleEntryType = ScheduleOneUpProducerType | SchedulePVPElectionType


class ScheduleEntryInsertRow(TypedDict):
    sched_start: int | None
    sched_end: int | None
    sched_type: ScheduleEntryType
    sched_name: str | None
    sched_url: str | None
    sid: int
    sched_timed: bool
    sched_creator_user_id: int | None
    sched_is_auto_ph: bool | None


class ScheduleEntryRow(ScheduleEntryInsertRow):
    sched_id: int
    sched_start_actual: int | None
    sched_end_actual: int | None
    sched_used: bool
