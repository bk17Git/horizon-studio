# Horizon Studio

**Horizon Studio** (from [LightWayCo](https://lightwayco.space)) is a browser-based seamless Instagram carousel, panorama, photo collage, and image editor — installable as an offline PWA for iOS, Android, and desktop.

Live app: **https://horizon.lightwayco.space**

## Key Features

- **Seamless Carousels (1–10 Slides):** Single-frame or multi-slide canvas (`4:5`, `1:1`, `9:16`, `3:4`, `16:9`) with pan, pinch-to-zoom, smart snap guides, and quick slide jump bar.
- **Chroma Key Background Removal:** YCbCr + luminance keyer with Green/Blue/White/Black presets, custom color picker, live canvas eyedropper, tolerance, edge feathering, and spill suppression.
- **20 Film-Grade 3D LUT Filters:** Real Hald 3D LUT pixel grading (`Cinema 52`, vintage, monochrome, warm tones) plus fine optical darkroom adjustments.
- **26 Photo Collage Grid Layouts & 14 Vector Shapes:** Structured grid templates, custom frames, Polaroid captions, editorial typography, outline/dashed shapes, swipe arrows, and callout bubbles.
- **Live Swipe Simulator & High-Res Export:** Interactive Instagram carousel mockup preview plus iOS Share Sheet, individual slide JPEGs, bundled ZIP download, and continuous panorama export.
- **PWA & Privacy-Safe GA4 Analytics:** Offline service worker support, iOS/Android install banner, security headers, and SPA page/export event tracking.

## Local Development

```bash
npm install
npm run dev
```

## Build & Verification

```bash
npm test
npm run build
```

Set `VITE_GA_MEASUREMENT_ID` in Netlify Environment Variables (or `.env.production` for local production builds; see `.env.example`).
