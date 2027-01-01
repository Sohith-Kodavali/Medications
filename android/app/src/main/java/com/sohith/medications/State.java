package com.sohith.medications;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.Calendar;
import java.util.Locale;

final class State {
    static final String MORNING = "morning";
    static final String NIGHT = "night";
    static final int MORNING_COUNT = 4;
    static final int NIGHT_COUNT = 3;
    private static final String[] MORNING_TIMES = {"07:30", "08:00", "08:30", "09:00", "09:30"};
    private static final String[] NIGHT_TIMES = {"19:30", "20:00", "20:30", "21:00"};

    private State() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("medication_state", Context.MODE_PRIVATE);
    }

    static int count(String period) { return MORNING.equals(period) ? MORNING_COUNT : NIGHT_COUNT; }
    static int timeCount(String period) { return MORNING.equals(period) ? MORNING_TIMES.length : NIGHT_TIMES.length; }
    static boolean validPeriod(String period) { return MORNING.equals(period) || NIGHT.equals(period); }

    private static String today() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static void ensureToday(Context context) {
        SharedPreferences p = prefs(context);
        String date = today();
        if (date.equals(p.getString("checklist_date", ""))) return;
        SharedPreferences.Editor edit = p.edit().putString("checklist_date", date);
        for (String period : new String[]{MORNING, NIGHT}) {
            for (int i = 0; i < count(period); i++) edit.putBoolean("done_" + period + "_" + i, false);
        }
        edit.commit();
    }

    static boolean isDone(Context context, String period, int index) {
        ensureToday(context);
        return prefs(context).getBoolean("done_" + period + "_" + index, false);
    }

    static void setDone(Context context, String period, int index, boolean done) {
        if (!validPeriod(period) || index < 0 || index >= count(period)) return;
        ensureToday(context);
        prefs(context).edit().putBoolean("done_" + period + "_" + index, done).commit();
        MedicineWidget.updateAll(context);
    }

    static void toggle(Context context, String period, int index) {
        setDone(context, period, index, !isDone(context, period, index));
    }

    static boolean allDone(Context context, String period) {
        for (int i = 0; i < count(period); i++) if (!isDone(context, period, i)) return false;
        return true;
    }

    static int totalDone(Context context) {
        int total = 0;
        for (String period : new String[]{MORNING, NIGHT}) for (int i = 0; i < count(period); i++) if (isDone(context, period, i)) total++;
        return total;
    }

    static String name(Context context, String period, int index) {
        return prefs(context).getString("name_" + period + "_" + index, "Medication " + (index + 1));
    }

    static void setName(Context context, String period, int index, String name) {
        if (!validPeriod(period) || index < 0 || index >= count(period)) return;
        String clean = name.trim();
        if (!clean.isEmpty()) prefs(context).edit().putString("name_" + period + "_" + index, clean).commit();
    }

    static String time(Context context, String period, int index) {
        String[] defaults = MORNING.equals(period) ? MORNING_TIMES : NIGHT_TIMES;
        return prefs(context).getString("time_" + period + "_" + index, defaults[index]);
    }

    static void setTime(Context context, String period, int index, int hour, int minute) {
        if (!validPeriod(period) || index < 0 || index >= timeCount(period)) return;
        prefs(context).edit().putString("time_" + period + "_" + index,
                String.format(Locale.US, "%02d:%02d", hour, minute)).commit();
    }
}
