# Medication Reminders

An installable personal medication checklist. Morning has 4 items; night has 3. Each day starts with a fresh checklist. Medicine names and all nine reminder times can be edited on the phone. The default times are 7:30, 8:00, 8:30, 9:00, and 9:30 AM, plus 7:30, 8:00, 8:30, and 9:00 PM in the phone's time zone. A period's later reminders stop after every item in that period is checked when the push server is in use.

**Vercel serves the checklist only.** `vercel.json` selects a static deployment so the site loads without a server error. The push server needs a persistent writable `data/state.json` and a process that stays awake to check the schedule. Vercel Functions have ephemeral local storage and do not keep the `setInterval` timer running between requests. Scheduled push reminders will not work on Vercel. Use an always-running Node host with persistent storage for reminders. The phone itself needs no database or account.

For Android with no server or database, a separate native Android app can schedule alarms on the phone and share its local checklist with a native widget. A PWA cannot schedule reliable notifications after it is closed. If you want to keep this as a web app, the alternative is a persistent push subscription store and a scheduled push sender.

The native Android app is in [`android/`](android/README.md). It has its own local checklist, alerts, and widget. It does not sync with browser storage on the Vercel website.

## Run locally

1. Install Node.js 20 or newer.
2. Run `npm install` and `npm start` in this folder.
3. Open `http://localhost:3000`. The terminal prints a private **access key**. Paste it into **Reminders & setup** in the app.

The server creates `data/state.json` with the access key, push keys, subscriptions, and checklist sync. Keep this file private and persistent. Back it up before moving or redeploying. The checklist is also stored on the phone for offline use.

## Put it on a phone

Host this Node server on an **HTTPS** address with an always-running process and persistent writable storage for `data/` (or set `DATA_DIR` to a persistent directory). The host must allow outgoing network requests to push services. `PORT` is supported. Open the HTTPS address on your phone and add it to your Home Screen. On iPhone, use Safari's Share menu → **Add to Home Screen**, then open the installed icon. On Android, use the browser's **Install app** or **Add to Home screen** action. Enter the server's access key and tap **Enable notifications**, then **Send test notification**.

The server must stay running for scheduled reminders. If the host sleeps or loses network access, a reminder at that time may be missed. Phone notification and Focus settings can also silence delivery. This app is a convenience reminder, not a medical safety system.

## Security and privacy

Keep the access key secret. Anyone with it can connect a device and receive reminders. The server stores push endpoints and checklist state in `data/state.json`. The app stores the key and checklist in that phone's browser storage. This simple personal app has no user accounts or cross-device checklist merge.

## Widget

The PWA can be installed as a Home Screen icon, but standard PWAs cannot create native Home Screen widgets on Android. An Android companion app with a native widget could show and update the seven items locally; that is a separate Android app project, not a feature a website can install by itself.
