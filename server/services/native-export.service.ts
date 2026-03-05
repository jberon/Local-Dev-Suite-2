import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

export type NativeTarget = "capacitor" | "electron" | "pwa";

export interface NativeExportConfig {
  target: NativeTarget;
  appName: string;
  appId: string;
  appVersion: string;
  appDescription: string;
  platforms: string[];
}

interface GeneratedFile {
  path: string;
  content: string;
}

class NativeExportService extends BaseService {
  private static instance: NativeExportService | undefined;

  private constructor() {
    super("NativeExportService");
  }

  static getInstance(): NativeExportService {
    if (!NativeExportService.instance) {
      NativeExportService.instance = new NativeExportService();
    }
    return NativeExportService.instance;
  }

  destroy(): void {}
  protected async doInitialize(): Promise<void> {}
  protected async doShutdown(): Promise<void> {}

  generateCapacitorScaffolding(config: NativeExportConfig): GeneratedFile[] {
    const files: GeneratedFile[] = [];

    files.push({
      path: "capacitor.config.ts",
      content: `import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: '${config.appId}',
  appName: '${config.appName}',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#1a1a2e',
      androidSplashResourceName: 'splash',
      showSpinner: false,
    },
    StatusBar: {
      style: 'dark',
      backgroundColor: '#1a1a2e',
    },
    Keyboard: {
      resize: 'body',
      style: 'dark',
    },
  },
};

export default config;
`,
    });

    files.push({
      path: "capacitor.package.json",
      content: JSON.stringify(
        {
          scripts: {
            "cap:init": "npx cap init",
            "cap:add:ios": "npx cap add ios",
            "cap:add:android": "npx cap add android",
            "cap:sync": "npm run build && npx cap sync",
            "cap:open:ios": "npx cap open ios",
            "cap:open:android": "npx cap open android",
            "cap:run:ios": "npx cap run ios",
            "cap:run:android": "npx cap run android",
          },
          devDependencies: {
            "@capacitor/cli": "^6.0.0",
          },
          dependencies: {
            "@capacitor/core": "^6.0.0",
            "@capacitor/ios": "^6.0.0",
            "@capacitor/android": "^6.0.0",
            "@capacitor/splash-screen": "^6.0.0",
            "@capacitor/status-bar": "^6.0.0",
            "@capacitor/keyboard": "^6.0.0",
            "@capacitor/haptics": "^6.0.0",
            "@capacitor/app": "^6.0.0",
          },
        },
        null,
        2
      ),
    });

    files.push({
      path: "NATIVE_APP_GUIDE.md",
      content: `# ${config.appName} — Native App Setup

## Overview
This project is configured to build native iOS and Android apps using **Capacitor**.
Your React web app runs inside a native shell, giving you access to device APIs
and App Store distribution.

## Prerequisites
- **Node.js 18+** and **npm**
- **Xcode 15+** (for iOS) — Mac only
- **Android Studio** (for Android)
- **CocoaPods** (for iOS): \`sudo gem install cocoapods\`

## Quick Start

### 1. Install dependencies
\`\`\`bash
npm install
\`\`\`

### 2. Merge Capacitor dependencies
The file \`capacitor.package.json\` contains Capacitor-specific dependencies.
Merge them into your \`package.json\`:
\`\`\`bash
# Install Capacitor core
npm install @capacitor/core @capacitor/cli

# Install platform plugins
npm install @capacitor/ios @capacitor/android
npm install @capacitor/splash-screen @capacitor/status-bar @capacitor/keyboard @capacitor/haptics @capacitor/app
\`\`\`

### 3. Build your web app
\`\`\`bash
npm run build
\`\`\`

### 4. Add native platforms
\`\`\`bash
npx cap add ios
npx cap add android
\`\`\`

### 5. Sync web assets to native projects
\`\`\`bash
npx cap sync
\`\`\`

### 6. Open in IDE
\`\`\`bash
# iOS (opens Xcode)
npx cap open ios

# Android (opens Android Studio)
npx cap open android
\`\`\`

### 7. Run on device/simulator
\`\`\`bash
npx cap run ios
npx cap run android
\`\`\`

## Publishing to App Store

### iOS (Apple App Store)
1. Open the iOS project in Xcode: \`npx cap open ios\`
2. Set your Team and Bundle Identifier in Signing & Capabilities
3. Select "Any iOS Device" as the build target
4. Product → Archive
5. Distribute App → App Store Connect
6. Complete the submission in [App Store Connect](https://appstoreconnect.apple.com)

### Android (Google Play Store)
1. Open the Android project in Android Studio: \`npx cap open android\`
2. Build → Generate Signed Bundle / APK
3. Choose Android App Bundle (.aab)
4. Create or select a keystore
5. Upload the .aab to the [Google Play Console](https://play.google.com/console)

## Using Native APIs
Capacitor plugins give you access to native device features:
\`\`\`typescript
import { Haptics } from '@capacitor/haptics';
import { StatusBar } from '@capacitor/status-bar';

// Vibrate
await Haptics.vibrate();

// Hide status bar
await StatusBar.hide();
\`\`\`

## Development Workflow
1. Make changes to your React code
2. Run \`npm run build\` to build the web app
3. Run \`npx cap sync\` to copy to native projects
4. Test in Xcode/Android Studio

For live reload during development:
\`\`\`bash
npx cap run ios --livereload --external
\`\`\`
`,
    });

    return files;
  }

  generateElectronScaffolding(config: NativeExportConfig): GeneratedFile[] {
    const files: GeneratedFile[] = [];

    files.push({
      path: "electron/main.js",
      content: `const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');
const isDev = process.env.NODE_ENV === 'development';

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: '${config.appName}',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    show: false,
    backgroundColor: '#1a1a2e',
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const template = [
  {
    label: app.name,
    submenu: [
      { role: 'about' },
      { type: 'separator' },
      { role: 'services' },
      { type: 'separator' },
      { role: 'hide' },
      { role: 'hideOthers' },
      { role: 'unhide' },
      { type: 'separator' },
      { role: 'quit' },
    ],
  },
  { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
  { label: 'View', submenu: [{ role: 'reload' }, { role: 'forceReload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
  { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, { role: 'front' }] },
];

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`,
    });

    files.push({
      path: "electron/preload.js",
      content: `const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
  onUpdateAvailable: (callback) => ipcRenderer.on('update-available', callback),
});
`,
    });

    files.push({
      path: "electron.package.json",
      content: JSON.stringify(
        {
          main: "electron/main.js",
          scripts: {
            "electron:dev": "concurrently \"npm run dev\" \"wait-on http://localhost:5173 && electron .\"",
            "electron:build": "npm run build && electron-builder",
            "electron:build:mac": "npm run build && electron-builder --mac",
            "electron:build:win": "npm run build && electron-builder --win",
            "electron:build:linux": "npm run build && electron-builder --linux",
          },
          build: {
            appId: config.appId,
            productName: config.appName,
            directories: { output: "electron-dist" },
            files: ["dist/**/*", "electron/**/*"],
            mac: {
              category: "public.app-category.productivity",
              target: [
                { target: "dmg", arch: ["arm64", "x64"] },
                { target: "mas", arch: ["arm64", "x64"] },
              ],
              hardenedRuntime: true,
              entitlements: "electron/entitlements.mac.plist",
              entitlementsInherit: "electron/entitlements.mac.plist",
            },
            win: {
              target: ["nsis", "appx"],
            },
            linux: {
              target: ["AppImage", "deb", "snap"],
              category: "Utility",
            },
          },
          devDependencies: {
            electron: "^33.0.0",
            "electron-builder": "^25.0.0",
            "wait-on": "^8.0.0",
            concurrently: "^9.0.0",
          },
        },
        null,
        2
      ),
    });

    files.push({
      path: "DESKTOP_APP_GUIDE.md",
      content: `# ${config.appName} — Desktop App Setup (Electron)

## Overview
This project is configured to build native desktop apps using **Electron**.
Your React web app runs inside a Chromium shell, giving you a native window,
menus, file system access, and distribution through the Mac App Store, Microsoft Store, or direct download.

## Prerequisites
- **Node.js 18+** and **npm**
- **macOS** for building Mac apps (Xcode Command Line Tools recommended)
- **Windows** for building Windows apps (Visual Studio Build Tools recommended)

## Quick Start

### 1. Install dependencies
\`\`\`bash
npm install
\`\`\`

### 2. Merge Electron dependencies
The file \`electron.package.json\` contains Electron-specific config.
Merge the following into your \`package.json\`:
\`\`\`bash
npm install --save-dev electron electron-builder wait-on concurrently
\`\`\`

Also add the \`"main"\` field and \`"build"\` config from \`electron.package.json\` into your \`package.json\`.

### 3. Development
\`\`\`bash
npm run electron:dev
\`\`\`
This starts the Vite dev server and opens Electron with hot reload.

### 4. Build for distribution
\`\`\`bash
# macOS
npm run electron:build:mac

# Windows
npm run electron:build:win

# Linux
npm run electron:build:linux
\`\`\`

Built files appear in the \`electron-dist/\` directory.

## Publishing

### Mac App Store
1. Build with \`npm run electron:build:mac\` (produces a .mas target)
2. Sign with your Apple Developer certificate
3. Upload to [App Store Connect](https://appstoreconnect.apple.com) using Transporter
4. Submit for review

### Microsoft Store
1. Build with \`npm run electron:build:win\` (produces an .appx target)
2. Sign the package with your certificate
3. Upload to the [Microsoft Partner Center](https://partner.microsoft.com)

### Direct Distribution
- **macOS:** Distribute the .dmg file from \`electron-dist/\`
- **Windows:** Distribute the .exe installer from \`electron-dist/\`
- **Linux:** Distribute the .AppImage, .deb, or .snap from \`electron-dist/\`

## Project Structure
\`\`\`
electron/
  main.js          # Electron main process (window creation, menus)
  preload.js       # Secure bridge between renderer and Node.js
  entitlements.mac.plist  # macOS sandbox entitlements
\`\`\`

## Auto-Updates
To add auto-updates, install \`electron-updater\`:
\`\`\`bash
npm install electron-updater
\`\`\`
Then configure update checking in \`electron/main.js\`.
`,
    });

    files.push({
      path: "electron/entitlements.mac.plist",
      content: `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>com.apple.security.cs.allow-jit</key>
    <true/>
    <key>com.apple.security.cs.allow-unsigned-executable-memory</key>
    <true/>
    <key>com.apple.security.cs.allow-dyld-environment-variables</key>
    <true/>
    <key>com.apple.security.network.client</key>
    <true/>
    <key>com.apple.security.network.server</key>
    <true/>
    <key>com.apple.security.files.user-selected.read-write</key>
    <true/>
</dict>
</plist>`,
    });

    return files;
  }

  generatePWAScaffolding(config: NativeExportConfig): GeneratedFile[] {
    const files: GeneratedFile[] = [];

    files.push({
      path: "public/manifest.json",
      content: JSON.stringify(
        {
          name: config.appName,
          short_name: config.appName.substring(0, 12),
          description: config.appDescription,
          start_url: "/",
          display: "standalone",
          background_color: "#1a1a2e",
          theme_color: "#6366f1",
          orientation: "any",
          icons: [
            { src: "/icons/icon-72x72.png", sizes: "72x72", type: "image/png" },
            { src: "/icons/icon-96x96.png", sizes: "96x96", type: "image/png" },
            { src: "/icons/icon-128x128.png", sizes: "128x128", type: "image/png" },
            { src: "/icons/icon-144x144.png", sizes: "144x144", type: "image/png" },
            { src: "/icons/icon-152x152.png", sizes: "152x152", type: "image/png" },
            { src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
            { src: "/icons/icon-384x384.png", sizes: "384x384", type: "image/png" },
            { src: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
          ],
          categories: ["productivity", "utilities"],
        },
        null,
        2
      ),
    });

    files.push({
      path: "public/sw.js",
      content: `const CACHE_NAME = '${config.appId}-v${config.appVersion}';
const STATIC_ASSETS = ['/', '/index.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
`,
    });

    files.push({
      path: "PWA_GUIDE.md",
      content: `# ${config.appName} — Progressive Web App Setup

## Overview
This export makes your React app installable as a **Progressive Web App (PWA)**.
Users can install it directly from the browser — no app store needed.
PWAs work offline, load instantly, and feel like native apps.

## What's Included
- \`public/manifest.json\` — App metadata, icons, theme colors
- \`public/sw.js\` — Service worker for offline caching
- \`src/register-sw.ts\` — Service worker registration helper

## Setup Steps

### 1. Add manifest link to your \`index.html\`
Add these lines inside the \`<head>\` tag:
\`\`\`html
<link rel="manifest" href="/manifest.json" />
<meta name="theme-color" content="#6366f1" />
<link rel="apple-touch-icon" href="/icons/icon-192x192.png" />
\`\`\`

### 2. Register the service worker
In your app entry point (e.g. \`src/main.tsx\` or \`src/main.jsx\`), add:
\`\`\`typescript
import { registerServiceWorker } from './register-sw';
registerServiceWorker();
\`\`\`

### 3. Create app icons
Create a \`public/icons/\` directory and add PNG icons at these sizes:
72x72, 96x96, 128x128, 144x144, 152x152, 192x192, 384x384, 512x512

Tip: Use a tool like [PWA Asset Generator](https://github.com/nicedaycode/pwa-asset-generator)
or [Favicon.io](https://favicon.io/) to generate all sizes from one image.

### 4. Deploy to HTTPS
PWAs require HTTPS. Deploy to any modern host:
- **Vercel:** \`npx vercel\`
- **Netlify:** \`npx netlify deploy --prod\`
- **Cloudflare Pages:** Connect your repo at pages.cloudflare.com

### 5. Test your PWA
1. Open your deployed app in Chrome
2. Open DevTools → Application → Manifest (verify manifest loads)
3. Application → Service Workers (verify SW is registered)
4. Look for the install prompt in the address bar

## Offline Support
The included service worker uses a stale-while-revalidate strategy:
- Cached content is served immediately for fast loads
- Fresh content is fetched in the background
- Works fully offline after first visit

## iOS Support
- Add \`<meta name="apple-mobile-web-app-capable" content="yes">\` to your HTML
- Add \`<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\`
- iOS uses the \`apple-touch-icon\` link for the home screen icon
`,
    });

    files.push({
      path: "src/register-sw.ts",
      content: `export function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        console.log('SW registered:', registration.scope);

        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'activated' && navigator.serviceWorker.controller) {
                console.log('New content available, refresh to update.');
              }
            });
          }
        });
      } catch (error) {
        console.error('SW registration failed:', error);
      }
    });
  }
}
`,
    });

    return files;
  }

  private sanitize(value: string): string {
    return value.replace(/['"\\`$]/g, "");
  }

  generateScaffolding(config: NativeExportConfig): GeneratedFile[] {
    const sanitized = {
      ...config,
      appName: this.sanitize(config.appName),
      appId: config.appId.replace(/[^a-zA-Z0-9._-]/g, ""),
      appDescription: this.sanitize(config.appDescription),
    };
    switch (sanitized.target) {
      case "capacitor":
        return this.generateCapacitorScaffolding(sanitized);
      case "electron":
        return this.generateElectronScaffolding(sanitized);
      case "pwa":
        return this.generatePWAScaffolding(sanitized);
      default:
        return [];
    }
  }
}

export const nativeExportService = lazyService(() => NativeExportService.getInstance());
