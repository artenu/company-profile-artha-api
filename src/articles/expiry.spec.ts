import { isExpired, todayOnSite } from './expiry.js';

describe('article expiry', () => {
  it('counts days in Jakarta time, not UTC', () => {
    // 17:00 UTC is midnight in Jakarta (UTC+7): the next day has started there.
    expect(todayOnSite(new Date('2026-12-09T16:59:00Z'))).toBe('2026-12-09');
    expect(todayOnSite(new Date('2026-12-09T17:00:00Z'))).toBe('2026-12-10');
  });

  it('takes an article down from its take-down date on', () => {
    expect(isExpired(null, '2026-12-09')).toBe(false);
    expect(isExpired('2026-12-10', '2026-12-09')).toBe(false);
    expect(isExpired('2026-12-09', '2026-12-09')).toBe(true);
    expect(isExpired('2026-12-01', '2026-12-09')).toBe(true);
  });
});
