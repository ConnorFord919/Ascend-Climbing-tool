import { SESSION_DURATION_RULES } from "../config";

// Times of day are "hh:mm" strings (24-hour) with no date or time zone, as time inputs use.
const MINUTES_PER_DAY = 24 * 60;

// The timeline runs from 00:00 to 23:59, and its nodes move in steps of this many minutes.
export const LAST_MINUTE = MINUTES_PER_DAY - 1;
export const TIMELINE_STEP = 5;

// Minutes since midnight.
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function toTime(minutes: number): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function endTime(start: string, durationMinutes: number): { time: string; isNextDay: boolean } {
  const total = toMinutes(start) + durationMinutes;
  return { time: toTime(total % MINUTES_PER_DAY), isNextDay: total >= MINUTES_PER_DAY };
}

// The start and length after one node of the timeline is moved to `minute`. The other node
// stays put and the two can't pass each other, so a session never jumps to or from the next day.
export function moveNode(
  node: "start" | "end",
  minute: number,
  start: string,
  durationMinutes: number,
): { start: string; durationMinutes: number } {
  const from = toMinutes(start);
  const end = endTime(start, durationMinutes);
  const to = toMinutes(end.time);
  const clamp = (min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(minute / TIMELINE_STEP) * TIMELINE_STEP));

  if (node === "start") {
    const moved = end.isNextDay ? clamp(to, LAST_MINUTE) : clamp(0, Math.max(0, to - TIMELINE_STEP));
    return { start: toTime(moved), durationMinutes: to - moved + (end.isNextDay ? MINUTES_PER_DAY : 0) };
  }
  const moved = end.isNextDay ? clamp(0, from) : clamp(Math.min(from + TIMELINE_STEP, LAST_MINUTE), LAST_MINUTE);
  return { start, durationMinutes: moved - from + (end.isNextDay ? MINUTES_PER_DAY : 0) };
}

// The length typed as hours and minutes; either may be blank. Null means no length: blank or
// zero, since deleting the "2" from 2 h 0 min leaves a "0" the user never typed.
export function parseDuration(hours: string, minutes: string): number | null | "invalid" {
  const parts = [hours.trim(), minutes.trim()];
  if (!parts.every((part) => /^\d*$/.test(part))) {
    return "invalid";
  }
  const total = Number(parts[0]) * 60 + Number(parts[1]);
  if (total === 0) {
    return null;
  }
  return total >= SESSION_DURATION_RULES.minMinutes && total <= SESSION_DURATION_RULES.maxMinutes ? total : "invalid";
}

// Such as "2h 30m", "2h" or "45m".
export function formatDuration(durationMinutes: number): string {
  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  return [hours > 0 && `${hours}h`, minutes > 0 && `${minutes}m`].filter(Boolean).join(" ");
}

// Such as "2:30PM".
export function formatTime(time: string): string {
  const hours = Number(time.slice(0, 2));
  return `${hours % 12 || 12}:${time.slice(3)}${hours < 12 ? "AM" : "PM"}`;
}

// Such as "12:00PM - 3:00PM" or "10:00PM - 1:00AM (next day)".
export function formatTimeRange(start: string, durationMinutes: number): string {
  const end = endTime(start, durationMinutes);
  return `${formatTime(start)} - ${formatTime(end.time)}${end.isNextDay ? " (next day)" : ""}`;
}
