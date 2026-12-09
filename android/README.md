# Playbox for Android

The Windows Playbox player, rebuilt for phones: a Spotify-style mobile layout that plays the music stored on your phone, keeps playlists with custom names and icons, and looks up missing cover art, artist and album online (iTunes + Deezer, no account or key needed).

It is a Capacitor app: the interface lives in `www/` and a small native plugin (`android-overlay/`) does the things a web page cannot: scanning your music, reading embedded cover art, saving files, background playback with a notification, and online lookups without browser limits.

Needs Android 10 or newer.

## Easiest way to get the APK (no Android Studio)

1. Push the repository to GitHub.
2. Open the **Actions** tab, choose **Build Android APK**, press **Run workflow**.
3. When it finishes (about 5 minutes), open the run and download the **Playbox-debug-apk** artifact.
4. Unzip it, copy `app-debug.apk` to your phone and open it. Allow "Install unknown apps" for your file manager when asked.

Tagged releases (`v1.0.0`) build the APK and the Windows installer automatically and attach them to a GitHub Release.

## Build it yourself

You need Node.js 20+, JDK 17 or newer, and the Android SDK (installing Android Studio gives you both the SDK and a JDK).

```
npm install
npm run setup        # adds the android project, applies the Playbox native code, syncs
npm run apk          # builds android/app/build/outputs/apk/debug/app-debug.apk
```

After changing anything in `www/`, run `npm run sync` and `npm run apk` again.

To try the interface on a computer first: `npm run preview`, then open http://localhost:8080 in a browser (a small demo library is used there).

## First use

1. Open Playbox and tap **Choose music folder**. Android's folder screen opens: pick the folder that holds your music and press **Use this folder**. Allow access to music and audio when asked.
2. Playbox scans only that folder (including its subfolders), reads the tags and embedded covers, then looks up missing cover art online, with a progress bar. Other sounds on the phone, like WhatsApp voice notes and ringtones, are ignored.
   To change it later, open **Settings → Music folder**: change the folder, add another one, remove one, or scan again.
3. Tap **Create** to make a playlist, then **Add songs**:
   - **From my music**: tick songs from your library.
   - **Search by name**: type a song, pick a result, and it links to the matching file on your phone.
   - **Paste a list**: one song per line.
4. Playlists can be exported to `.playbox.json` (saved in Downloads) and imported on Windows or on another phone.

## Notes

- Audio always plays from files on the phone (mp3, m4a, flac, wav, ogg, opus, aac).
- Playback continues with the screen off, with lock-screen and notification controls.
- Online lookups only fetch names, artists, albums and cover art. Bulk runs use Deezer first because iTunes limits requests.
- Cover art lookups run in a background service with a progress notification (tap **Stop** to cancel). They continue if you swipe the app away and resume after an interruption. A cover is only used when the online title and artist really match the song, so a song never gets another song's art.
- Songs share a cover only when they have the same real album tag; files with no album (or a folder name like "Music") each get their own cover.
- The debug APK is signed with Android's debug key, which is fine for installing on your own phone. For the Play Store you would need a release build with your own key.
- To rename the app, change `appName` in `capacitor.config.json` and the label in `setup-android.js` if you add one.
