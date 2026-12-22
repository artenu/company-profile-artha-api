// Dates in the admin. Article dates are plain days (YYYY-MM-DD); "today" is the day in Jakarta,
// the same day the API uses to take articles down (src/articles/expiry.ts).

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "2026-12-09" (or an ISO timestamp) → "9 Dec 2026". */
export const formatDate = (value) => dayFormat.format(new Date(value))

/** Today's date in Jakarta, as YYYY-MM-DD. */
export const todayInJakarta = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())

/** The day after a YYYY-MM-DD date, as YYYY-MM-DD. */
export function nextDay(value) {
  const day = new Date(`${value}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + 1)
  return day.toISOString().slice(0, 10)
}
