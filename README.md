# Playbox

**A Spotify-style music player for Windows and Android that plays your own audio files.**

Playbox scans your music folder, reads tags and embedded covers, finds missing cover art, artist and album names online (iTunes + Deezer, no account or API key), and lets you build playlists with custom names and icons. Everything plays from local files, so it works offline.

![version](https://img.shields.io/badge/version-1.1.0-1db954) ![license](https://img.shields.io/badge/license-Apache%202.0-blue) ![platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20Android-lightgrey)

## Features

- Spotify-style layout: desktop window on Windows, portrait mobile layout on Android
- Plays local files: mp3, m4a, flac, wav, ogg, opus, aac
- Playlists with custom names and icons; add songs from your library, by searching a name, or by pasting a list
- Automatic cover art, artist and album lookup (iTunes + Deezer), with cleanup of messy YouTube-style names; doubtful matches are skipped
- YouTube thumbnail as a fallback when a file name ends in the video ID, such as `Song [JGwWNGJdvx8].mp3`
- **Set cover image…** to pick a cover yourself
- **Add songs from a link:** Google Drive, MediaFire or direct download links (folders supported)
- Export and import playlists (`.playbox.json`) between Windows and Android
- **Windows:** keyboard shortcuts, playlist storage in a synced folder (OneDrive, Google Drive, Dropbox) so several PCs share playlists
- **Android:** swipe the album art to change track, background playback with notification and lock-screen controls, cover lookups in a background service (Android 10+)

## Screenshots

### Windows

| Home | Playlist | Settings |
|:---:|:---:|:---:|
| <img src="screenshots/pc-home.png" alt="Windows home screen" width="300"> | <img src="screenshots/pc-playlist.png" alt="Windows playlist screen" width="300"> | <img src="screenshots/pc-settings.png" alt="Windows settings screen" width="300"> |

### Android

| Home | Playlist | Settings |
|:---:|:---:|:---:|
| <img src="screenshots/android-home.png" alt="Android home screen" width="220"> | <img src="screenshots/android-playlist.png" alt="Android playlist screen" width="220"> | <img src="screenshots/android-settings.png" alt="Android settings screen" width="220"> |


## Screenshots

### Windows

| Home | Playlist | Settings |
|:---:|:---:|:---:|
| <img src="screenshots/pc-home.png" alt="Windows home screen" width="300"> | <img src="screenshots/pc-playlist.png" alt="Windows playlist screen" width="300"> | <img src="screenshots/pc-settings.png" alt="Windows settings screen" width="300"> |

### Android

| Home | Playlist | Settings |
|:---:|:---:|:---:|
| <img src="screenshots/android-home.png" alt="Android home screen" width="220"> | <img src="screenshots/android-playlist.png" alt="Android playlist screen" width="220"> | <img src="screenshots/android-settings.png" alt="Android settings screen" width="220"> |


## Download

Get the latest build from the [Releases](../../releases) page:

Windows and Android builds are attached to each release. No exe or APK files are stored in the repo itself.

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
npm run build      # build installer into dist/
# if the build fails with "Access is denied", run fix-build.bat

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
