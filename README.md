# LocalLab

**Every open-source AI model that fits your phone, in one store.**  
Download the model you want and run it fully offline. No account, no cloud requirement, no API key required for local models, no subscription, and no ads.

Package: `com.mazharansari.locallab`

---

## Features

- **RAM-Tiered Model Store (Home)**
  - Auto-detects device RAM (`2 GB`, `4 GB`, `6 GB`, `8 GB+` tiers) and surfaces models that fit your phone (`LFM3 1.7B` recommended first on 4 GB & 6 GB phones), with an optional filter to browse all tiers with clear memory warnings.
  - Categories: **Chat**, **Coding**, **Image**, **Vision**, and **Voice** (no Video category in v1).
  - Resumable Hugging Face downloads via Room + WorkManager + OkHttp (`Pause`, `Resume`, `Cancel`, SHA-256 / byte-size verification, exact MB accounting, and one-tap delete).

- **Offline Chat & Coding (`llama.rn`)**
  - Per-model chat sessions with model switcher, new chat, searchable history, and `.txt` export.
  - Streaming token output with blinking cursor, stop generation, collapsible reasoning blocks, Markdown rendering, syntax-highlighted code blocks with one-tap Copy, and "Copy answer" on model replies.
  - On-device Whisper dictation directly into the composer and long-press message actions (`Copy`, `Read aloud`, `Regenerate`, `Delete`).

- **Image Studio (`LocalDream` + `ONNX Runtime`)**
  - **Generate**: On-device Stable Diffusion 1.5 (`Absolute Reality`, `Anything V5` MNN packs) at `512×512` / 20 steps with live previews, step progress, gallery save, share, and image-edit prompt refinement.
  - **Remove Background**: On-device `RMBG-1.4` (primary, ~44 MB) and `U2-Net-P` (light fallback, ~4.6 MB) via `onnxruntime-react-native`, checkerboard preview, and **Save transparent PNG** / **Save white background**. (`BEN3` was evaluated and intentionally not shipped because its `DINOv3 ViT-B/16` `1024×1024` ONNX graph measured ~2.84–4.80 GB peak RSS and ~44–47 s on ARM64 CPU, exceeding 4–6 GB phone RAM limits.)
  - **Upscale**: On-device `Real-ESRGAN x4plus` (`2x` / `4x`) super-resolution.
  - Gallery strip remembering the last 12 studio results.

- **Vision (6 GB+ RAM)**
  - Attach photos from Camera or Gallery in **Vision** or **Chat** and ask questions offline with `SmolVLM-500M` (6 GB+) or `Moondream2` (8 GB+).

- **Voice & Provider-Agnostic Two-Tier Live Call**
  - **True Live Call (WebSocket)**: Full-duplex real-time voice via **Gemini Live API** (`gemini-4-live`) using the user's own free Gemini AI Studio API key (plus optional OpenAI Realtime and xAI Grok Voice routes).
  - **Push-to-Talk Voice Mode**: Works with every provider (`On-Device GGUF`, `OpenRouter`, `Groq`, `Ollama`, `Gemini`, `OpenAI`, `xAI Grok`) using on-device Whisper STT -> text chat -> on-device TTS (`Piper` ONNX or Android offline `TextToSpeech`), clearly indicating when a provider (such as OpenRouter) does not expose a realtime WebSocket endpoint.

- **Settings & Storage Library**
  - Temperature slider, max tokens, context length, CPU threads (`Auto`), Reset to defaults, Dark (Astryx) / Light theme, font scale (`Small` / `Medium` / `Large`), storage usage bar, and delete-all management.

---

## Architecture

- **Framework**: React Native `0.83.1` + TypeScript (`New Architecture`, Hermes)
- **LLM & Vision Inference**: `llama.cpp` via `llama.rn` (GGUF models)
- **Speech-to-Text**: `whisper.cpp` via `whisper.rn` (Whisper Tiny)
- **Image Tools & Piper TTS**: `onnxruntime-react-native` + native Android `ImageToolsModule` & `LocalTtsModule`
- **Image Generation**: `LocalDreamModule` (`libstable_diffusion_core.so` MNN/QNN)
- **Downloads**: Native Android `DownloadManagerModule` (`Room` + `WorkManager` + `OkHttp`)

---

## How to Build (Android arm64 Release)

### Prerequisites

- Node.js `20+`
- JDK `17`
- Android SDK `36`, Build-Tools `36.0.0`, NDK `27.1.12297006`, CMake `3.22.1`

### Setup & Build

```bash
npm install --legacy-peer-deps
```

Create `android/local.properties`:

```properties
sdk.dir=/path/to/android-sdk
```

Create `android/keystore.properties` pointing to your release keystore (not committed to git):

```properties
storeFile=locallab-release.keystore
storePassword=YOUR_STORE_PASSWORD
keyAlias=locallab
keyPassword=YOUR_KEY_PASSWORD
```

Run checks and build the arm64 release APK:

```bash
npx tsc --noEmit
npx jest
cd android && ./gradlew assembleRelease
```

The signed release APK is output to:
`android/app/build/outputs/apk/release/app-release.apk`

---

## Open-Source Credits & Licences

- **Off Grid AI (OGAM)** — MIT License (`LICENSE` preserved) — base native inference, download manager, and LocalDream architecture.
- **OpenCode Mobile (`dzianisv/opencode-mobile`)** — MIT License — chat UI patterns, code block & markdown rendering adapted to Astryx.
- **Keyline Icons** — MIT License — 24×24 line icon design language.
- **BRIA RMBG-1.4 & U2-Net-P** — Apache-2.0 License.
- **llama.cpp / llama.rn & whisper.cpp / whisper.rn** — MIT License.
- **ONNX Runtime & Piper Voices** — MIT License.
- **Real-ESRGAN** — BSD-3-Clause License.
- **Liquid Foundation Models (LFM3)** — LFM Open License v1.0 (`third_party/LFM-Open-License-v1.0.txt`).
