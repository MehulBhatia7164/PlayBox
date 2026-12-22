package com.playbox.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.IBinder;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Looks up missing cover art online (Deezer first, iTunes as fallback) in a foreground service,
 * so it keeps going when the app is swiped away. Progress is saved to art-results.json after every few
 * songs, so an interrupted run resumes where it stopped. A cover is only accepted when the title (and
 * artist, if known) of the online result really match the song; no match means no cover, never a wrong one.
 */
public class ArtService extends Service {
    private static final String CHANNEL = "playbox_art";
    private static final int NOTIF_ID = 8;
    static volatile boolean running = false;
    static volatile boolean cancel = false;

    static void start(Context c) {
        Intent i = new Intent(c, ArtService.class);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
        else c.startService(i);
    }

    static void cancelJob() {
        cancel = true;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Cover art", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "STOP".equals(intent.getAction())) {
            cancel = true;
            if (!running) stopSelf();
            return START_NOT_STICKY;
        }
        // Always enter the foreground first (required within 5 s of startForegroundService).
        foreground(0, 0, "Starting…");
        if (running) return START_NOT_STICKY;
        running = true;
        cancel = false;
        new Thread(this::work).start();
        return START_NOT_STICKY;
    }

    private void foreground(int done, int total, String text) {
        try {
            Notification n = notification(done, total, text);
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            else startForeground(NOTIF_ID, n);
        } catch (Throwable ignored) {
        }
    }

    private Notification notification(int done, int total, String text) {
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        Intent stop = new Intent(this, ArtService.class).setAction("STOP");
        b.setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("Finding cover art")
            .setContentText(total > 0 ? done + " of " + total + (text.isEmpty() ? "" : " · " + text) : text)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .setProgress(total, done, total == 0)
            .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
            .addAction(new Notification.Action.Builder(Icon.createWithResource(this, android.R.drawable.ic_menu_close_clear_cancel), "Stop",
                PendingIntent.getService(this, 9, stop, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)).build());
        return b.build();
    }

    /* ---------------- job ---------------- */
    private void work() {
        JSONObject out = new JSONObject();
        JSONObject results = new JSONObject();
        int total = 0;
        boolean offline = false;
        try {
            File dir = getFilesDir();
            File job = new File(dir, "art-job.json");
            File resFile = new File(dir, "art-results.json");
            JSONArray targets = new JSONObject(new String(Covers.readAll(new FileInputStream(job)), StandardCharsets.UTF_8)).getJSONArray("targets");
            total = targets.length();
            if (resFile.exists()) { // resume an interrupted run
                try { results = new JSONObject(new String(Covers.readAll(new FileInputStream(resFile)), StandardCharsets.UTF_8)).getJSONObject("results"); }
                catch (Throwable ignored) { results = new JSONObject(); }
            }
            File covers = new File(dir, "covers");
            covers.mkdirs();
            int fails = 0;
            for (int i = 0; i < total && !cancel; i++) {
                JSONObject t = targets.getJSONObject(i);
                String k = t.getString("k"), title = t.optString("t"), artist = t.optString("a");
                if (results.has(k)) continue;
                JSONObject entry = new JSONObject();
                try {
                    String[] hit = lookup(title, artist, t.optDouble("d", 0), t.optJSONArray("q"));
                    fails = 0;
                    entry.put("cover", "");
                    if (hit != null) {
                        byte[] img = Covers.fetch(hit[0], 10000);
                        if (img.length >= 500) {
                            entry.put("cover", Covers.save(covers, Covers.shrink(img)));
                            entry.put("album", hit[1]);
                        }
                    }
                    String yt = t.optString("y");
                    String[] sizes = { "maxresdefault", "hqdefault" };
                    for (int n = 0; !yt.isEmpty() && n < sizes.length && entry.optString("cover").isEmpty(); n++) {
                        try {
                            byte[] img = Covers.fetch("https://i.ytimg.com/vi/" + yt + "/" + sizes[n] + ".jpg", 10000);
                            entry.put("cover", Covers.save(covers, Covers.shrink(img)));
                        } catch (java.io.IOException noThumb) {
                        }
                    }
                } catch (java.io.IOException io) {
                    if (++fails >= 3) { offline = true; break; }
                    i--; // retry this one after a short pause
                    try { Thread.sleep(800); } catch (InterruptedException ignored) {}
                    continue;
                } catch (Throwable other) {
                    entry.put("cover", "");
                }
                results.put(k, entry);
                int done = results.length();
                if (done % 5 == 0) {
                    save(resFile, results, total, false, false, false);
                    notifyProgress(done, total, title);
                }
            }
        } catch (Throwable ignored) {
        } finally {
            try {
                save(new File(getFilesDir(), "art-results.json"), results, total, !cancel && !offline, cancel, offline);
            } catch (Throwable ignored) {
            }
            PlayboxPlugin.emitArt(results.length(), total, "", true);
            running = false;
            try { stopForeground(true); } catch (Throwable ignored) {}
            stopSelf();
        }
    }

    private void notifyProgress(int done, int total, String label) {
        PlayboxPlugin.emitArt(done, total, label, false);
        try {
            getSystemService(NotificationManager.class).notify(NOTIF_ID, notification(done, total, label));
        } catch (Throwable ignored) {
        }
    }

    private static void save(File f, JSONObject results, int total, boolean finished, boolean cancelled, boolean offline) throws Exception {
        JSONObject o = new JSONObject();
        o.put("total", total).put("done", results.length()).put("finished", finished).put("cancelled", cancelled).put("offline", offline).put("results", results);
        File tmp = new File(f.getParentFile(), f.getName() + ".tmp");
        FileOutputStream os = new FileOutputStream(tmp);
        os.write(o.toString().getBytes(StandardCharsets.UTF_8));
        os.close();
        if (f.exists()) f.delete();
        tmp.renameTo(f);
    }

    /* ---------------- online lookup + matching ---------------- */
    private static String enc(String s) throws Exception {
        return URLEncoder.encode(s, "UTF-8");
    }

    /** Returns {artUrl, album} of the best matching result, or null. Mirrors www/artmatch.js. */
    static String[] lookup(String title, String artist, double dur, JSONArray queries) throws Exception {
        for (int n = 0; queries != null && n < queries.length(); n++) {
            String q = enc(queries.getString(n));
            String[] best = null;
            int top = 0;
            JSONObject d = new JSONObject(new String(Covers.fetch("https://api.deezer.com/search?q=" + q + "&limit=8", 8000), StandardCharsets.UTF_8));
            JSONArray a = d.optJSONArray("data");
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject r = a.getJSONObject(i);
                JSONObject alb = r.optJSONObject("album"), art = r.optJSONObject("artist");
                String url = alb == null ? "" : alb.optString("cover_big", alb.optString("cover_medium", ""));
                int s = score(title, artist, dur, r.optString("title"), art == null ? "" : art.optString("name"), r.optDouble("duration", 0));
                if (!url.isEmpty() && s > top) { top = s; best = new String[] { url, alb.optString("title", "") }; }
            }
            if (best != null) return best;
            JSONObject it = new JSONObject(new String(Covers.fetch("https://itunes.apple.com/search?term=" + q + "&media=music&entity=song&limit=8", 8000), StandardCharsets.UTF_8));
            JSONArray b = it.optJSONArray("results");
            for (int i = 0; b != null && i < b.length(); i++) {
                JSONObject r = b.getJSONObject(i);
                String url = r.optString("artworkUrl100", "").replace("100x100bb", "600x600bb");
                int s = score(title, artist, dur, r.optString("trackName"), r.optString("artistName"), r.optDouble("trackTimeMillis", 0) / 1000);
                if (!url.isEmpty() && s > top) { top = s; best = new String[] { url, r.optString("collectionName", "") }; }
            }
            if (best != null) return best;
        }
        return null;
    }

    private static final String BRACKETS = "\\([^)]*\\)|\\[[^\\]]*\\]|\\{[^}]*\\}|【[^】]*】";
    private static final String JUNK = "(?i)\\b(official|full|hd|hq|4k|1080p|720p|320 ?kbps|lyrics?|lyrical|video|audio|song|music|visuali[sz]er|remastered|downloaded from)\\b";
    private static final List<String> WEAK = Arrays.asList("the", "a", "and", "dj", "music", "records", "official", "vevo", "topic", "series", "feat", "ft");

    private static List<String> tok(String s) {
        List<String> out = new ArrayList<>();
        s = Normalizer.normalize(s, Normalizer.Form.NFKD).toLowerCase().replaceAll("[\\u0300-\\u036f]", "");
        for (String t : s.split("[^\\p{L}\\p{M}\\p{N}]+")) if (!t.isEmpty()) out.add(t);
        return out;
    }

    /** 0 means "not the same song": better no cover than a wrong one. */
    static int score(String title, String artist, double dur, String rTitle, String rArtist, double rDur) {
        String who = artist.replaceAll("(?i)\\s*-\\s*topic$|vevo$|\\bofficial\\b|<unknown>", "").trim();
        List<String> src = tok(title + " " + who), rt = tok(rTitle.replaceAll(BRACKETS, " "));
        if (rt.isEmpty() || !src.containsAll(rt)) return 0;
        boolean exact = false;
        for (String p : title.split("\\s+[-–—:]\\s+|\\s*[|｜]\\s*")) {
            String c = p.replaceAll(BRACKETS, " ").replaceAll(JUNK, " ").replaceAll("(?i)\\b(feat|ft)\\b\\.?.*$", " ");
            if (tok(c).equals(rt)) exact = true;
        }
        boolean art = false;
        for (String t : tok(rArtist)) if (!WEAK.contains(t) && !rt.contains(t) && src.contains(t)) art = true;
        boolean close = dur > 0 && rDur > 0 && Math.abs(dur - rDur) <= 4;
        if (!(art && (exact || close || rt.size() > 1)) && !(exact && close)) return 0;
        return rt.size() + (exact ? 2 : 0) + (art ? 3 : 0) + (close ? 2 : 0);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
