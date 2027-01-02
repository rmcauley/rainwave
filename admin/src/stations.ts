export const STATIONS = [
  { sid: 1, name: 'Game' },
  { sid: 2, name: 'OC ReMix' },
  { sid: 3, name: 'Covers' },
  { sid: 4, name: 'Chiptune' },
  { sid: 5, name: 'All' },
  { sid: 6, name: 'Chill' },
];

export function stationName(sid: number): string {
  return STATIONS.find((station) => station.sid === sid)?.name ?? `Station ${sid}`;
}

export function validateStationSearch(search: Record<string, unknown>): { sid?: number } {
  const sid = Number(search.sid);

  return STATIONS.some((station) => station.sid === sid) ? { sid } : {};
}
