package com.sohith.medications;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.widget.RemoteViews;

public class MedicineWidget extends AppWidgetProvider {
    private static final String TOGGLE = "com.sohith.medications.TOGGLE";
    private static final int[] MORNING_IDS = {R.id.m1, R.id.m2, R.id.m3, R.id.m4};
    private static final int[] NIGHT_IDS = {R.id.n1, R.id.n2, R.id.n3};

    @Override public void onReceive(Context context, Intent intent) {
        if (TOGGLE.equals(intent.getAction())) {
            String period = intent.getStringExtra("period");
            int index = intent.getIntExtra("index", -1);
            if (State.validPeriod(period) && index >= 0 && index < State.count(period)) State.toggle(context, period, index);
            return;
        }
        super.onReceive(context, intent);
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] widgetIds) {
        for (int id : widgetIds) manager.updateAppWidget(id, views(context));
    }

    static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName provider = new ComponentName(context, MedicineWidget.class);
        int[] ids = manager.getAppWidgetIds(provider);
        for (int id : ids) manager.updateAppWidget(id, views(context));
    }

    private static RemoteViews views(Context context) {
        State.ensureToday(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.medicine_widget);
        Intent open = new Intent(context, MainActivity.class);
        PendingIntent launch = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_title, launch);
        bind(context, views, State.MORNING, MORNING_IDS);
        bind(context, views, State.NIGHT, NIGHT_IDS);
        return views;
    }

    private static void bind(Context context, RemoteViews views, String period, int[] ids) {
        for (int i = 0; i < ids.length; i++) {
            views.setInt(ids[i], "setBackgroundColor", State.isDone(context, period, i)
                    ? Color.rgb(50, 150, 92) : Color.rgb(216, 97, 97));
            Intent toggle = new Intent(context, MedicineWidget.class);
            toggle.setAction(TOGGLE);
            toggle.putExtra("period", period);
            toggle.putExtra("index", i);
            int requestCode = (State.MORNING.equals(period) ? 300 : 400) + i;
            PendingIntent pending = PendingIntent.getBroadcast(context, requestCode, toggle, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(ids[i], pending);
        }
    }
}
