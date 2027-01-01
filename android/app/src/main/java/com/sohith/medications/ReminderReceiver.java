package com.sohith.medications;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

public class ReminderReceiver extends BroadcastReceiver {
    private static final String CHANNEL = "medication_reminders";

    @Override public void onReceive(Context context, Intent intent) {
        String period = intent.getStringExtra("period");
        int index = intent.getIntExtra("index", -1);
        if (!State.validPeriod(period) || index < 0 || index >= State.timeCount(period)) return;
        State.ensureToday(context);
        if (!State.allDone(context, period)) show(context, period, index, false);
        AlarmScheduler.schedule(context, period, index);
        MedicineWidget.updateAll(context);
    }

    static void show(Context context, String period, int index, boolean test) {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Medication reminders", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Morning and night medicine alerts");
        manager.createNotificationChannel(channel);

        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent content = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String label = State.MORNING.equals(period) ? "Morning" : "Night";
        Notification notification = new Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(test ? "Medication test alert" : label + " medication reminder")
                .setContentText(test ? "Your phone can show medication alerts." : "Open your checklist and mark the medicines you took.")
                .setContentIntent(content)
                .setAutoCancel(true)
                .setCategory(Notification.CATEGORY_REMINDER)
                .build();
        manager.notify(test ? 999 : (State.MORNING.equals(period) ? 100 : 200) + index, notification);
    }
}
