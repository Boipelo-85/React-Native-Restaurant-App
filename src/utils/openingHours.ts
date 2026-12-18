import type { OpeningHours, OpeningHoursValue } from '@/types/restaurant';

const DAYS = [
  { key: 'monday', short: 'mon', label: 'Monday' },
  { key: 'tuesday', short: 'tue', label: 'Tuesday' },
  { key: 'wednesday', short: 'wed', label: 'Wednesday' },
  { key: 'thursday', short: 'thu', label: 'Thursday' },
  { key: 'friday', short: 'fri', label: 'Friday' },
  { key: 'saturday', short: 'sat', label: 'Saturday' },
  { key: 'sunday', short: 'sun', label: 'Sunday' },
] as const;

export function formatOpeningHoursValue(value?: OpeningHoursValue): string {
  if (typeof value === 'string') return value.trim();
  if (!value) return '';
  return value.open && value.close ? `${value.open}–${value.close}` : '';
}

function getDayHours(hours: OpeningHours | undefined, day: (typeof DAYS)[number]) {
  if (!hours) return '';
  const entries = Object.entries(hours);
  const value = entries.find(([key]) => key.toLowerCase() === day.key)?.[1]
    ?? entries.find(([key]) => key.toLowerCase() === day.short)?.[1];
  return formatOpeningHoursValue(value);
}

export function getOpeningHoursEntries(hours?: OpeningHours) {
  return DAYS
    .map((day) => ({ key: day.key, day: day.label, hours: getDayHours(hours, day) }))
    .filter((entry) => Boolean(entry.hours));
}

export function getTodayOpeningHours(hours?: OpeningHours) {
  const weekday = new Intl.DateTimeFormat('en-ZA', { weekday: 'long' })
    .format(new Date())
    .toLowerCase();
  const day = DAYS.find((entry) => entry.key === weekday);
  return day ? getDayHours(hours, day) : '';
}

export function normalizeOpeningHoursForAdmin(hours?: OpeningHours): OpeningHours {
  return Object.fromEntries(
    DAYS
      .map((day) => [day.key, getDayHours(hours, day)] as const)
      .filter(([, value]) => Boolean(value)),
  );
}
