# Android medication app

This is a separate native Android app for the same personal medication routine. It works without a server, account, database, or internet connection.

- Morning: 4 editable medicine names and 5 editable reminder times (7:30, 8:00, 8:30, 9:00, 9:30 AM by default).
- Night: 3 editable medicine names and 4 editable reminder times (7:30, 8:00, 8:30, 9:00 PM by default).
- The seven checkboxes reset each day. Later reminders for a period are skipped once all its medicines are checked.
- A Home Screen widget shows morning 1–4 and night 1–3. Red means unchecked; tap a number to mark it green. Changes are shared with the Android app.
- Android schedules the alerts locally. They are restored after a restart or time-zone change.

## Install

1. Copy the supplied APK to your Android phone and open it with the Files app. Allow installation from that source if Android asks.
2. Open **Medications** and tap **Enable on-time alerts**. Grant **Notifications** and **Alarms & reminders** when prompted. The app reports whether both are enabled.
3. Tap **Send test alert** to check your phone's notification settings.
4. On your Home Screen, long-press an empty area, open **Widgets**, find **Medications**, and add the widget.

Android may silence alerts with Focus/Do Not Disturb or device-specific battery restrictions. If exact alarm access is denied, the app schedules inexact fallback alerts, which can arrive late. It does not replace medical advice or a dedicated safety alarm.

This native app stores its own checklist and settings. It does not share data with the Vercel website because the website's browser storage is separate. Use the native app and widget together for one consistent checklist.

## Build

Open this `android/` folder in Android Studio, or run `gradlew assembleDebug` with Android SDK 35 and JDK 17 installed. The APK appears at `app/build/outputs/apk/debug/app-debug.apk`.

The supplied installable APK is a signed release build. Keep the separate signing key and password file safe: Android requires the same key for future updates that preserve your app data. The key is not committed to GitHub.
