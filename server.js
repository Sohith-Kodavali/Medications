const express = require('express');
const webpush = require('web-push');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { dueReminder, TIMES, validTimes } = require('./schedule');

const app = express();
const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
const dataFile = path.join(dataDir, 'state.json');
fs.mkdirSync(dataDir, { recursive: true });

function save() {
  const temp = `${dataFile}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(state, null, 2));
  fs.renameSync(temp, dataFile);
}

const state = fs.existsSync(dataFile)
  ? JSON.parse(fs.readFileSync(dataFile, 'utf8'))
  : { accessKey: crypto.randomBytes(18).toString('base64url'), vapid: webpush.generateVAPIDKeys(), devices: {} };
if (!state.accessKey || !state.vapid || !state.devices) throw new Error('Invalid data/state.json');
if (!fs.existsSync(dataFile)) save();
webpush.setVapidDetails('https://github.com/Sohith-Kodavali/Medications', state.vapid.publicKey, state.vapid.privateKey);

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.get('/api/config', (_req, res) => res.json({ publicKey: state.vapid.publicKey, times: TIMES }));

function authorized(req, res, next) {
  const supplied = req.get('x-access-key') || '';
  const expected = state.accessKey;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: 'Incorrect access key' });
  next();
}
app.use('/api', authorized);

function validZone(zone) {
  try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true; }
  catch { return false; }
}
function deviceId(endpoint) { return crypto.createHash('sha256').update(endpoint).digest('hex'); }
function validChecklist(value) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value.date) &&
    Array.isArray(value.morning) && value.morning.length === 4 && value.morning.every(v => typeof v === 'boolean') &&
    Array.isArray(value.night) && value.night.length === 3 && value.night.every(v => typeof v === 'boolean');
}

app.post('/api/subscribe', (req, res) => {
  const { subscription, timeZone, checklist, times } = req.body || {};
  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth || !validZone(timeZone) || (times && !validTimes(times))) {
    return res.status(400).json({ error: 'Invalid push subscription, time zone, or reminder times' });
  }
  const id = deviceId(subscription.endpoint);
  const prior = state.devices[id];
  state.devices[id] = {
    subscription, timeZone,
    checklist: validChecklist(checklist) ? checklist : prior?.checklist || null,
    times: validTimes(times) ? times : prior?.times || TIMES,
    lastSent: prior?.lastSent || null,
  };
  save();
  res.json({ ok: true, id });
});

app.put('/api/schedule', (req, res) => {
  const { endpoint, times } = req.body || {};
  const device = typeof endpoint === 'string' && state.devices[deviceId(endpoint)];
  if (!device || !validTimes(times)) return res.status(400).json({ error: 'Invalid reminder times or device' });
  device.times = times;
  save();
  res.json({ ok: true });
});

app.put('/api/checklist', (req, res) => {
  const { endpoint, checklist } = req.body || {};
  const device = typeof endpoint === 'string' && state.devices[deviceId(endpoint)];
  if (!device || !validChecklist(checklist)) return res.status(400).json({ error: 'Enable reminders first' });
  device.checklist = checklist;
  save();
  res.json({ ok: true });
});

app.post('/api/test', async (req, res) => {
  const endpoint = req.body?.endpoint;
  const device = typeof endpoint === 'string' && state.devices[deviceId(endpoint)];
  if (!device) return res.status(400).json({ error: 'Enable reminders first' });
  try {
    await webpush.sendNotification(device.subscription, JSON.stringify({
      title: 'Medication reminder test', body: 'Notifications are ready.', tag: 'medication-test',
    }));
    res.json({ ok: true });
  } catch (error) {
    res.status(502).json({ error: `Push failed (${error.statusCode || 'network error'})` });
  }
});

app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html' }));

let checking = false;
async function checkReminders() {
  if (checking) return;
  checking = true;
  try {
    const now = new Date();
    for (const [id, device] of Object.entries(state.devices)) {
      const reminder = dueReminder(now, device.timeZone, device.checklist, device.times);
      if (!reminder || device.lastSent === reminder.slot) continue;
      const label = reminder.period === 'morning' ? 'Morning' : 'Night';
      try {
        await webpush.sendNotification(device.subscription, JSON.stringify({
          title: `${label} medication reminder`,
          body: `Check your ${label.toLowerCase()} medicines in the app.`,
          tag: reminder.slot,
        }));
        device.lastSent = reminder.slot;
        save();
      } catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) {
          delete state.devices[id]; save();
        } else console.error('Push delivery failed:', error.message);
      }
    }
  } finally { checking = false; }
}

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Medication reminders: http://localhost:${port}`);
  console.log(`Access key: ${state.accessKey}`);
  console.log(`Data file: ${dataFile}`);
  checkReminders();
  setInterval(checkReminders, 30_000);
});
