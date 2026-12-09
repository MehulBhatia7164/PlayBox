# Playbox

A Windows music player with a Spotify-style layout. It plays your own audio files, keeps playlists with custom names and icons, and finds cover art, artist and album online (iTunes + Deezer, no account or key needed).

## Run it

You need Node.js (https://nodejs.org, the LTS version). In this folder:

```
npm install
npm start
```

## Build the Windows app

```
npm run build
```

The installer and a portable `.exe` appear in the `dist` folder.

## First use

1. Choose your music folder (a OneDrive / Google Drive / Dropbox synced folder works).
2. Playbox scans it, reads the tags, then looks up missing cover art online, with a progress bar and time left.
3. Click **Create** to make a playlist, then **Add**:
   - **Search by name**: type a song, pick a result, and it links to the matching file in your folder.
   - **From my music**: tick songs from your scanned folder, or browse for files anywhere.
   - **Paste a list**: one song per line, with a progress bar and cancel button.

## Cloud sync across PCs

Menu (…) → **Playlist storage folder** → pick a synced folder. Playlists and covers are stored there. Song paths are saved relative to the music folder, so each PC can have its own music folder path.

## Shortcuts

Space play/pause · ← → previous/next · Shift+← → seek · ↑ ↓ volume · M mute · S shuffle · R repeat · L like · Ctrl+F search · Ctrl+N new playlist

## Notes

- Audio always plays from your local files (mp3, m4a, flac, wav, ogg, opus, aac).
- Online lookups only fetch names, artists, albums and cover art. iTunes limits requests, so bulk runs use Deezer first.
- To rename the app, change `productName` in `package.json` and the `<title>` in `index.html`.
