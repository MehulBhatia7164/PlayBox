# Changelog

## [1.1.0] - 2026-12-22

### Added
- YouTube thumbnail fallback for files with the video ID in the name
- "Set cover image…" in the song menu
- Windows: an image with the same name as a song is used as its cover
- "Add songs from a link": paste a Google Drive, MediaFire, or direct download link on Windows or Android and it fetches the audio files (folders supported), with a choice of only fetching audio files or downloading everything and dropping non-songs
- Swipe left/right on the now-playing album art (Android) to go to the next/previous track
- Windows: a pin (📌) button on the background-task bar so it can be kept on screen instead of auto-hiding

### Changed
- Better cover art matching for YouTube-style song names
- Android: background scanning / cover-art lookups no longer overlay the main screen — progress (with percent and current filename) now lives in Settings, and Cancel takes effect immediately in the UI
- Android: the sort option (Recents / Recently added / Alphabetical) in Your Library now actually applies to Albums and Artists, not just Playlists
- Android: locked to portrait — no landscape orientation anywhere in the app

### Fixed
- Windows: volume slider line disappeared and did not show the saved volume

## [1.0.0] - 2026-12-09

First public release.

### Added
- Windows desktop player (Electron) with Spotify-style layout and keyboard shortcuts
- Android player (Capacitor) with portrait mobile layout, background playback and lock-screen controls
- Music folder scanning with tag and embedded cover reading
- Online cover art, artist and album lookup (iTunes + Deezer)
- Playlists with custom names and icons, three ways to add songs
- Playlist export/import (`.playbox.json`) between Windows and Android
- Cloud-synced playlist storage folder on Windows
- GitHub Actions workflows for the Android APK and tagged releases
