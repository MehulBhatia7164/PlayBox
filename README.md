# Playbox

**A Spotify-style music player for Windows and Android that plays your own audio files.**

Playbox scans your music folder, reads tags and embedded covers, finds missing cover art, artist and album names online (iTunes + Deezer, no account or API key), and lets you build playlists with custom names and icons. Everything plays from local files, so it works offline.

![version](https://img.shields.io/badge/version-1.0.0-1db954) ![license](https://img.shields.io/badge/license-Apache%202.0-blue) ![platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20Android-lightgrey)

## Features

- Spotify-style layout: desktop window on Windows, portrait mobile layout on Android
- Plays local files: mp3, m4a, flac, wav, ogg, opus, aac
- Playlists with custom names and icons; add songs from your library, by searching a name, or by pasting a list
- Automatic cover art, artist and album lookup (iTunes + Deezer), only used when title and artist really match
- Export and import playlists (`.playbox.json`) between Windows and Android
- **Windows:** keyboard shortcuts, playlist storage in a synced folder (OneDrive, Google Drive, Dropbox) so several PCs share playlists
- **Android:** background playback with notification and lock-screen controls, cover lookups in a background service (Android 10+)

## Download

Get the latest build from the [Releases](../../releases) page:

| Platform | File |
|----------|------|
| Windows installer | `Playbox-Setup-1.0.0.exe` |
| Windows portable | `Playbox-1.0.0-portable.exe` |
| Android | `Playbox-1.0.0-android-debug.apk` |

On Android, allow "Install unknown apps" for your file manager the first time.

## Build from source

| Project | Folder | Stack | Guide |
|---------|--------|-------|-------|
| Windows | [`windows/`](windows) | Electron, music-metadata | [windows/README.md](windows/README.md) |
| Android | [`android/`](android) | Capacitor, Java plugin | [android/README.md](android/README.md) |

Quick start:

```bash
# Windows app
cd windows
npm install
npm start          # run
npm run build      # build installer + portable exe into dist/

# Android app
cd android
npm install
npm run setup      # generate Android project + apply native code
npm run apk        # build debug APK
```

Requirements: Node.js 20+ for both; JDK 17+ and the Android SDK for the APK. Or let GitHub Actions build it for you (see the **Actions** tab).

## Repository layout

```
playbox/
├── windows/    Electron desktop app
├── android/    Capacitor mobile app (www/ UI + android-overlay/ native code)
└── .github/    CI: Android build, tagged releases
```

## License

Licensed under the [Apache License 2.0](LICENSE).
