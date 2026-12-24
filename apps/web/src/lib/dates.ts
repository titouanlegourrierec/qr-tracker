import { DEFAULT_TIMEZONE } from "@qr-tracker/shared";

/** The browser's IANA time zone, which dashboards use to group scans by day and hour. */
export function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/** Today's YYYY-MM-DD in the given timezone (en-CA renders ISO dates). */
export function todayIn(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
}

/** The YYYY-MM-DD date `days` days after (or before, if negative) `date`. */
export function shiftDate(date: string, days: number): string {
  const ms = Date.parse(`${date}T00:00:00Z`) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}
