export const TORONTO_ZONE = 'America/Toronto';
export const LONDON_ZONE = 'Europe/London';

// e.g. "Thu 2027-07-01 20:00 EDT (UTC-04:00)"
export function formatInZone(epochSeconds: number, timeZone: string): string {
  const time = Temporal.Instant.fromEpochMilliseconds(epochSeconds * 1000).toZonedDateTimeISO(
    timeZone,
  );
  // Browsers only give abbreviations like "BST" or "EDT" for the matching English locale.
  const locale = timeZone.startsWith('Europe/') ? 'en-GB' : 'en-US';
  const abbreviation = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'short' })
    .formatToParts(epochSeconds * 1000)
    .find((part) => part.type === 'timeZoneName')
    ?.value.replace('GMT+0', 'GMT');
  const weekday = time.toLocaleString('en-US', { weekday: 'short' });
  const clock = time.toPlainTime().toString({ smallestUnit: 'minute' });

  return `${weekday} ${time.toPlainDate()} ${clock} ${abbreviation} (UTC${time.offset})`;
}

export function toEpochSeconds(time: Temporal.ZonedDateTime): number {
  return Math.floor(time.epochMilliseconds / 1000);
}

export function fromEpochSeconds(epochSeconds: number): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(epochSeconds * 1000).toZonedDateTimeISO(
    Temporal.Now.timeZoneId(),
  );
}

export function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = String(Math.floor(totalSeconds / 60) % 60).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');

  return hours ? `${hours}:${minutes}:${seconds}` : `${Number(minutes)}:${seconds}`;
}
