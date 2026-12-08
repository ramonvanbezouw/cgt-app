/**
 * A daily recurring calendar event at the chosen local time. Strictly opt-in: Cogito has no
 * server, so it can't send notifications itself. The title is deliberately discreet.
 */
export function buildReminderIcs(time: string, title: string, now = new Date()): string {
  const [h, m] = time.split(':').map((x) => parseInt(x, 10));
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h || 0, m || 0);
  if (start <= now) start.setDate(start.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  const local = (d: Date) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const summary = title.replace(/([,;\\])/g, '\\$1');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cogito//Reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${crypto.randomUUID()}@cogito`,
    `DTSTAMP:${stamp}`,
    // Floating local time, so the reminder stays at the same clock time.
    `DTSTART:${local(start)}`,
    'DURATION:PT10M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:${summary}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${summary}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
