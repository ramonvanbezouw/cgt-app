import { buildReminderIcs } from './reminder';

describe('buildReminderIcs', () => {
  it('creates a daily event at the chosen local time, starting tomorrow if the time has passed', () => {
    const ics = buildReminderIcs('08:30', 'Even stilstaan', new Date(2026, 11, 7, 12, 0));
    expect(ics).toContain('DTSTART:20261208T083000');
    expect(ics).toContain('RRULE:FREQ=DAILY');
    expect(ics).toContain('SUMMARY:Even stilstaan');
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });
  it('starts today when the time is still ahead', () => {
    expect(buildReminderIcs('20:00', 'x', new Date(2026, 11, 7, 12, 0))).toContain(
      'DTSTART:20261207T200000',
    );
  });
});
