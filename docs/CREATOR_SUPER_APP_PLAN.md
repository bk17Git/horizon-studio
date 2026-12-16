# Horizon Studio — Creator Super App Master Plan

**Product:** Horizon Studio (by LightWayCo)  
**Target Platforms:** Web (PWA), iOS, Android  
**Core Thesis:** Take creators seamlessly from **Idea → Photo/Carousel/Video → Hook & Caption → Ready-to-Post** inside one lightweight "Drop" workflow—avoiding the bloat of multi-tab desktop tools like CapCut and Canva.

---

## 1. Product North Star: The Unified "Drop" Pipeline

Most creator tools fragment a single post across five apps (Notes for hooks, VSCO for color, CapCut for reels, Canva/SCRL for carousels, and Instagram drafts for caption checks). Instead of adding five noisy tabs, Horizon organizes every project as a single **Drop** with four connected stages:

```text
[ 1. Idea / Brief ] ──▶ [ 2. Visuals (Photo · Carousel · Video) ] ──▶ [ 3. Hook & Caption ] ──▶ [ 4. Preview & Post ]
```

Creators can still launch straight into Visuals (as the editor works today) or start from a quick idea note and carry every photo, clip, LUT, caption, and posting reminder inside one object.

---

## 2. Current Foundation Already Built in This Repo

Horizon Studio already has key architectural boundaries ready to support this expansion:

- **Lazy Route Architecture ([`src/App.tsx`](../src/App.tsx)):** Lightweight marketing landing page (`/`), dedicated searchable templates library (`/templates`), and code-split editor workspace (`/editor`).
- **Platform Adapters (`src/platform/`):**
  - [`env.ts`](../src/platform/env.ts): Explicit `'web' | 'capacitor-ios' | 'capacitor-android'` runtime detection, iOS Safari/PWA guards, and share capability checks.
  - [`media.ts`](../src/platform/media.ts): Unified image dimension loading, local file export (`saveBlobToDevice`), and native Share Sheet handoff (`shareFilesOnDevice`).
  - [`storage.ts`](../src/platform/storage.ts): Synchronous key-value preferences (`getPref`/`setPref`) alongside IndexedDB storage (`horizon_studio_db`, `projects` object store).
- **Photo & Carousel Studio ([`src/pages/EditorPage.tsx`](../src/pages/EditorPage.tsx)):**
  - Multi-slide (`1–10` slides) carousels and Direct Photo (`0`-slide) mode across `4:5`, `1:1`, `9:16`, `3:4`, and `16:9`.
  - **20 Hald-8 3D LUT Filters** (`public/assets/luts/`), darkroom tone adjustments, YCbCr **Chroma Key** background removal, **26 Collage Grids**, **14 Vector Shapes**, Polaroid frames, and offline fonts.
  - Interactive Instagram preview ([`SwipePreviewModal.tsx`](../src/components/Modals/SwipePreviewModal.tsx)) and Instagram HD sizing (`1080px` cap + gentle sharpening) in [`ExportModal.tsx`](../src/components/Modals/ExportModal.tsx).
  - **24 Aesthetic Templates** ([`src/data/templatePresets.ts`](../src/data/templatePresets.ts)) across Couples, Coquette, Photo Dump, Digicam, Editorial, Lifestyle, Travel, and Minimal.

---

## 3. Feature Plan Across All Four Stages

### Stage 1: Ideation ("Zero Blank Page")
- **Voice-Memo-to-Draft:** One-tap mic recording inside a new Drop (*"10 seconds explaining what this post is about"*). Converts spoken notes into either:
  - A **3-to-5 slide carousel outline** with per-slide hook text, or
  - A **timed Reel shot list** (`0–3s Hook`, `3–10s Context`, `10–15s Payoff`) plus a matching starter caption.
- **Mood & Inspo Vault:** Lightweight swipe-file drawer to save hook lines, music/audio references, palette swatches, and inspiration photos, converting any item into a pre-styled Horizon template or color palette.
- **Narrative Angle Starters:** Pair Horizon's aesthetic categories (`Couples`, `Coquette`, `Digicam`, `Editorial`) with narrative formats (*"Photo Dump of the Week"*, *"3 Lessons Learned"*, *"Before/After"*, *"Date Night POV"*) that pre-load structural guidance directly onto slides.

### Stage 2: Unified Visual Studio (Photos + Carousels + Simple Video)

#### A. Simple, CapCut-Inspired 3-Track Video Editor (`/video`)
Instead of a desktop-style multi-layer NLE with buried keyframes, constrain `/video` to **3 thumb-friendly tracks** built around portrait formats (`9:16`, `4:5`, `1:1`):
1. **Main Clip Track:** Tap ends to **Trim**, tap playhead to **Split**, drag to **Reorder**, change **Speed** (`0.5×–4×`), toggle clip **Mute**, and apply clean transitions (*Cut, Dissolve, Smooth Slide*).
2. **Timed Overlay Track:** Reuse Horizon's existing **Text styles, Vector Shapes, Chroma Key cutouts, and 20 Hald-8 3D LUTs** directly on video—simply adding `[startSec, endSec]` duration handles.
3. **Audio Track:** One music/voiceover lane with trim, volume ducking, and gentle fade-in/out.

#### B. Cross-Format Creator Features
- **Creator Taste Kits:** Save a reusable visual identity once (3D LUT preset + grain/warmth + typography pairing + accent colors) and apply it identically to **both** photo carousels and video reels so a creator's entire feed matches.
- **1-Tap Carousel ↔ Reel Remix:**
  - Convert any finished multi-slide Horizon carousel into a **beat-synced slideshow video** ready for Reels/TikTok/Shorts with zero rework.
  - Extract crisp still frames from a video clip directly onto carousel slides.
- **Guided Slot Hints:** Optional subtle prompt text inside empty template frames (*"Drop wide outfit photo"*, *"Add close-up coffee shot"*) that clears on tap-to-replace.

### Stage 3: Hook, Caption & Grid Studio
- **Real `...more` Fold Preview:** Extend [`SwipePreviewModal.tsx`](../src/components/Modals/SwipePreviewModal.tsx) to show an editable caption right under the phone post mockup with the real Instagram/TikTok `...more` truncation boundary highlighted, ensuring Slide 1 and Caption Line 1 complement rather than repeat each other.
- **Anti-Cringe Caption Modes:** Rewrites rough notes without generic hashtag spam or robotic phrasing, in three creator-native tones:
  - *Lowercase Casual Dump* (short 3–7 word punchlines)
  - *Storytelling Mini-Essay* (high-save narrative framing)
  - *Editorial Credits / Tracklist* (camera, location, outfit/music notes)
  - Automatic descriptive **Alt Text** generation for search/accessibility.
- **9-Grid Feed Planner:** Drag upcoming Draft cards into a 3×3 simulated Instagram profile grid alongside previously saved covers to test color harmony and rhythm before posting.

### Stage 4: Export & Smart Posting
- **"One-Tap Post Pack" (Instant UX Win Before OAuth APIs):**
  1. Exports platform-optimized media (`1080px` width tuned for Instagram JPEG / H.264 1080p MP4 bitrates),
  2. Automatically copies the finalized caption + credits to clipboard, and
  3. Invokes `shareFilesOnDevice` (iOS/Android Share Sheet) straight to Instagram / TikTok / YouTube Shorts so publishing takes **Paste + Post**.
- **Drop Board & Local Reminders:** A simple local-first status pipeline (`Ideas` → `Drafting` → `Ready` → `Posted`) with mobile push reminders (*"Post Tonight's Bistro Reel — tap to copy caption & share"*).
- **Direct Auto-Scheduling (Backend Phase):** Once user accounts go live, integrate official Meta Graph API (Instagram Creator/Business), TikTok Content Posting API, and YouTube Data API for background scheduled publishing.

---

## 4. Mobile & Cross-Platform Architecture (Web + iOS + Android)

### Critical Video Constraint: Avoid Heavy WebView Encoding on Mobile
Photos fit comfortably in browser memory (`FileReader` / data URLs), whereas a `150 MB` 1080p video cannot be encoded reliably with software `ffmpeg.wasm` inside iOS WKWebView without hitting memory ceilings or poor thermal performance.

Keep **timeline math, project JSON, UI components, LUT definitions, and undo/redo 100% shared in TypeScript**, and isolate heavy video I/O behind a new `src/platform/video.ts` adapter:

| Capability | Web (`web`) | iOS (`capacitor-ios`) | Android (`capacitor-android`) |
| :--- | :--- | :--- | :--- |
| **Media Import & Thumbs** | `File` / `Blob` URL (`URL.createObjectURL` + IndexedDB/OPFS; never base64) | Native Photo Library URI + `AVAssetImageGenerator` thumbnails | Native MediaStore URI + Android `MediaMetadataRetriever` thumbnails |
| **Real-Time Preview** | WebGL `<canvas>` proxy (`540p`/`720p`) applying shared LUT shaders | Same WebGL/video preview using native file URI via Capacitor | Same WebGL/video preview using native file URI via Capacitor |
| **Final 1080p Export** | **WebCodecs** (`VideoDecoder`/`VideoEncoder`) + WebGL LUT pass + MP4 muxer | Native Swift plugin using **`AVFoundation`** (`AVMutableComposition` + `CIFilter` `CIColorCube`) via `VideoToolbox` | Native Kotlin plugin using AndroidX **Media3 `Transformer`** + OpenGL LUT effect via `MediaCodec` |
| **Share & Gallery Save** | File download / Web Share API | Save straight to Camera Roll / `UIActivityViewController` | Save to MediaStore Gallery / `ACTION_SEND` Intent |

### Interruption & Resilience Rules (Extending Horizon's Existing Guards)
- **Never serialize raw video binary blobs into `localStorage` or project JSON:** Reference videos via persistent OPFS handles (Web) or native asset URIs (iOS/Android), keeping IndexedDB project state lightweight.
- **Audio & Background Safety:** Automatically pause video preview on `visibilitychange`, `blur`, incoming call focus loss, or Bluetooth/AirPods disconnect so audio never blasts from phone speakers.
- **iOS Gesture Audio Unlock:** Initialize/resume Web `AudioContext` synchronously inside Play/Scrub user gesture handlers so mobile Safari and WKWebView never mute audio playback.
- **Future React Native Portability:** Because all timeline math, aspect ratios, template generators, LUT metadata, and native `AVFoundation`/`Media3` export logic live outside React DOM views, migrating UI later to React Native requires replacing only view components while reusing core state and native exporters.

---

## 5. Why Horizon Can Beat Larger Tools
1. **Curated Aesthetic Taste vs. Overwhelm:** Rather than throwing 10,000 cluttered stickers at users, Horizon doubles down on culturally current creator presets (editorial broadsheets, couples dumps, coquette/digicam layouts, refined grain + film LUTs).
2. **Offline-First Native Speed:** Drafts, trims, and filters work smoothly in low-signal/airplane environments without waiting on cloud round-trips.
3. **Clear Creator Trust:** No surprise export watermarks on core tools; premium monetization centers cleanly on cloud multi-device sync, shared Taste Kits, voice-to-script AI generation, and scheduled auto-posting once accounts launch.

---

## 6. Phased Delivery Roadmap

### Phase 1 — Frontend Super-App Workflow (Zero Backend Required)
- [ ] Add optional **Brief / Caption / Notes** fields on `ProjectState` (`src/types/scrl.ts`).
- [ ] Upgrade [`SwipePreviewModal.tsx`](../src/components/Modals/SwipePreviewModal.tsx) with an interactive caption box + real `...more` fold preview line.
- [ ] Update [`ExportModal.tsx`](../src/components/Modals/ExportModal.tsx) with a **Copy Caption & Export Media ("Post Pack")** flow.
- [ ] Add **Creator Taste Kits** (saved LUT + adjustments + typography + palette presets) and a local **9-Grid Feed Planner** & **Drop Status Board** (`Idea` / `Drafting` / `Ready` / `Posted`).

### Phase 2 — Simple 3-Track Video Editor (`/video`)
- [ ] Define `VideoProject`, `VideoClip`, `TimedOverlay`, and `AudioTrack` TypeScript schemas.
- [ ] Build the lazy-loaded `/video` route (`HomePage` New Project selector + mobile-first 3-track timeline UI).
- [ ] Implement WebGL live preview canvas sharing Horizon's 20 Hald-8 LUTs, text, and shapes, plus WebCodecs MP4 export.
- [ ] Build **1-Tap Carousel → Reel** converter reusing existing carousel slide designs.

### Phase 3 — Capacitor Mobile Native Engine (Android & iOS)
- [ ] Wrap Horizon with **Capacitor** for iOS and Android App Store / Play Store distribution.
- [ ] Implement native `src/platform/video.ts` bridge (`AVFoundation` Swift plugin for iOS; AndroidX Media3 `Transformer` Kotlin plugin for Android) + native Photo/Video URI pickers.
- [ ] Add mobile **Local Posting Reminders** (OS notifications deep-linking directly into the Drop's Post Pack).

### Phase 4 — Backend, Auth, AI Capture & Auto-Publishing
- [ ] Add user authentication + cloud project/Taste Kit sync (Supabase / Netlify / Firebase backend).
- [ ] Integrate **Voice-Memo-to-Draft** transcription, **Angle-First Narrative Generators**, and **Anti-Cringe Caption Rewriter + Alt Text**.
- [ ] Integrate official **Instagram Graph API**, **TikTok Content Posting API**, and **YouTube Data API** for direct scheduled posting.
