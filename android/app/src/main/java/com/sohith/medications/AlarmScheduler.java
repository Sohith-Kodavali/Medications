package com.sohith.medications;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.util.Calendar;

final class AlarmScheduler {
    private AlarmScheduler() {}

    static boolean exactAllowed(Context context) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        return Build.VERSION.SDK_INT < 31 || manager.canScheduleExactAlarms();
    }

    private static int requestCode(String period, int index) {
        return (State.MORNING.equals(period) ? 100 : 200) + index;
    }

    private static PendingIntent alarmIntent(Context context, String period, int index, int flags) {
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction("com.sohith.medications.REMINDER");
        intent.putExtra("period", period);
        intent.putExtra("index", index);
        return PendingIntent.getBroadcast(context, requestCode(period, index), intent, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static void rescheduleAll(Context context) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        for (String period : new String[]{State.MORNING, State.NIGHT}) {
            for (int i = 0; i < State.timeCount(period); i++) {
                PendingIntent old = alarmIntent(context, period, i, PendingIntent.FLAG_NO_CREATE);
                if (old != null) { manager.cancel(old); old.cancel(); }
                schedule(context, period, i);
            }
        }
    }

    static void schedule(Context context, String period, int index) {
        String[] pieces = State.time(context, period, index).split(":");
        Calendar when = Calendar.getInstance();
        when.set(Calendar.HOUR_OF_DAY, Integer.parseInt(pieces[0]));
        when.set(Calendar.MINUTE, Integer.parseInt(pieces[1]));
        when.set(Calendar.SECOND, 0);
        when.set(Calendar.MILLISECOND, 0);
        if (when.getTimeInMillis() <= System.currentTimeMillis()) when.add(Calendar.DAY_OF_YEAR, 1);

        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pending = alarmIntent(context, period, index, PendingIntent.FLAG_UPDATE_CURRENT);
        try {
            if (exactAllowed(context)) manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), pending);
            else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), pending);
        } catch (SecurityException denied) {
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), pending);
        }
    }
}
