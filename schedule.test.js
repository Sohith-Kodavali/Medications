const { test } = require('node:test');
const assert = require('node:assert/strict');
const { dueReminder } = require('./schedule');

test('morning and night times use the phone time zone', () => {
  assert.equal(dueReminder(new Date('2027-01-01T07:30:00Z'), 'UTC')?.period, 'morning');
  assert.equal(dueReminder(new Date('2027-01-01T19:30:00Z'), 'UTC')?.period, 'night');
  assert.equal(dueReminder(new Date('2027-01-01T07:45:00Z'), 'UTC'), null);
  assert.equal(dueReminder(new Date('2027-01-01T02:00:00Z'), 'Asia/Kolkata')?.time, '07:30');
});
test('completed periods stop reminders only for that day', () => {
  const complete = { date: '2027-01-01', morning: [true, true, true, true], night: [false, false, false] };
  assert.equal(dueReminder(new Date('2027-01-01T08:00:00Z'), 'UTC', complete), null);
  assert.equal(dueReminder(new Date('2027-01-01T19:30:00Z'), 'UTC', complete)?.period, 'night');
  assert.equal(dueReminder(new Date('2027-01-02T07:30:00Z'), 'UTC', complete)?.period, 'morning');
});
