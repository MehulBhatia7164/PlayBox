package com.playbox.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Native side of Playbox. Replaces the Electron main process:
 *  - scan():        reads the phone's music through MediaStore (tags, duration, embedded cover art)
 *  - loadLib/saveLib, covers: app-private storage
 *  - http/downloadArt: online lookups without CORS problems
 *  - exportFile:    saves a playlist file to Downloads
 *  - nowPlaying:    media notification + foreground service so playback continues in the background
 */
@CapacitorPlugin(
    name = "Playbox",
    permissions = {
        @Permission(alias = "audio33", strings = { "android.permission.READ_MEDIA_AUDIO" }),
        @Permission(alias = "audioLegacy", strings = { "android.permission.READ_EXTERNAL_STORAGE" }),
        @Permission(alias = "notif", strings = { "android.permission.POST_NOTIFICATIONS" })
    }
)
public class PlayboxPlugin extends Plugin {
    private static PlayboxPlugin instance;
    private volatile boolean cancelled = false;

    @Override
    public void load() {
        instance = this;
    }

    static void emitArt(int done, int total, String label, boolean finished) {
        if (instance == null) return;
        try {
            JSObject o = new JSObject();
            o.put("done", done);
            o.put("total", total);
            o.put("label", label);
            o.put("finished", finished);
            instance.notifyListeners("art", o);
        } catch (Throwable ignored) {
        }
    }

    static void emitMedia(String action) {
        if (instance == null) return;
        JSObject o = new JSObject();
        o.put("action", action);
        instance.notifyListeners("media", o);
    }

    /* ---------------- storage ---------------- */
    private File dataDir() {
        File d = getContext().getFilesDir();
        d.mkdirs();
        return d;
    }

    private File coversDir() {
        File d = new File(dataDir(), "covers");
        d.mkdirs();
        return d;
    }

    @PluginMethod
    public void paths(PluginCall call) {
        JSObject r = new JSObject();
        r.put("dataDir", dataDir().getAbsolutePath());
        r.put("covers", coversDir().getAbsolutePath());
        call.resolve(r);
    }

    /* Opens Android's own folder chooser. Returns the folder in the same form scan() uses for song
       paths ("emulated/0/Music/My Folder" or "XXXX-XXXX/Music" for an SD card), so the app can match songs. */
    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.putExtra("android.content.extra.SHOW_ADVANCED", true);
        startActivityForResult(call, i, "pickFolderResult");
    }

    @ActivityCallback
    private void pickFolderResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            r.put("cancelled", true);
            call.resolve(r);
            return;
        }
        Uri uri = data.getData();
        if (!"com.android.externalstorage.documents".equals(uri.getAuthority())) {
            r.put("unsupported", true);
            call.resolve(r);
            return;
        }
        String docId = DocumentsContract.getTreeDocumentId(uri);
        int c = docId.indexOf(':');
        String vol = c >= 0 ? docId.substring(0, c) : docId;
        String sub = c >= 0 ? docId.substring(c + 1) : "";
        String rel = "primary".equals(vol) ? "emulated/0" : vol;
        if (!sub.isEmpty()) rel += "/" + sub;
        String name = sub.isEmpty() ? "Phone storage" : sub.substring(sub.lastIndexOf('/') + 1);
        r.put("rel", rel);
        r.put("name", name);
        call.resolve(r);
    }

    @PluginMethod
    public void loadLib(PluginCall call) {
        JSObject r = new JSObject();
        File f = new File(dataDir(), "library.json");
        try {
            if (f.exists()) r.put("json", new String(readAll(new FileInputStream(f)), StandardCharsets.UTF_8));
        } catch (Exception ignored) {
        }
        call.resolve(r);
    }

    @PluginMethod
    public void saveLib(PluginCall call) {
        String json = call.getString("json");
        if (json == null) {
            call.reject("no data");
            return;
        }
        try {
            File f = new File(dataDir(), "library.json");
            File tmp = new File(dataDir(), "library.json.tmp");
            FileOutputStream os = new FileOutputStream(tmp);
            os.write(json.getBytes(StandardCharsets.UTF_8));
            os.getFD().sync();
            os.close();
            if (f.exists()) f.delete();
            if (!tmp.renameTo(f)) throw new Exception("rename failed");
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /* ---------------- covers ---------------- */
    private static String md5(byte[] b) throws Exception {
        MessageDigest md = MessageDigest.getInstance("MD5");
        byte[] d = md.digest(b);
        StringBuilder sb = new StringBuilder();
        for (byte x : d) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    /** Shrinks big artwork to about 700px so the library stays light. */
    private static byte[] shrink(byte[] data) {
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(data, 0, data.length, o);
            int big = Math.max(o.outWidth, o.outHeight);
            if (big <= 0) return data;
            int sample = 1;
            while (big / (sample * 2) >= 700) sample *= 2;
            BitmapFactory.Options o2 = new BitmapFactory.Options();
            o2.inSampleSize = sample;
            Bitmap bm = BitmapFactory.decodeByteArray(data, 0, data.length, o2);
            if (bm == null) return data;
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            bm.compress(Bitmap.CompressFormat.JPEG, 88, bo);
            bm.recycle();
            return bo.toByteArray();
        } catch (Throwable t) {
            return data;
        }
    }

    private String saveCoverBytes(byte[] data, String ext) throws Exception {
        String name = md5(data) + (ext == null || ext.isEmpty() ? ".jpg" : "." + ext);
        File f = new File(coversDir(), name);
        if (!f.exists()) {
            FileOutputStream os = new FileOutputStream(f);
            os.write(data);
            os.close();
        }
        return name;
    }

    @PluginMethod
    public void saveCover(PluginCall call) {
        try {
            byte[] raw = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            String name = saveCoverBytes(shrink(raw), "jpg");
            JSObject r = new JSObject();
            r.put("name", name);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void readCover(PluginCall call) {
        try {
            String name = new File(call.getString("name", "")).getName();
            File f = new File(coversDir(), name);
            JSObject r = new JSObject();
            r.put("data", Base64.encodeToString(readAll(new FileInputStream(f)), Base64.NO_WRAP));
            call.resolve(r);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void writeCover(PluginCall call) {
        try {
            String name = new File(call.getString("name", "")).getName();
            if (name.isEmpty()) throw new Exception("bad name");
            File f = new File(coversDir(), name);
            if (!f.exists()) {
                FileOutputStream os = new FileOutputStream(f);
                os.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
                os.close();
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /* ---------------- network ---------------- */
    private static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
        in.close();
        return bo.toByteArray();
    }

    private static byte[] fetch(String url, int timeoutMs) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(timeoutMs);
        c.setReadTimeout(timeoutMs);
        c.setRequestProperty("User-Agent", "Playbox/1.0");
        try {
            int code = c.getResponseCode();
            if (code >= 400) throw new Exception("HTTP " + code);
            return readAll(c.getInputStream());
        } finally {
            c.disconnect();
        }
    }

    @PluginMethod
    public void http(final PluginCall call) {
        final String url = call.getString("url");
        new Thread(() -> {
            try {
                JSObject r = new JSObject();
                r.put("text", new String(fetch(url, 8000), StandardCharsets.UTF_8));
                call.resolve(r);
            } catch (Throwable e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    @PluginMethod
    public void downloadArt(final PluginCall call) {
        final String url = call.getString("url");
        new Thread(() -> {
            try {
                byte[] b = fetch(url, 10000);
                JSObject r = new JSObject();
                if (b.length < 500) r.put("name", JSObject.NULL);
                else r.put("name", saveCoverBytes(shrink(b), "jpg"));
                call.resolve(r);
            } catch (Throwable e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    /* ---------------- save a playlist to Downloads ---------------- */
    @PluginMethod
    public void exportFile(PluginCall call) {
        try {
            String name = new File(call.getString("name", "playlist.json")).getName();
            byte[] bytes = call.getString("text", "").getBytes(StandardCharsets.UTF_8);
            ContentResolver cr = getContext().getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            Uri u = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (u == null) throw new Exception("could not create file");
            OutputStream os = cr.openOutputStream(u);
            if (os == null) throw new Exception("could not open file");
            os.write(bytes);
            os.close();
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /* ---------------- scanning the phone's music ---------------- */
    private String audioAlias() {
        return Build.VERSION.SDK_INT >= 33 ? "audio33" : "audioLegacy";
    }

    @PluginMethod
    public void scan(PluginCall call) {
        if (getPermissionState(audioAlias()) != PermissionState.GRANTED) {
            String[] aliases = Build.VERSION.SDK_INT >= 33 ? new String[] { "audio33", "notif" } : new String[] { "audioLegacy" };
            requestPermissionForAliases(aliases, call, "afterPermission");
            return;
        }
        runScan(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState(audioAlias()) == PermissionState.GRANTED) runScan(call);
        else call.reject("permission denied");
    }

    @PluginMethod
    public void cancelScan(PluginCall call) {
        cancelled = true;
        call.resolve();
    }

    private static final java.util.Set<String> GENERIC = new java.util.HashSet<>(java.util.Arrays.asList(
        "music", "download", "downloads", "songs", "audio", "sounds", "unknown", "<unknown>", "0", "media", "my music", "new folder"));

    /** Key under which songs share one cover, or null when they must each get their own. */
    private static String albumKey(String album, String artist, long albumId) {
        String a = album == null ? "" : album.trim().toLowerCase();
        if (a.isEmpty() || GENERIC.contains(a)) return null; // no real album tag: never share art
        return albumId + "|" + a + "|" + (artist == null ? "" : artist.trim().toLowerCase());
    }

    private String extractCover(String path, long id, boolean allowThumb) {
        byte[] data = null;
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        try {
            r.setDataSource(path);
            data = r.getEmbeddedPicture();
        } catch (Exception ignored) {
        } finally {
            try {
                r.release();
            } catch (Exception ignored) {
            }
        }
        if (data == null && allowThumb && Build.VERSION.SDK_INT >= 29) {
            try {
                Uri u = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id);
                Bitmap b = getContext().getContentResolver().loadThumbnail(u, new Size(512, 512), null);
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                b.compress(Bitmap.CompressFormat.JPEG, 88, bo);
                data = bo.toByteArray();
            } catch (Exception ignored) {
            }
        }
        if (data == null) return null;
        try {
            return saveCoverBytes(shrink(data), "jpg");
        } catch (Exception e) {
            return null;
        }
    }

    private static String clean(String s) {
        if (s == null) return "";
        s = s.trim();
        return s.equals("<unknown>") ? "" : s;
    }

    private void runScan(final PluginCall call) {
        cancelled = false;
        final JSObject known = call.getObject("known", new JSObject());
        // Only look inside the folders the person chose (paths look like "emulated/0/Music/Songs").
        final List<String> folders = new ArrayList<>();
        JSArray fa = call.getArray("folders");
        if (fa != null) for (int k = 0; k < fa.length(); k++) {
            String f = fa.optString(k, "");
            if (f != null && !f.isEmpty()) folders.add(f);
        }
        final String selection;
        final String[] selArgs;
        if (folders.isEmpty()) {
            selection = MediaStore.Audio.Media.IS_MUSIC + " != 0 AND " + MediaStore.Audio.Media.DURATION + " >= 30000";
            selArgs = null;
        } else {
            StringBuilder sb = new StringBuilder("(");
            selArgs = new String[folders.size()];
            for (int k = 0; k < folders.size(); k++) {
                if (k > 0) sb.append(" OR ");
                sb.append(MediaStore.Audio.Media.DATA).append(" LIKE ? ESCAPE '\\'");
                String esc = folders.get(k).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
                selArgs[k] = "/storage/" + esc + "/%";
            }
            sb.append(") AND ").append(MediaStore.Audio.Media.DURATION).append(" >= 10000");
            selection = sb.toString();
        }
        new Thread(() -> {
            Cursor c = null;
            try {
                String[] proj = {
                    MediaStore.Audio.Media._ID, MediaStore.Audio.Media.DATA, MediaStore.Audio.Media.TITLE,
                    MediaStore.Audio.Media.ARTIST, MediaStore.Audio.Media.ALBUM, MediaStore.Audio.Media.ALBUM_ID,
                    MediaStore.Audio.Media.DURATION, MediaStore.Audio.Media.DATE_MODIFIED
                };
                c = getContext().getContentResolver().query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, proj, selection, selArgs, MediaStore.Audio.Media.DATA + " ASC");
                JSObject updated = new JSObject();
                JSArray present = new JSArray();
                Map<String, String> albumCover = new HashMap<>();
                int total = c == null ? 0 : c.getCount();
                int done = 0;
                while (c != null && c.moveToNext()) {
                    if (cancelled) break;
                    String data = c.getString(1);
                    done++;
                    if (data == null) continue;
                    String rel = data.startsWith("/storage/") ? data.substring(9) : data;
                    present.put(rel);
                    double mtime = c.getLong(7) * 1000.0;
                    boolean same = known.has(rel) && Math.abs(known.optDouble(rel, -1) - mtime) < 1;
                    String title = clean(c.getString(2));
                    if (!same) {
                        long id = c.getLong(0);
                        if (title.isEmpty()) {
                            title = new File(data).getName();
                            int dot = title.lastIndexOf('.');
                            if (dot > 0) title = title.substring(0, dot);
                        }
                        String album = clean(c.getString(4)), artist = clean(c.getString(3));
                        // Only the picture inside this file: Android thumbnails and album names can be shared by a whole folder.
                        String cover = extractCover(data, id, false);
                        JSObject e = new JSObject();
                        e.put("title", title);
                        e.put("artist", artist);
                        e.put("album", album);
                        e.put("duration", c.getLong(6) / 1000.0);
                        e.put("cover", cover == null ? JSObject.NULL : cover);
                        e.put("mtime", mtime);
                        updated.put(rel, e);
                    }
                    if (done % 20 == 0 || done == total) {
                        JSObject p = new JSObject();
                        p.put("done", done);
                        p.put("total", total);
                        p.put("label", title);
                        notifyListeners("progress", p);
                    }
                }
                JSObject r = new JSObject();
                r.put("updated", updated);
                r.put("present", present);
                r.put("cancelled", cancelled);
                call.resolve(r);
            } catch (Throwable e) {
                call.reject(String.valueOf(e.getMessage()));
            } finally {
                if (c != null) c.close();
            }
        }).start();
    }

    /* ---------------- background cover-art lookup ---------------- */
    @PluginMethod
    public void startArt(PluginCall call) {
        JSObject r = new JSObject();
        try {
            JSArray targets = call.getArray("targets");
            if (targets == null || targets.length() == 0) throw new Exception("nothing to do");
            if (ArtService.running) { r.put("started", true); call.resolve(r); return; }
            File res = new File(dataDir(), "art-results.json");
            if (res.exists()) res.delete();
            JSObject job = new JSObject();
            job.put("targets", targets);
            FileOutputStream os = new FileOutputStream(new File(dataDir(), "art-job.json"));
            os.write(job.toString().getBytes(StandardCharsets.UTF_8));
            os.close();
            ArtService.start(getContext());
            r.put("started", true);
        } catch (Throwable e) {
            r.put("started", false); // the app falls back to looking up art while it is open
        }
        call.resolve(r);
    }

    @PluginMethod
    public void artStatus(PluginCall call) {
        JSObject r = new JSObject();
        try {
            File f = new File(dataDir(), "art-results.json");
            if (f.exists()) r.put("json", new String(readAll(new FileInputStream(f)), StandardCharsets.UTF_8));
        } catch (Throwable ignored) {
        }
        r.put("running", ArtService.running);
        call.resolve(r);
    }

    @PluginMethod
    public void cancelArt(PluginCall call) {
        ArtService.cancelJob();
        call.resolve();
    }

    @PluginMethod
    public void artClear(PluginCall call) {
        if (!ArtService.running) {
            new File(dataDir(), "art-results.json").delete();
            new File(dataDir(), "art-job.json").delete();
        }
        call.resolve();
    }

    /* ---------------- background playback notification ---------------- */
    @PluginMethod
    public void nowPlaying(PluginCall call) {
        PlaybackService.update(getContext(), call.getString("title", ""), call.getString("artist", ""),
            Boolean.TRUE.equals(call.getBoolean("playing", false)), call.getString("cover", ""));
        call.resolve();
    }

    @PluginMethod
    public void stopNowPlaying(PluginCall call) {
        PlaybackService.stop();
        call.resolve();
    }

    /* ---------------- paste-a-link bulk downloader ---------------- */
    private static final java.util.Set<String> AUDIO_EXT = new java.util.HashSet<>(java.util.Arrays.asList(
        "mp3", "m4a", "flac", "wav", "ogg", "opus", "aac", "wma", "webm"));
    private volatile boolean linkCancelled = false;

    @PluginMethod
    public void cancelLinkDownload(PluginCall call) {
        linkCancelled = true;
        call.resolve();
    }

    private static class LinkTarget { String name; String url; LinkTarget(String n, String u) { name = n; url = u; } }

    private String httpGetText(String urlStr) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(urlStr).openConnection();
        c.setRequestProperty("User-Agent", "Mozilla/5.0 Playbox");
        c.setInstanceFollowRedirects(true);
        InputStream in = c.getInputStream();
        byte[] bytes = readAll(in);
        c.disconnect();
        return new String(bytes, StandardCharsets.UTF_8);
    }

    private String driveFileUrl(String id) {
        String base = "https://drive.google.com/uc?export=download&id=" + id;
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(base).openConnection();
            c.setInstanceFollowRedirects(true);
            c.setRequestProperty("User-Agent", "Mozilla/5.0 Playbox");
            if (c.getHeaderField("Content-Disposition") != null) { c.disconnect(); return base; }
            String html = new String(readAll(c.getInputStream()), StandardCharsets.UTF_8);
            c.disconnect();
            Matcher m = Pattern.compile("confirm=([0-9A-Za-z_]+)").matcher(html);
            if (m.find()) return base + "&confirm=" + m.group(1);
        } catch (Throwable ignored) { }
        return base;
    }

    private List<LinkTarget> listDriveFolder(String folderId) throws Exception {
        String html = httpGetText("https://drive.google.com/drive/folders/" + folderId);
        List<LinkTarget> out = new ArrayList<>();
        java.util.Set<String> seen = new java.util.HashSet<>();
        Matcher m = Pattern.compile("\\[\"([\\w-]{20,})\",\\[?\"([^\"]+)\"").matcher(html);
        while (m.find()) {
            String id = m.group(1), name = m.group(2);
            if (seen.add(id)) out.add(new LinkTarget(name, driveFileUrl(id)));
        }
        return out;
    }

    private List<LinkTarget> listMediafireFolder(String key) throws Exception {
        String json = httpGetText("https://www.mediafire.com/api/1.5/folder/get_content.php?folder_key=" + key + "&content_type=files&response_format=json");
        List<LinkTarget> out = new ArrayList<>();
        JSONObject root = new JSONObject(json);
        JSONObject resp = root.optJSONObject("response");
        JSONObject fc = resp == null ? null : resp.optJSONObject("folder_content");
        JSONArray files = fc == null ? null : fc.optJSONArray("files");
        if (files != null) for (int i = 0; i < files.length(); i++) {
            JSONObject f = files.getJSONObject(i);
            JSONObject links = f.optJSONObject("links");
            String link = links == null ? null : links.optString("normal_download", null);
            if (link != null) out.add(new LinkTarget(f.optString("filename"), link));
        }
        return out;
    }

    private String mediafireDirectLink(String pageUrl) throws Exception {
        String html = httpGetText(pageUrl);
        Matcher m = Pattern.compile("href=\"(https://download[0-9]*\\.mediafire\\.com/[^\"]+)\"").matcher(html);
        return m.find() ? m.group(1) : null;
    }

    @PluginMethod
    public void downloadLink(final PluginCall call) {
        linkCancelled = false;
        final String url = call.getString("url", "");
        final String mode = call.getString("mode", "audioOnly"); // audioOnly | keepAll
        new Thread(() -> {
            JSObject r = new JSObject();
            try {
                List<LinkTarget> targets = new ArrayList<>();
                if (url.contains("drive.google.com")) {
                    Matcher fm = Pattern.compile("/folders/([\\w-]+)").matcher(url);
                    if (fm.find()) targets.addAll(listDriveFolder(fm.group(1)));
                    else {
                        Matcher im = Pattern.compile("/file/d/([\\w-]+)").matcher(url);
                        if (!im.find()) im = Pattern.compile("[?&]id=([\\w-]+)").matcher(url);
                        if (im.find()) targets.add(new LinkTarget(null, driveFileUrl(im.group(1))));
                        else throw new Exception("Could not find a file or folder id in that Drive link.");
                    }
                } else if (url.contains("mediafire.com")) {
                    Matcher km = Pattern.compile("mediafire\\.com/folder/(\\w+)").matcher(url);
                    if (km.find()) targets.addAll(listMediafireFolder(km.group(1)));
                    else {
                        String direct = mediafireDirectLink(url);
                        if (direct == null) throw new Exception("Could not find a direct download link on that MediaFire page.");
                        targets.add(new LinkTarget(null, direct));
                    }
                } else {
                    targets.add(new LinkTarget(null, url));
                }
                if ("audioOnly".equals(mode)) {
                    List<LinkTarget> filtered = new ArrayList<>();
                    for (LinkTarget t : targets) if (t.name == null || AUDIO_EXT.contains(ext(t.name))) filtered.add(t);
                    targets = filtered;
                }
                int total = targets.size(), done = 0, kept = 0;
                for (LinkTarget t : targets) {
                    if (linkCancelled) break;
                    JSObject p = new JSObject();
                    p.put("done", done); p.put("total", total); p.put("label", t.name == null ? "downloading…" : t.name);
                    notifyListeners("linkProgress", p);
                    try {
                        if (saveAudioFromUrl(t.url, t.name, mode)) kept++;
                    } catch (Throwable ignored) { /* skip this one, keep going */ }
                    done++;
                }
                r.put("total", total); r.put("kept", kept); r.put("cancelled", linkCancelled);
                call.resolve(r);
            } catch (Throwable e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    private static String ext(String name) {
        int dot = name.lastIndexOf('.');
        return dot < 0 ? "" : name.substring(dot + 1).toLowerCase();
    }

    // Downloads one file and, for audio, saves it into Music/Playbox via MediaStore (scoped storage safe).
    // Non-audio files are only kept when mode is "keepAll" and are placed in Downloads instead.
    private boolean saveAudioFromUrl(String urlStr, String suggestedName, String mode) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(urlStr).openConnection();
        c.setRequestProperty("User-Agent", "Mozilla/5.0 Playbox");
        c.setInstanceFollowRedirects(true);
        if (c.getResponseCode() >= 400) { c.disconnect(); return false; }
        String name = suggestedName;
        if (name == null) {
            String cd = c.getHeaderField("Content-Disposition");
            if (cd != null) {
                Matcher m = Pattern.compile("filename\\*?=(?:UTF-8'')?\"?([^\";\\n]+)\"?").matcher(cd);
                if (m.find()) name = Uri.decode(m.group(1));
            }
            if (name == null) { String path = c.getURL().getPath(); name = path.substring(path.lastIndexOf('/') + 1); }
            if (name == null || name.isEmpty()) name = "file-" + System.currentTimeMillis();
        }
        boolean isAudio = AUDIO_EXT.contains(ext(name));
        if (!isAudio && !"keepAll".equals(mode)) { c.disconnect(); return false; }
        ContentResolver cr = getContext().getContentResolver();
        Uri collection = isAudio ? MediaStore.Audio.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, isAudio ? Environment.DIRECTORY_MUSIC + "/Playbox" : Environment.DIRECTORY_DOWNLOADS);
        Uri dest = cr.insert(collection, v);
        if (dest == null) { c.disconnect(); return false; }
        InputStream in = c.getInputStream();
        OutputStream out = cr.openOutputStream(dest);
        byte[] buf = new byte[8192]; int n;
        while ((n = in.read(buf)) > 0) { if (linkCancelled) break; out.write(buf, 0, n); }
        out.close(); in.close(); c.disconnect();
        if (linkCancelled) { cr.delete(dest, null, null); return false; }
        if (!isAudio) { cr.delete(dest, null, null); return false; } // "keepAll" downloaded it, now discard the non-song
        return true;
    }
}
