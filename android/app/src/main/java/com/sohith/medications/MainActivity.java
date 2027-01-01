package com.sohith.medications;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.TimePickerDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputFilter;
import android.view.View;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.util.Locale;

public class MainActivity extends Activity {
    private static final int NOTIFICATION_REQUEST = 7;
    private static final int GREEN = Color.rgb(38, 115, 75);
    private static final int DARK = Color.rgb(23, 35, 29);
    private static final int MUTED = Color.rgb(103, 119, 107);
    private ScrollView scrollView;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        State.ensureToday(this);
        AlarmScheduler.rescheduleAll(this);
        render();
    }

    @Override protected void onResume() {
        super.onResume();
        State.ensureToday(this);
        AlarmScheduler.rescheduleAll(this);
        MedicineWidget.updateAll(this);
        render();
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    private GradientDrawable background(int color, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(radius));
        return shape;
    }

    private TextView text(String value, int size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        if (bold) view.setTypeface(null, Typeface.BOLD);
        return view;
    }

    private LinearLayout column() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        return layout;
    }

    private LinearLayout card() {
        LinearLayout layout = column();
        layout.setPadding(dp(17), dp(17), dp(17), dp(17));
        layout.setBackground(background(Color.WHITE, 18));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.bottomMargin = dp(14);
        layout.setLayoutParams(params);
        return layout;
    }

    private Button button(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setTextSize(13);
        button.setAllCaps(false);
        button.setTextColor(GREEN);
        button.setBackgroundTintList(ColorStateList.valueOf(Color.rgb(231, 244, 234)));
        return button;
    }

    private void render() {
        int oldY = scrollView == null ? 0 : scrollView.getScrollY();
        scrollView = new ScrollView(this);
        scrollView.setFillViewport(true);
        scrollView.setBackgroundColor(Color.rgb(246, 248, 245));
        LinearLayout page = column();
        page.setPadding(dp(20), dp(28), dp(20), dp(28));
        scrollView.addView(page);

        TextView eyebrow = text("DAILY ROUTINE", 11, GREEN, true);
        page.addView(eyebrow);
        TextView title = text("My medications", 34, DARK, true);
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(-1, -2);
        titleParams.topMargin = dp(7);
        page.addView(title, titleParams);
        TextView progress = text(State.totalDone(this) + " of 7 taken today", 15, MUTED, false);
        LinearLayout.LayoutParams progressParams = new LinearLayout.LayoutParams(-1, -2);
        progressParams.topMargin = dp(5);
        progressParams.bottomMargin = dp(20);
        page.addView(progress, progressParams);

        page.addView(medicineCard(State.MORNING));
        page.addView(medicineCard(State.NIGHT));
        page.addView(reminderCard());

        TextView note = text("Saved on this phone. The checklist resets each day.", 12, MUTED, false);
        note.setTextAlignment(View.TEXT_ALIGNMENT_CENTER);
        page.addView(note);
        setContentView(scrollView);
        scrollView.post(() -> scrollView.scrollTo(0, oldY));
    }

    private LinearLayout medicineCard(String period) {
        LinearLayout section = card();
        LinearLayout heading = new LinearLayout(this);
        heading.setOrientation(LinearLayout.HORIZONTAL);
        heading.setGravity(android.view.Gravity.CENTER_VERTICAL);
        String label = State.MORNING.equals(period) ? "Morning" : "Night";
        TextView name = text(label, 21, DARK, true);
        heading.addView(name, new LinearLayout.LayoutParams(0, -2, 1));
        Button edit = button("Edit names");
        edit.setOnClickListener(view -> editNames(period));
        heading.addView(edit);
        section.addView(heading);

        for (int i = 0; i < State.count(period); i++) {
            final int index = i;
            CheckBox check = new CheckBox(this);
            check.setText((i + 1) + ".  " + State.name(this, period, i));
            check.setTextSize(16);
            check.setTextColor(DARK);
            check.setButtonTintList(ColorStateList.valueOf(GREEN));
            check.setChecked(State.isDone(this, period, i));
            check.setPadding(0, dp(7), 0, dp(7));
            check.setOnCheckedChangeListener((buttonView, checked) -> {
                State.setDone(this, period, index, checked);
                render();
            });
            section.addView(check);
        }
        return section;
    }

    private LinearLayout reminderCard() {
        LinearLayout section = card();
        section.addView(text("Reminders", 20, DARK, true));
        TextView status = text(permissionStatus(), 13, MUTED, false);
        LinearLayout.LayoutParams statusParams = new LinearLayout.LayoutParams(-1, -2);
        statusParams.topMargin = dp(5);
        statusParams.bottomMargin = dp(8);
        section.addView(status, statusParams);

        Button enable = button("Enable on-time alerts");
        enable.setOnClickListener(view -> enableReminders());
        section.addView(enable);
        Button test = button("Send test alert");
        test.setOnClickListener(view -> {
            if (!notificationsAllowed()) { enableReminders(); return; }
            ReminderReceiver.show(this, State.MORNING, 0, true);
            Toast.makeText(this, "Test alert sent", Toast.LENGTH_SHORT).show();
        });
        section.addView(test);

        for (String period : new String[]{State.MORNING, State.NIGHT}) {
            TextView heading = text(State.MORNING.equals(period) ? "Morning times" : "Night times", 15, DARK, true);
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
            p.topMargin = dp(14);
            section.addView(heading, p);
            for (int i = 0; i < State.timeCount(period); i++) {
                final int index = i;
                Button time = button("Reminder " + (i + 1) + "   ·   " + displayTime(State.time(this, period, i)));
                time.setOnClickListener(view -> editTime(period, index));
                section.addView(time);
            }
        }
        return section;
    }

    private String permissionStatus() {
        if (!notificationsAllowed()) return "Allow notifications to see alerts on this phone.";
        if (!AlarmScheduler.exactAllowed(this)) return "Alerts are enabled, but may arrive late. Allow Alarms & reminders for exact times.";
        return "On-time alerts enabled. Later alerts stop when a period is complete.";
    }

    private boolean notificationsAllowed() {
        return Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private void enableReminders() {
        if (!notificationsAllowed()) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATION_REQUEST);
            return;
        }
        askForExactAlarmPermission();
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grants) {
        super.onRequestPermissionsResult(requestCode, permissions, grants);
        if (requestCode == NOTIFICATION_REQUEST && grants.length > 0 && grants[0] == PackageManager.PERMISSION_GRANTED) askForExactAlarmPermission();
        render();
    }

    private void askForExactAlarmPermission() {
        if (AlarmScheduler.exactAllowed(this)) {
            AlarmScheduler.rescheduleAll(this);
            Toast.makeText(this, "On-time alerts are enabled", Toast.LENGTH_SHORT).show();
            render();
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("Allow on-time alerts")
                .setMessage("Android needs Alarms & reminders access to show medication alerts at the exact times you choose.")
                .setPositiveButton("Open settings", (dialog, which) -> {
                    Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName()));
                    try { startActivity(intent); }
                    catch (ActivityNotFoundException missing) { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
                })
                .setNegativeButton("Later", null)
                .show();
    }

    private void editNames(String period) {
        LinearLayout fields = column();
        fields.setPadding(dp(18), dp(8), dp(18), dp(8));
        EditText[] edits = new EditText[State.count(period)];
        for (int i = 0; i < edits.length; i++) {
            EditText edit = new EditText(this);
            edit.setSingleLine(true);
            edit.setText(State.name(this, period, i));
            edit.setHint("Medication " + (i + 1));
            edit.setFilters(new InputFilter[]{new InputFilter.LengthFilter(60)});
            fields.addView(edit);
            edits[i] = edit;
        }
        new AlertDialog.Builder(this)
                .setTitle((State.MORNING.equals(period) ? "Morning" : "Night") + " medicine names")
                .setView(fields)
                .setPositiveButton("Save", (dialog, which) -> {
                    for (int i = 0; i < edits.length; i++) State.setName(this, period, i, edits[i].getText().toString());
                    render();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private static String displayTime(String value) {
        String[] parts = value.split(":");
        int hour = Integer.parseInt(parts[0]);
        return String.format(Locale.US, "%d:%s %s", hour % 12 == 0 ? 12 : hour % 12, parts[1], hour < 12 ? "AM" : "PM");
    }

    private void editTime(String period, int index) {
        String[] parts = State.time(this, period, index).split(":");
        int hour = Integer.parseInt(parts[0]);
        int minute = Integer.parseInt(parts[1]);
        new TimePickerDialog(this, (picker, selectedHour, selectedMinute) -> {
            String chosen = String.format(Locale.US, "%02d:%02d", selectedHour, selectedMinute);
            for (String otherPeriod : new String[]{State.MORNING, State.NIGHT}) {
                for (int i = 0; i < State.timeCount(otherPeriod); i++) {
                    if (otherPeriod.equals(period) && i == index) continue;
                    if (chosen.equals(State.time(this, otherPeriod, i))) {
                        Toast.makeText(this, "Choose a different time for each reminder", Toast.LENGTH_LONG).show();
                        return;
                    }
                }
            }
            State.setTime(this, period, index, selectedHour, selectedMinute);
            AlarmScheduler.rescheduleAll(this);
            render();
        }, hour, minute, false).show();
    }
}
