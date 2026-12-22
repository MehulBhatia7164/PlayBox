// Run once after `npx cap add android`:  node setup-android.js
// Copies the native Playbox plugin into the generated Android project and patches the manifest.
const fs = require('fs');
const path = require('path');

const root = __dirname;
const android = path.join(root, 'android');
if (!fs.existsSync(android)) {
  console.error('No android/ folder yet. Run:  npx cap add android');
  process.exit(1);
}
const overlay = path.join(root, 'android-overlay');

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

/* 1. Java sources (MainActivity, PlayboxPlugin, PlaybackService) */
copyDir(path.join(overlay, 'java'), path.join(android, 'app/src/main/java'));
console.log('✓ native plugin copied');

/* 2. Launcher icons (replace adaptive icons with the Playbox icon) */
const res = path.join(android, 'app/src/main/res');
copyDir(path.join(overlay, 'res'), res);
fs.rmSync(path.join(res, 'mipmap-anydpi-v26'), { recursive: true, force: true });
for (const d of fs.readdirSync(res)) {
  if (!d.startsWith('mipmap-')) continue;
  for (const f of ['ic_launcher_foreground.png', 'ic_launcher_background.png']) fs.rmSync(path.join(res, d, f), { force: true });
}
console.log('✓ icons replaced');

/* 3. Manifest: permissions + foreground service */
const mf = path.join(android, 'app/src/main/AndroidManifest.xml');
let x = fs.readFileSync(mf, 'utf8');
const perms = [
  '<uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />',
  '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC" />',
  '<uses-permission android:name="android.permission.INTERNET" />',
  '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
  '<uses-permission android:name="android.permission.WAKE_LOCK" />'
];
for (const p of perms) {
  const name = p.match(/android:name="([^"]+)"/)[1];
  if (!x.includes(name)) x = x.replace('</manifest>', `    ${p}\n</manifest>`);
}
if (!x.includes('.PlaybackService')) {
  x = x.replace('</application>', '    <service android:name=".PlaybackService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n    </application>');
}
if (!x.includes('.ArtService')) {
  x = x.replace('</application>', '    <service android:name=".ArtService" android:exported="false" android:foregroundServiceType="dataSync" />\n    </application>');
}
/* Portrait only — no landscape, anywhere in the app */
if (/<activity\s+android:name="\.MainActivity"[^>]*>/.test(x) && !x.includes('android:screenOrientation')) {
  x = x.replace(/(<activity\s+android:name="\.MainActivity")/, '$1\n        android:screenOrientation="portrait"');
}
fs.writeFileSync(mf, x);
console.log('✓ manifest patched (incl. portrait lock)');

/* 4. minSdk 29 (Android 10+): needed for the Downloads export and media notification */
const vg = path.join(android, 'variables.gradle');
if (fs.existsSync(vg)) {
  let v = fs.readFileSync(vg, 'utf8');
  v = v.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 29');
  fs.writeFileSync(vg, v);
  console.log('✓ minSdk set to 29');
}
console.log('\nDone. Now run:  npx cap sync android   then build the APK (see README).');
