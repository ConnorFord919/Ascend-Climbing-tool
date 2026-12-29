// Session dates are plain calendar dates (yyyy-mm-dd) with no time zone.

// Today where the user is. toISOString() would give the UTC date, which can be a day out.
export function todayLocal(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// new Date("yyyy-mm-dd") would be read as UTC midnight, so build a local date instead.
function toLocalDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// Such as 26 Dec, with the year only when it isn't this one.
export function formatShortDate(date: string, now = new Date()): string {
  const local = toLocalDate(date);
  return local.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(local.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}

export function formatDate(date: string): string {
  return toLocalDate(date).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
