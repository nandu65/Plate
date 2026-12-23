package com.bokkalodiet.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.widget.RemoteViews;

public class BokkaloWidget extends AppWidgetProvider {
    public static final String ACTION_ADD_WATER = "com.bokkalodiet.ACTION_ADD_WATER";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        if (ACTION_ADD_WATER.equals(intent.getAction())) {
            SharedPreferences sp = ctx.getSharedPreferences("bokkalo_widget", Context.MODE_PRIVATE);
            int curW = sp.getInt("waterMl", 0) + 250;
            int pendingW = sp.getInt("pendingWaterMl", 0) + 250;
            sp.edit().putInt("waterMl", curW).putInt("pendingWaterMl", pendingW).apply();
            updateAll(ctx);
        }
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) updateOne(ctx, mgr, id);
    }

    public static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, BokkaloWidget.class));
        for (int id : ids) updateOne(ctx, mgr, id);
    }

    private static void updateOne(Context ctx, AppWidgetManager mgr, int id) {
        SharedPreferences sp = ctx.getSharedPreferences("bokkalo_widget", Context.MODE_PRIVATE);
        int rem = sp.getInt("remKcal", 2000);
        int water = sp.getInt("waterMl", 0);

        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_bokkalo);
        rv.setTextViewText(R.id.widgetKcal, rem >= 0 ? (rem + " kcal left") : (Math.abs(rem) + " kcal over"));
        rv.setTextViewText(R.id.widgetWater, "Water: " + water + " ml");

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        Intent open = new Intent(ctx, MainActivity.class);
        rv.setOnClickPendingIntent(R.id.widgetRoot, PendingIntent.getActivity(ctx, 1, open, flags));

        Intent addW = new Intent(ctx, BokkaloWidget.class);
        addW.setAction(ACTION_ADD_WATER);
        rv.setOnClickPendingIntent(R.id.widgetAddWater, PendingIntent.getBroadcast(ctx, 2, addW, flags));

        mgr.updateAppWidget(id, rv);
    }
}
