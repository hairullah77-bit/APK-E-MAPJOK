import JSZip from 'jszip';

export interface AndroidPackageResult {
  blob: Blob;
  filename: string;
  sizeKb: number;
}

/**
 * Menghasilkan paket proyek Android (Capacitor + WebAPK/TWA ready) dalam format .zip
 * yang sudah dikonfigurasi agar ukuran APK hasil build ringan (~6–12 MB, di bawah batas 300 MB).
 */
export async function generateAndroidProjectZip(appUrl: string): Promise<AndroidPackageResult> {
  const cleanOrigin = appUrl.replace(/\/+$/, '');
  const zip = new JSZip();
  const root = zip.folder('E-MAPJOK-Android-APK');

  if (!root) {
    throw new Error('Gagal membuat arsip proyek Android.');
  }

  const packageJson = {
    name: 'emapjok-sd-android',
    version: '1.0.0',
    description: 'Aplikasi Android E-MAPJOK SD Kelas 1-6',
    private: true,
    scripts: {
      'sync-android': 'npx cap sync android',
      'open-android': 'npx cap open android',
    },
    dependencies: {
      '@capacitor/android': '^6.1.2',
      '@capacitor/core': '^6.1.2',
    },
    devDependencies: {
      '@capacitor/cli': '^6.1.2',
    },
  };

  const capacitorConfig = {
    appId: 'id.sch.emapjok.sd',
    appName: 'E-MAPJOK SD',
    webDir: 'www',
    server: {
      url: cleanOrigin,
      cleartext: false,
      allowNavigation: [
        '*.run.app',
        '*.firebaseapp.com',
        'accounts.google.com',
        '*.googleusercontent.com',
      ],
    },
    android: {
      allowMixedContent: false,
      captureInput: true,
      webContentsDebuggingEnabled: false,
    },
  };

  const indexHtmlFallback = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>E-MAPJOK SD</title>
  </head>
  <body style="font-family: sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; background:#f8fafc; color:#0f172a;">
    <div style="text-align:center; padding:24px;">
      <h2>E-MAPJOK SD</h2>
      <p>Memuat aplikasi penilaian PJOK...</p>
    </div>
  </body>
</html>
`;

  const androidManifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <application
        android:allowBackup="true"
        android:label="E-MAPJOK SD"
        android:supportsRtl="true"
        android:theme="@style/AppTheme"
        android:usesCleartextTraffic="false">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"
            android:exported="true"
            android:launchMode="singleTask">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;

  const buildGradleApp = `apply plugin: 'com.android.application'

android {
    namespace "id.sch.emapjok.sd"
    compileSdk 34

    defaultConfig {
        applicationId "id.sch.emapjok.sd"
        minSdk 24
        targetSdk 34
        versionCode 1
        versionName "1.0.0"
    }

    buildTypes {
        release {
            // Mengaktifkan shrinking agar ukuran APK tetap sangat ringan (~6-12 MB, jauh di bawah 300 MB)
            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
        debug {
            minifyEnabled false
        }
    }
}

dependencies {
    implementation fileTree(include: ['*.jar'], dir: 'libs')
    implementation 'androidx.appcompat:appcompat:1.7.0'
    implementation project(':capacitor-android')
}
`;

  const githubWorkflow = `name: Build E-MAPJOK Android APK (< 300 MB)

on:
  workflow_dispatch:
  push:
    branches: [main]

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17
      - name: Install & Add Capacitor Android
        run: |
          npm install
          npx cap add android || true
          cp android-overrides/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
          cp android-overrides/app-build.gradle android/app/build.gradle
          npx cap sync android
      - name: Build Debug/Release APK
        run: |
          cd android
          chmod +x gradlew
          ./gradlew assembleDebug
      - name: Verify APK Size Under 300 MB
        run: |
          APK_PATH="android/app/build/outputs/apk/debug/app-debug.apk"
          SIZE_MB=$(du -m "$APK_PATH" | cut -f1)
          echo "Ukuran APK: \${SIZE_MB} MB"
          if [ "$SIZE_MB" -gt 300 ]; then
            echo "ERROR: APK melebihi batas 300 MB!"
            exit 1
          fi
      - uses: actions/upload-artifact@v4
        with:
          name: E-MAPJOK-SD-Android-APK
          path: android/app/build/outputs/apk/debug/app-debug.apk
`;

  const readme = `PANDUAN MEMASANG & BUILD APK ANDROID E-MAPJOK SD (UKURAN < 300 MB)
======================================================================

CARA 1 (TERCEPAT & TANPA KOMPUTER - LANGSUNG DI HP ANDROID):
1. Buka tautan aplikasi di Google Chrome HP Android Anda:
   ${cleanOrigin}
2. Ketuk tombol "Pasang Aplikasi Android" di dalam aplikasi, atau ketuk menu titik tiga (⋮) di pojok kanan atas Chrome -> pilih "Install aplikasi" / "Tambahkan ke layar utama".
3. Chrome Android akan memasang aplikasi WebAPK resmi (ukuran ~3–5 MB, sangat ringan dan jauh di bawah batas 300 MB) ke layar utama HP Anda.

CARA 2 (KOMPILASI FILE .APK STANDALONE VIA ANDROID STUDIO / GITHUB ACTIONS):
Paket ZIP ini berisi konfigurasi Capacitor Android yang siap dikompilasi menjadi file .apk berukuran ~6–12 MB (jauh di bawah batas 300 MB):
1. Ekstrak file ZIP ini.
2. Jalankan di terminal:
   npm install
   npx cap add android
   npx cap sync android
3. Salin file di folder android-overrides/ ke android/app/ jika ingin menggunakan konfigurasi proguard shrinking.
4. Buka di Android Studio (npx cap open android) atau push ke GitHub untuk menjalankan workflow ".github/workflows/build-android-apk.yml".
5. File APK hasil build (app-debug.apk / app-release.apk) siap dibagikan dan dipasang di HP Android.
`;

  root.file('package.json', JSON.stringify(packageJson, null, 2));
  root.file('capacitor.config.json', JSON.stringify(capacitorConfig, null, 2));
  root.file('www/index.html', indexHtmlFallback);
  root.file('android-overrides/AndroidManifest.xml', androidManifest);
  root.file('android-overrides/app-build.gradle', buildGradleApp);
  root.file('.github/workflows/build-android-apk.yml', githubWorkflow);
  root.file('PANDUAN-BUILD-APK.txt', readme);

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  return {
    blob,
    filename: 'E-MAPJOK-Android-APK-Builder.zip',
    sizeKb: Math.max(1, Math.round(blob.size / 1024)),
  };
}
