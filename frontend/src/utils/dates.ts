// Session dates are plain calendar dates (yyyy-mm-dd) with no time zone.

// Today where the user is. toISOString() would give the UTC date, which can be a day out.
export function todayLocal(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function formatDate(date: string): string {
  // new Date("yyyy-mm-dd") would be read as UTC midnight, so build a local date instead.
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
