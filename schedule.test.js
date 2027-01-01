const { test } = require('node:test');
const assert = require('node:assert/strict');
const { dueReminder, validTimes } = require('./schedule');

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
test('custom times replace the default reminder slots', () => {
  const times = { morning: ['06:10', '06:40', '07:10', '07:40', '08:10'], night: ['18:10', '18:40', '19:10', '19:40'] };
  assert.equal(dueReminder(new Date('2027-01-01T06:10:00Z'), 'UTC', {}, times)?.period, 'morning');
  assert.equal(dueReminder(new Date('2027-01-01T07:30:00Z'), 'UTC', {}, times), null);
  assert.equal(dueReminder(new Date('2027-01-01T19:40:00Z'), 'UTC', {}, times)?.period, 'night');
});
test('a reminder time cannot be assigned twice', () => {
  assert.equal(validTimes({ morning: ['07:30', '08:00', '08:30', '09:00', '09:30'], night: ['09:30', '20:00', '20:30', '21:00'] }), false);
});
