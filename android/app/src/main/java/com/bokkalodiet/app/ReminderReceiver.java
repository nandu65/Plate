package com.bokkalodiet.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.os.Build;

import java.io.File;

public class ReminderReceiver extends BroadcastReceiver {
    public static final String CH_ID = "bokkalo_reminders";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        int id = intent.getIntExtra("id", 1);
        String msg = intent.getStringExtra("msg");
        if (msg == null || msg.isEmpty()) msg = "Time to log your meal / water!";
        String audioPath = intent.getStringExtra("audioPath");

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = new NotificationChannel(CH_ID, "Water & Meal Reminders", NotificationManager.IMPORTANCE_HIGH);
                nm.createNotificationChannel(ch);
            }
            Intent open = new Intent(ctx, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent pi = PendingIntent.getActivity(ctx, id, open, flags);

            Bitmap mascot = BitmapFactory.decodeResource(ctx.getResources(), R.mipmap.ic_launcher);
            Notification.Builder b = (Build.VERSION.SDK_INT >= 26)
                ? new Notification.Builder(ctx, CH_ID)
                : new Notification.Builder(ctx);
            b.setSmallIcon(R.drawable.ic_stat_bokkalo)
             .setLargeIcon(mascot)
             .setColor(0xFFF0B429)
             .setContentTitle("Bokkalo Diet")
             .setContentText(msg)
             .setSubText("Daily Reminder")
             .setStyle(new Notification.BigTextStyle().bigText(msg).setBigContentTitle("Bokkalo Diet"))
             .addAction(new Notification.Action.Builder(null, "Open App", pi).build())
             .setContentIntent(pi)
             .setAutoCancel(true);
            if (audioPath == null || audioPath.isEmpty()) {
                b.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION));
            }
            nm.notify(id, b.build());
        }

        if (audioPath != null && !audioPath.isEmpty() && new File(audioPath).exists()) {
            try {
                MediaPlayer mp = new MediaPlayer();
                mp.setDataSource(audioPath);
                mp.setOnCompletionListener(MediaPlayer::release);
                mp.setOnErrorListener((m, w, e) -> { m.release(); return true; });
                mp.prepare();
                mp.start();
            } catch (Exception ignored) {}
        }

        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent next = PendingIntent.getBroadcast(ctx, id, intent, flags);
            long tomorrow = System.currentTimeMillis() + 24L * 60L * 60L * 1000L;
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, tomorrow, next);
            else am.set(AlarmManager.RTC_WAKEUP, tomorrow, next);
        }
    }
}
