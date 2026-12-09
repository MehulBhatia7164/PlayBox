package com.playbox.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.IBinder;

/** Foreground service: keeps the process alive during playback and shows the media notification. */
public class PlaybackService extends Service {
    private static final String CHANNEL = "playbox_playback";
    private static final int NOTIF_ID = 7;
    private static PlaybackService instance;
    private static String pTitle = "", pArtist = "";
    private static boolean pPlaying = false;
    private static volatile boolean stopRequested = false;
    private static Bitmap pCover = null;

    static void update(Context c, String title, String artist, boolean playing, String coverPath) {
        Bitmap bm = null;
        if (coverPath != null && !coverPath.isEmpty()) {
            try {
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inSampleSize = 2;
                bm = BitmapFactory.decodeFile(coverPath, o);
            } catch (Throwable ignored) {
            }
        }
        stopRequested = false;
        pTitle = title;
        pArtist = artist;
        pPlaying = playing;
        pCover = bm;
        if (instance != null) {
            instance.show();
            return;
        }
        try {
            Intent i = new Intent(c, PlaybackService.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
        } catch (Throwable ignored) {
        }
    }

    static void stop() {
        stopRequested = true;
        PlaybackService s = instance;
        if (s != null) {
            try { s.stopForeground(true); } catch (Throwable ignored) {}
            s.stopSelf();
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Playback", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? null : intent.getAction();
        if (a != null) {
            if (a.equals("PREV")) PlayboxPlugin.emitMedia("prev");
            else if (a.equals("TOGGLE")) PlayboxPlugin.emitMedia("toggle");
            else if (a.equals("NEXT")) PlayboxPlugin.emitMedia("next");
            return START_NOT_STICKY;
        }
        show(); // must enter the foreground first, or Android kills the app
        if (stopRequested) {
            try { stopForeground(true); } catch (Throwable ignored) {}
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    private PendingIntent action(String name, int code) {
        Intent i = new Intent(this, PlaybackService.class).setAction(name);
        return PendingIntent.getService(this, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private void show() {
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        b.setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(pTitle)
            .setContentText(pArtist)
            .setShowWhen(false)
            .setOngoing(pPlaying)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        if (pCover != null) b.setLargeIcon(pCover);
        b.addAction(new Notification.Action.Builder(Icon.createWithResource(this, android.R.drawable.ic_media_previous), "Previous", action("PREV", 1)).build());
        b.addAction(new Notification.Action.Builder(Icon.createWithResource(this, pPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play), pPlaying ? "Pause" : "Play", action("TOGGLE", 2)).build());
        b.addAction(new Notification.Action.Builder(Icon.createWithResource(this, android.R.drawable.ic_media_next), "Next", action("NEXT", 3)).build());
        b.setStyle(new Notification.MediaStyle().setShowActionsInCompactView(0, 1, 2));
        Notification n = b.build();
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(NOTIF_ID, n);
        } catch (Throwable ignored) {
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopForeground(true);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        instance = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
