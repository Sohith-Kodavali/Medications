const counts = { morning: 4, night: 3 };
const defaultTimes = { morning: ['07:30', '08:00', '08:30', '09:00', '09:30'], night: ['19:30', '20:00', '20:30', '21:00'] };
const keyInput = document.querySelector('#access-key');
const status = document.querySelector('#notification-status');
const enableButton = document.querySelector('#enable-button');
const testButton = document.querySelector('#test-button');
let deferredInstall = null;
let subscription = null;
let editingPeriod = null;

function settingsData() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('meds-settings')) || {}; } catch {}
  const names = {};
  const times = {};
  for (const [period, count] of Object.entries(counts)) {
    names[period] = Array.from({ length: count }, (_, index) => {
      const value = saved.names?.[period]?.[index];
      return typeof value === 'string' && value.trim() ? value.trim().slice(0, 60) : `Medication ${index + 1}`;
    });
    const candidate = saved.times?.[period];
    times[period] = Array.isArray(candidate) && candidate.length === defaultTimes[period].length &&
      candidate.every(value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value))
      ? [...candidate] : [...defaultTimes[period]];
  }
  return { names, times };
}
function saveSettings(value) { localStorage.setItem('meds-settings', JSON.stringify(value)); }
function timeLabel(value) {
  const [hour, minute] = value.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}
function renderTimeForm() {
  const times = settingsData().times;
  for (const period of Object.keys(counts)) {
    const group = document.querySelector(`#${period}-times`);
    group.replaceChildren();
    const heading = document.createElement('strong');
    heading.textContent = period === 'morning' ? 'Morning' : 'Night';
    const grid = document.createElement('div');
    grid.className = 'time-grid';
    times[period].forEach((time, index) => {
      const label = document.createElement('label');
      label.textContent = `Reminder ${index + 1}`;
      const input = document.createElement('input');
      input.type = 'time';
      input.value = time;
      input.required = true;
      input.dataset.period = period;
      label.append(input);
      grid.append(label);
    });
    group.append(heading, grid);
  }
}

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
function freshChecklist() { return { date: today(), morning: Array(4).fill(false), night: Array(3).fill(false) }; }
function checklist() {
  try {
    const saved = JSON.parse(localStorage.getItem('meds-checklist'));
    if (saved?.date === today() && saved.morning?.length === 4 && saved.night?.length === 3) return saved;
  } catch {}
  const fresh = freshChecklist();
  localStorage.setItem('meds-checklist', JSON.stringify(fresh));
  return fresh;
}
function saveChecklist(value) {
  localStorage.setItem('meds-checklist', JSON.stringify(value));
  render();
  syncChecklist(value).catch(() => { status.textContent = 'Checklist saved here; server sync will retry when you reopen the app.'; });
}
function render() {
  const data = checklist();
  const settings = settingsData();
  document.querySelector('#date-label').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
  let completed = 0;
  for (const [period, count] of Object.entries(counts)) {
    const list = document.querySelector(`#${period}-list`);
    list.replaceChildren();
    const sortedTimes = [...settings.times[period]].sort();
    document.querySelector(`#${period}-summary`).textContent = `${timeLabel(sortedTimes[0])} – ${timeLabel(sortedTimes.at(-1))}`;
    document.querySelector(`#edit-${period}`).textContent = editingPeriod === period ? 'Editing' : 'Edit';
    data[period].forEach((checked, index) => {
      if (editingPeriod === period) {
        const row = document.createElement('div');
        row.className = 'medicine-row';
        const label = document.createElement('label');
        label.textContent = `${index + 1}.`;
        label.htmlFor = `${period}-name-${index}`;
        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.id = label.htmlFor;
        nameInput.className = 'name-input';
        nameInput.maxLength = 60;
        nameInput.value = settings.names[period][index];
        row.append(label, nameInput);
        list.append(row);
        return;
      }
      const row = document.createElement('label');
      row.className = 'medicine-row';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = checked;
      input.setAttribute('aria-label', `${period} ${settings.names[period][index]}`);
      input.addEventListener('change', () => {
        const updated = checklist();
        updated[period][index] = input.checked;
        saveChecklist(updated);
      });
      const text = document.createElement('span');
      text.textContent = settings.names[period][index];
      row.append(input, text);
      list.append(row);
    });
    if (editingPeriod === period) {
      const actions = document.createElement('div');
      actions.className = 'edit-actions';
      const save = document.createElement('button');
      save.type = 'button'; save.className = 'save-name'; save.textContent = 'Save names';
      save.addEventListener('click', () => {
        const values = [...list.querySelectorAll('.name-input')].map(input => input.value.trim());
        if (values.some(value => !value)) { alert('Enter a name for every medication.'); return; }
        const updated = settingsData();
        updated.names[period] = values;
        saveSettings(updated);
        editingPeriod = null;
        render();
      });
      const cancel = document.createElement('button');
      cancel.type = 'button'; cancel.className = 'cancel-name'; cancel.textContent = 'Cancel';
      cancel.addEventListener('click', () => { editingPeriod = null; render(); });
      actions.append(save, cancel);
      list.append(actions);
    }
    const done = data[period].filter(Boolean).length;
    completed += done;
    document.querySelector(`#${period}-count`).textContent = `${done}/${count}`;
  }
  document.querySelector('#progress-text').textContent = `${completed} of 7`;
  document.querySelector('#progress-fill').style.width = `${completed / 7 * 100}%`;
}

for (const period of Object.keys(counts)) {
  document.querySelector(`#edit-${period}`).addEventListener('click', () => {
    editingPeriod = editingPeriod === period ? null : period;
    render();
  });
}
document.querySelector('#time-form').addEventListener('submit', async event => {
  event.preventDefault();
  const updated = settingsData();
  for (const period of Object.keys(counts)) {
    const values = [...document.querySelectorAll(`input[data-period="${period}"]`)].map(input => input.value);
    if (new Set(values).size !== values.length) {
      document.querySelector('#time-status').textContent = `Choose different times for each ${period} reminder.`;
      return;
    }
    updated.times[period] = values;
  }
  if (new Set([...updated.times.morning, ...updated.times.night]).size !== 9) {
    document.querySelector('#time-status').textContent = 'Each reminder needs a different time.';
    return;
  }
  saveSettings(updated);
  render();
  const timeStatus = document.querySelector('#time-status');
  if (!subscription) { timeStatus.textContent = 'Times saved on this phone. Closed-app alerts require a push server or Android app.'; return; }
  try {
    await api('/api/schedule', 'PUT', { endpoint: subscription.endpoint, times: updated.times });
    timeStatus.textContent = 'Times saved and synced to the reminder server.';
  } catch { timeStatus.textContent = 'Times saved on this phone. Server sync will retry when you reopen the app.'; }
});

function api(path, method = 'GET', body) {
  return fetch(path, {
    method,
    headers: { 'content-type': 'application/json', 'x-access-key': localStorage.getItem('meds-access-key') || '' },
    body: body ? JSON.stringify(body) : undefined,
  }).then(async response => {
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Request failed');
    return data;
  });
}
async function syncChecklist(value = checklist()) {
  if (!subscription) return;
  await api('/api/checklist', 'PUT', { endpoint: subscription.endpoint, checklist: value });
}
function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - base64.length % 4) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}
async function getRegistration() {
  if (!('serviceWorker' in navigator)) throw new Error('Service workers are unavailable on this phone/browser.');
  return navigator.serviceWorker.register('/sw.js');
}
async function enableNotifications() {
  enableButton.disabled = true;
  try {
    const key = keyInput.value.trim();
    if (!key) throw new Error('Enter the access key shown by your server.');
    localStorage.setItem('meds-access-key', key);
    if (!window.isSecureContext || !('PushManager' in window) || !('Notification' in window)) {
      throw new Error('Install over HTTPS on a supported phone/browser.');
    }
    if (Notification.permission === 'denied') throw new Error('Notifications are blocked in phone settings.');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('Notification permission was not granted.');
    const registration = await getRegistration();
    const config = await api('/api/config');
    subscription = await registration.pushManager.getSubscription();
    if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(config.publicKey) });
    await api('/api/subscribe', 'POST', { subscription: subscription.toJSON(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, checklist: checklist(), times: settingsData().times });
    status.textContent = 'Notifications enabled on this phone.';
    testButton.hidden = false;
  } catch (error) { status.textContent = error.message; }
  finally { enableButton.disabled = false; }
}

enableButton.addEventListener('click', enableNotifications);
testButton.addEventListener('click', async () => {
  try {
    await api('/api/test', 'POST', { endpoint: subscription.endpoint });
    status.textContent = 'Test notification sent.';
  } catch (error) { status.textContent = error.message; }
});
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstall = event;
  document.querySelector('#install-button').hidden = false;
});
document.querySelector('#install-button').addEventListener('click', async () => {
  if (deferredInstall) await deferredInstall.prompt();
  deferredInstall = null;
  document.querySelector('#install-button').hidden = true;
});

keyInput.value = localStorage.getItem('meds-access-key') || '';
renderTimeForm();
render();
const backendReady = api('/api/config').then(() => true).catch(() => {
  document.querySelector('#access-key-label').hidden = true;
  keyInput.hidden = true;
  enableButton.hidden = true;
  testButton.hidden = true;
  status.textContent = 'Checklist-only mode: this host cannot send scheduled notifications. Use an always-running Node server for reminders.';
  return false;
});
getRegistration().then(async registration => {
  if (!await backendReady) return;
  subscription = await registration.pushManager?.getSubscription();
  if (subscription && keyInput.value) {
    try {
      await api('/api/subscribe', 'POST', { subscription: subscription.toJSON(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, checklist: checklist(), times: settingsData().times });
      status.textContent = 'Notifications enabled on this phone.';
      testButton.hidden = false;
    } catch { status.textContent = 'Reconnect notifications in Reminders & setup.'; }
  }
}).catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); syncChecklist().catch(() => {}); } });
setInterval(() => { if (!document.hidden) render(); }, 60_000);
