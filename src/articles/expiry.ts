// When an article leaves the website. An article's `expiresOn` is the day it is taken down: from
// 00:00 that day, Jakarta time, the public API (and so the next website build) leaves it out. The
// website rebuilds every night just after midnight Jakarta time (its deploy.yml), so the article
// disappears from the live site that night. Null: the article never expires.

/** The site's audience and the admins are in Indonesia (WIB). */
export const SITE_TIME_ZONE = 'Asia/Jakarta';

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: SITE_TIME_ZONE,
}); // YYYY-MM-DD

/** Today's date in Jakarta, as YYYY-MM-DD. */
export function todayOnSite(now: Date = new Date()): string {
  return dayFormat.format(now);
}

/** True when the take-down date has come (it is today or earlier, Jakarta time). */
export function isExpired(
  expiresOn: string | null,
  today: string = todayOnSite(),
): boolean {
  return expiresOn !== null && expiresOn <= today;
}
