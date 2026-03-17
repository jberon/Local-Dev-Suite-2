# Building LocalForge as a Desktop App

This guide explains how to build LocalForge as a native desktop application using Electron.

## Prerequisites

1. **Node.js 18+** - Install from https://nodejs.org
2. **LM Studio** - Install from https://lmstudio.ai (for local AI functionality)
3. **Xcode Command Line Tools** (macOS only) - Run `xcode-select --install`

## One-Command Setup (Recommended)

Run the setup script to configure everything automatically:

```bash
./scripts/setup-electron.sh
```

This will:
1. Update package.json with Electron configuration
2. Install Electron and electron-builder dependencies
3. Set up build scripts

Then build the app:

```bash
# For Apple Silicon (M1/M2/M3/M4)
npm run electron:build:arm64

# For Intel Macs
npm run electron:build:x64
```

## Alternative: Full Build Script

Use the included build script for a complete build:

```bash
./scripts/build-desktop.sh
```

This will:
1. Install all dependencies
2. Build production assets
3. Create the app for your architecture

## Manual Build Steps

### Step 1: Run the setup script OR add Electron configuration manually

**Option A: Run setup script (recommended)**
```bash
./scripts/setup-electron.sh
```

**Option B: Add manually to `package.json`**

```json
{
  "name": "localforge",
  "main": "electron/main.cjs",
  "scripts": {
    "electron:dev": "NODE_ENV=development electron .",
    "electron:build": "npm run build && electron-builder --mac",
    "electron:build:arm64": "npm run build && electron-builder --mac --arm64",
    "electron:build:x64": "npm run build && electron-builder --mac --x64"
  }
}
```

### Step 2: Install Electron dependencies

```bash
npm install --save-dev electron electron-builder
```

### Step 3: Build the app

```bash
# Build for Apple Silicon (recommended for M-series Macs)
npm run electron:build:arm64

# Or use the build script
./scripts/build-desktop.sh
```

### Step 4: Find your app

After building, your app will be in the `release` folder:
- `LocalForge-<version>-arm64.dmg` - Installer for Apple Silicon Macs
- `LocalForge-<version>.app` - Application bundle

### Step 5: (Optional) Add a custom icon

The source icon is at `electron/assets/icon.svg`. To set a custom app icon:
1. Create a 1024x1024 PNG from the SVG (or your own design)
2. For macOS: convert to `.icns` using `iconutil -c icns icon.iconset`
3. For Windows: convert to `.ico`
4. Place the platform-specific icon files at `electron/assets/` (e.g. `icon.icns`, `icon.ico`, `icon.png`)
5. `electron-builder.json` already references `electron/assets/icon` — it auto-selects the correct format per platform

## Running the Desktop App

1. **Install LM Studio** on your machine from https://lmstudio.ai
2. **Load a model** in LM Studio (recommended: `qwen2.5-coder-32b-instruct`)
3. **Start the local server** in LM Studio's "Local Server" tab
4. **Launch LocalForge** - double-click the app

Alternatively, configure a cloud LLM provider (OpenAI, Groq, or Together AI) in Settings > Cloud if you prefer not to run models locally.

## Recommended Local Models

For systems with 48GB+ RAM:
- `qwen2.5-coder-32b-instruct` - Excellent for code generation
- `deepseek-coder-v2-lite-instruct` - Fast and accurate
- `qwen2.5-32b-instruct` - Strong general/planning model

For systems with 16-32GB RAM:
- `qwen2.5-coder-14b-instruct` - Good balance of speed and quality
- `codellama-7b-instruct` - Fast code completion

## Troubleshooting

### App won't start
- Make sure port 5000 is not in use by another application
- Check Console.app (macOS) for error messages

### Can't connect to LM Studio
- Ensure LM Studio is running with the local server started
- Default endpoint is `http://localhost:1234/v1`
- Check that a model is loaded in LM Studio

### Build fails
- Make sure you have Xcode Command Line Tools: `xcode-select --install`
- Try cleaning: `rm -rf node_modules && npm install`
