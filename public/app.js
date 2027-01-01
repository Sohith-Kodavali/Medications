const counts = { morning: 4, night: 3 };
const keyInput = document.querySelector('#access-key');
const status = document.querySelector('#notification-status');
const enableButton = document.querySelector('#enable-button');
const testButton = document.querySelector('#test-button');
let deferredInstall = null;
let subscription = null;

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
  document.querySelector('#date-label').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
  let completed = 0;
  for (const [period, count] of Object.entries(counts)) {
    const list = document.querySelector(`#${period}-list`);
    list.replaceChildren();
    data[period].forEach((checked, index) => {
      const row = document.createElement('label');
      row.className = 'medicine-row';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = checked;
      input.setAttribute('aria-label', `${period} medication ${index + 1}`);
      input.addEventListener('change', () => {
        const updated = checklist();
        updated[period][index] = input.checked;
        saveChecklist(updated);
      });
      const text = document.createElement('span');
      text.textContent = `Medication ${index + 1}`;
      row.append(input, text);
      list.append(row);
    });
    const done = data[period].filter(Boolean).length;
    completed += done;
    document.querySelector(`#${period}-count`).textContent = `${done}/${count}`;
  }
  document.querySelector('#progress-text').textContent = `${completed} of 7`;
  document.querySelector('#progress-fill').style.width = `${completed / 7 * 100}%`;
}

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
    await api('/api/subscribe', 'POST', { subscription: subscription.toJSON(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, checklist: checklist() });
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
      await api('/api/subscribe', 'POST', { subscription: subscription.toJSON(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, checklist: checklist() });
      status.textContent = 'Notifications enabled on this phone.';
      testButton.hidden = false;
    } catch { status.textContent = 'Reconnect notifications in Reminders & setup.'; }
  }
}).catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); syncChecklist().catch(() => {}); } });
setInterval(() => { if (!document.hidden) render(); }, 60_000);
