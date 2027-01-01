const TIMES = {
  morning: ['07:30', '08:00', '08:30', '09:00', '09:30'],
  night: ['19:30', '20:00', '20:30', '21:00'],
};

function localClock(now, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
}

function dueReminder(now, timeZone, checklist = {}) {
  const clock = localClock(now, timeZone);
  for (const [period, times] of Object.entries(TIMES)) {
    if (times.includes(clock.time)) {
      const done = checklist.date === clock.date &&
        Array.isArray(checklist[period]) && checklist[period].every(Boolean) &&
        checklist[period].length === (period === 'morning' ? 4 : 3);
      return done ? null : { ...clock, period, slot: `${clock.date}:${period}:${clock.time}` };
    }
  }
  return null;
}

module.exports = { TIMES, localClock, dueReminder };
