// CRM days (schedules, daily capacity) follow the account/service area timezone, not the machine's.
export const crmTimeZone = "America/Los_Angeles";

export interface CrmDay {
  // YYYY-MM-DD in the CRM timezone.
  iso: string;
  // As the date inputs show it, e.g. "Nov 19, 2026".
  label: string;
}

export function crmDay(daysFromNow: number, timeZone = crmTimeZone): CrmDay {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  const day = new Date(`${today}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + daysFromNow);
  return {
    iso: day.toISOString().slice(0, 10),
    label: day.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
  };
}

// "10:00 AM" -> "10:00" (the time selects' option values).
export function time24(label: string): string {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(label.trim());
  if (!match) {
    throw new Error(`Expected a time like "10:00 AM", got "${label}".`);
  }
  const hour = (Number(match[1]) % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
}

// Local wall-clock date and time of an instant in the CRM timezone: { iso: "2026-11-19", time: "10:00" }.
// The API returns times as ISO strings or as epoch milliseconds in a string.
export function crmInstant(value: string | Date): Date {
  return value instanceof Date ? value : new Date(/^\d+$/.test(value) ? Number(value) : value);
}

export function crmLocal(instant: string | Date, timeZone = crmTimeZone): { iso: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    })
      .formatToParts(crmInstant(instant))
      .map((part) => [part.type, part.value])
  );
  return { iso: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
