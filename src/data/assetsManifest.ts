/**
 * SCRL Asset Manifest
 * Generated automatically from extracted Android / iOS app assets.
 * Contains typed catalogs of LUT color filters, Grid layout definitions,
 * designer Typography, and WebGPU WGSL shaders.
 */

export interface LUTAsset {
  id: string;
  filename: string;
  name: string;
  category: 'Cinematic' | 'Vintage' | 'Black & White' | 'Film' | 'Golden' | 'Travel' | 'Urban';
  description: string;
  file: string;
  previewColors: string[];
  defaultIntensity: number;
}

export interface GridTemplateAsset {
  id: string;
  filename: string;
  name: string;
  category: 'Duo' | 'Trio' | 'Quad' | 'Multi-Photo' | 'Matrix';
  description: string;
  slotCount: number;
  anchorCount: number;
  isPremium: boolean;
  isMovable: boolean;
  file: string;
}

export interface FontAsset {
  id: string;
  filename: string;
  name: string;
  family: string;
  category: 'Serif' | 'Sans-Serif' | 'Display' | 'Script' | 'Monospace';
  format: 'ttf' | 'otf';
  file: string;
}

export interface ShaderAsset {
  id: string;
  filename: string;
  file: string;
}

// ==========================================
// 1. Color Grading LUTs (20 items)
// ==========================================
export const LUTS_MANIFEST: LUTAsset[] = [
  {
    "id": "bw34",
    "filename": "BW34.png",
    "name": "B&W 34 High Contrast",
    "category": "Black & White",
    "description": "Deep blacks and sharp monochromatic highlights reminiscent of 35mm tri-X film.",
    "file": "/assets/luts/BW34.png",
    "previewColors": [
      "#121212",
      "#4a4a4a",
      "#a0a0a0",
      "#ffffff"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "bwlut",
    "filename": "bwlut.png",
    "name": "B&W Classic Neutral",
    "category": "Black & White",
    "description": "Smooth, neutral tonal transitions with balanced midtones for artistic portraits.",
    "file": "/assets/luts/bwlut.png",
    "previewColors": [
      "#1c1c1e",
      "#5a5a5e",
      "#8e8e93",
      "#f2f2f7"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "cin52",
    "filename": "cin52.png",
    "name": "Cinema 52 Teal & Orange",
    "category": "Cinematic",
    "description": "Hollywood blockbuster look featuring warm skin tones set against cool teal shadows.",
    "file": "/assets/luts/cin52.png",
    "previewColors": [
      "#0d2b38",
      "#2b6e7f",
      "#d97d43",
      "#fbe0b5"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "cin62",
    "filename": "cin62.png",
    "name": "Cinema 62 Moody Noir",
    "category": "Cinematic",
    "description": "Moody, low-key cinematic atmosphere with rich contrast and velvety darks.",
    "file": "/assets/luts/cin62.png",
    "previewColors": [
      "#14171a",
      "#2d3748",
      "#718096",
      "#cbd5e0"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "cin82",
    "filename": "cin82.png",
    "name": "Cinema 82 Atmosphere",
    "category": "Cinematic",
    "description": "Stylized cinematic color pass emphasizing cyan highlights and warm ambient illumination.",
    "file": "/assets/luts/cin82.png",
    "previewColors": [
      "#0b1d28",
      "#1f4e5b",
      "#c28d58",
      "#f1d5ad"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "cinii22",
    "filename": "cinII22.png",
    "name": "Cinema II Warm Flare",
    "category": "Cinematic",
    "description": "Subtle warm cinematic haze with lifted shadows and soft golden highlights.",
    "file": "/assets/luts/cinII22.png",
    "previewColors": [
      "#28201a",
      "#684d38",
      "#c79d6c",
      "#f5e2c8"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "cinii42",
    "filename": "cinII42.png",
    "name": "Cinema II Cool Slate",
    "category": "Cinematic",
    "description": "Modern cool Scandinavian cinema grading with muted greens and clean highlights.",
    "file": "/assets/luts/cinII42.png",
    "previewColors": [
      "#1a202c",
      "#4a5568",
      "#718096",
      "#e2e8f0"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "classic24",
    "filename": "classic24.png",
    "name": "Classic 24 Analog",
    "category": "Film",
    "description": "Everyday documentary 35mm film emulation with true-to-life colors and organic warmth.",
    "file": "/assets/luts/classic24.png",
    "previewColors": [
      "#2e241c",
      "#6f543e",
      "#b89472",
      "#eedbc9"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "edgy22",
    "filename": "edgy22.png",
    "name": "Edgy 22 Editorial",
    "category": "Urban",
    "description": "Sharp urban editorial look with boosted clarity, punchy blacks, and vivid accents.",
    "file": "/assets/luts/edgy22.png",
    "previewColors": [
      "#111111",
      "#3d3d3d",
      "#ff5722",
      "#f5f5f5"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "edgy32",
    "filename": "edgy32.png",
    "name": "Edgy 32 Muted Grunge",
    "category": "Urban",
    "description": "Desaturated street-style look with lifted black floor and textured midrange tones.",
    "file": "/assets/luts/edgy32.png",
    "previewColors": [
      "#24292e",
      "#4f5b66",
      "#8795a1",
      "#e4e7eb"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "edgy62",
    "filename": "edgy62.png",
    "name": "Edgy 62 Deep Shadow",
    "category": "Urban",
    "description": "Dramatic high-impact urban contrast suited for architecture and streetwear.",
    "file": "/assets/luts/edgy62.png",
    "previewColors": [
      "#0a0a0a",
      "#2c3e50",
      "#7f8c8d",
      "#ecf0f1"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "film13",
    "filename": "film13.png",
    "name": "Film 13 Vintage Stock",
    "category": "Film",
    "description": "Nostalgic color negative film emulation with pastel greens and warm paper highlights.",
    "file": "/assets/luts/film13.png",
    "previewColors": [
      "#23302b",
      "#4e6b5d",
      "#a8bfa8",
      "#faebd7"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "gold4",
    "filename": "gold4.png",
    "name": "Golden Hour 4 Warmth",
    "category": "Golden",
    "description": "Golden hour sunlight glow with enhanced reds, amber, and honey-toned highlights.",
    "file": "/assets/luts/gold4.png",
    "previewColors": [
      "#3b1e08",
      "#8b4513",
      "#d97706",
      "#fef3c7"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "gold5",
    "filename": "gold5.png",
    "name": "Golden Hour 5 Amber",
    "category": "Golden",
    "description": "Soft sunset radiance with radiant skin tones and gentle lens flare warmth.",
    "file": "/assets/luts/gold5.png",
    "previewColors": [
      "#311b0b",
      "#7c3aed",
      "#f59e0b",
      "#fffbeb"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "retro4",
    "filename": "retro4.png",
    "name": "Retro 70s Magazine",
    "category": "Vintage",
    "description": "Warm vintage tones inspired by 1970s print editorial and faded magazine pages.",
    "file": "/assets/luts/retro4.png",
    "previewColors": [
      "#3e2723",
      "#8d6e63",
      "#d7ccc8",
      "#fff8e1"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "travel142",
    "filename": "travel142.png",
    "name": "Travel Breeze 142",
    "category": "Travel",
    "description": "Vibrant ocean blues, vivid turquoise waters, and lush tropical greenery.",
    "file": "/assets/luts/travel142.png",
    "previewColors": [
      "#004d40",
      "#00897b",
      "#4db6ac",
      "#e0f2f1"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "travel143",
    "filename": "travel143.png",
    "name": "Travel Wanderlust 143",
    "category": "Travel",
    "description": "Warm terracotta earth tones, desert sand dunes, and sun-washed Mediterranean vibes.",
    "file": "/assets/luts/travel143.png",
    "previewColors": [
      "#4a2511",
      "#9c4221",
      "#e07a5f",
      "#f4f1de"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "travel144",
    "filename": "travel144.png",
    "name": "Travel Vista 144",
    "category": "Travel",
    "description": "Crisp mountain daylight with vivid skies, natural foliage, and clean whites.",
    "file": "/assets/luts/travel144.png",
    "previewColors": [
      "#1e3a5f",
      "#3b82f6",
      "#10b981",
      "#f0fdf4"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "vin102",
    "filename": "vin102.png",
    "name": "Vintage Sepia 102",
    "category": "Vintage",
    "description": "Muted historical wash with gentle sepia staining and delicate faded edges.",
    "file": "/assets/luts/vin102.png",
    "previewColors": [
      "#382923",
      "#705335",
      "#b89b72",
      "#ede0d4"
    ],
    "defaultIntensity": 0.85
  },
  {
    "id": "vintage22",
    "filename": "vintage22.png",
    "name": "Vintage Kodachrome 22",
    "category": "Vintage",
    "description": "Iconic saturated retro color palette with warm vermilion and rich shadows.",
    "file": "/assets/luts/vintage22.png",
    "previewColors": [
      "#2b1810",
      "#b91c1c",
      "#d97706",
      "#fef2f2"
    ],
    "defaultIntensity": 0.85
  }
];

// ==========================================
// 2. Grid Layout Templates (26 templates)
// ==========================================
export const GRIDS_MANIFEST: GridTemplateAsset[] = [
  {
    "id": "2-slots-horizontal",
    "filename": "grid-json-2-slots-horizontal.json",
    "name": "2 Slot Horizontal",
    "category": "Duo",
    "description": "2 side-by-side vertical columns",
    "slotCount": 2,
    "anchorCount": 1,
    "isPremium": false,
    "isMovable": false,
    "file": "/assets/grids/grid-json-2-slots-horizontal.json"
  },
  {
    "id": "2-slots-vertical",
    "filename": "grid-json-2-slots-vertical.json",
    "name": "2 Slot Vertical",
    "category": "Duo",
    "description": "2 stacked horizontal rows",
    "slotCount": 2,
    "anchorCount": 1,
    "isPremium": false,
    "isMovable": false,
    "file": "/assets/grids/grid-json-2-slots-vertical.json"
  },
  {
    "id": "3-slots-2-to-bottom",
    "filename": "grid-json-3-slots-2-to-bottom.json",
    "name": "3 Slot 2 To Bottom",
    "category": "Trio",
    "description": "Hero top photo with 2 split bottom photos",
    "slotCount": 3,
    "anchorCount": 2,
    "isPremium": false,
    "isMovable": false,
    "file": "/assets/grids/grid-json-3-slots-2-to-bottom.json"
  },
  {
    "id": "3-slots-2-to-left",
    "filename": "grid-json-3-slots-2-to-left.json",
    "name": "3 Slot 2 To Left",
    "category": "Trio",
    "description": "2 stacked left photos with wide right hero photo",
    "slotCount": 3,
    "anchorCount": 2,
    "isPremium": false,
    "isMovable": false,
    "file": "/assets/grids/grid-json-3-slots-2-to-left.json"
  },
  {
    "id": "3-slots-2-to-right",
    "filename": "grid-json-3-slots-2-to-right.json",
    "name": "3 Slot 2 To Right",
    "category": "Trio",
    "description": "Wide left hero photo with 2 stacked right photos",
    "slotCount": 3,
    "anchorCount": 2,
    "isPremium": false,
    "isMovable": false,
    "file": "/assets/grids/grid-json-3-slots-2-to-right.json"
  },
  {
    "id": "3-slots-2-to-top",
    "filename": "grid-json-3-slots-2-to-top.json",
    "name": "3 Slot 2 To Top",
    "category": "Trio",
    "description": "2 split top photos with hero bottom photo",
    "slotCount": 3,
    "anchorCount": 2,
    "isPremium": false,
    "isMovable": false,
    "file": "/assets/grids/grid-json-3-slots-2-to-top.json"
  },
  {
    "id": "3-slots-horizontal",
    "filename": "grid-json-3-slots-horizontal.json",
    "name": "3 Slot Horizontal",
    "category": "Trio",
    "description": "3 side-by-side vertical columns",
    "slotCount": 3,
    "anchorCount": 2,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-3-slots-horizontal.json"
  },
  {
    "id": "3-slots-vertical",
    "filename": "grid-json-3-slots-vertical.json",
    "name": "3 Slot Vertical",
    "category": "Trio",
    "description": "3 stacked horizontal rows",
    "slotCount": 3,
    "anchorCount": 2,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-3-slots-vertical.json"
  },
  {
    "id": "4-slots-2-by-2-horizontal-adjust",
    "filename": "grid-json-4-slots-2-by-2-horizontal-adjust.json",
    "name": "4 Slot 2 By 2 (Horizontal Custom)",
    "category": "Quad",
    "description": "Classic 2x2 symmetrical quad grid",
    "slotCount": 4,
    "anchorCount": 3,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-4-slots-2-by-2-horizontal-adjust.json"
  },
  {
    "id": "4-slots-2-by-2-vertical-adjust",
    "filename": "grid-json-4-slots-2-by-2-vertical-adjust.json",
    "name": "4 Slot 2 By 2 (Vertical Custom)",
    "category": "Quad",
    "description": "Classic 2x2 symmetrical quad grid",
    "slotCount": 4,
    "anchorCount": 3,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-4-slots-2-by-2-vertical-adjust.json"
  },
  {
    "id": "4-slots-2-by-2",
    "filename": "grid-json-4-slots-2-by-2.json",
    "name": "4 Slot 2 By 2",
    "category": "Quad",
    "description": "Classic 2x2 symmetrical quad grid",
    "slotCount": 4,
    "anchorCount": 3,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-4-slots-2-by-2.json"
  },
  {
    "id": "4-slots-3-to-bottom",
    "filename": "grid-json-4-slots-3-to-bottom.json",
    "name": "4 Slot 3 To Bottom",
    "category": "Quad",
    "description": "Top hero photo with 3 vertical bottom columns",
    "slotCount": 4,
    "anchorCount": 3,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-4-slots-3-to-bottom.json"
  },
  {
    "id": "4-slots-3-to-left",
    "filename": "grid-json-4-slots-3-to-left.json",
    "name": "4 Slot 3 To Left",
    "category": "Quad",
    "description": "3 stacked left photos with large right hero",
    "slotCount": 4,
    "anchorCount": 3,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-4-slots-3-to-left.json"
  },
  {
    "id": "4-slots-3-to-right",
    "filename": "grid-json-4-slots-3-to-right.json",
    "name": "4 Slot 3 To Right",
    "category": "Quad",
    "description": "Large left hero with 3 stacked right photos",
    "slotCount": 4,
    "anchorCount": 3,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-4-slots-3-to-right.json"
  },
  {
    "id": "4-slots-3-to-top",
    "filename": "grid-json-4-slots-3-to-top.json",
    "name": "4 Slot 3 To Top",
    "category": "Quad",
    "description": "3 vertical top columns with bottom hero photo",
    "slotCount": 4,
    "anchorCount": 3,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-4-slots-3-to-top.json"
  },
  {
    "id": "4-slots-horizontal",
    "filename": "grid-json-4-slots-horizontal.json",
    "name": "4 Slot Horizontal",
    "category": "Quad",
    "description": "4 side-by-side vertical columns",
    "slotCount": 4,
    "anchorCount": 3,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-4-slots-horizontal.json"
  },
  {
    "id": "4-slots-vertical",
    "filename": "grid-json-4-slots-vertical.json",
    "name": "4 Slot Vertical",
    "category": "Quad",
    "description": "4 stacked horizontal rows",
    "slotCount": 4,
    "anchorCount": 3,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-4-slots-vertical.json"
  },
  {
    "id": "5-slots-2-to-top-3-to-bottom",
    "filename": "grid-json-5-slots-2-to-top-3-to-bottom.json",
    "name": "5 Slot 2 To Top 3 To Bottom",
    "category": "Multi-Photo",
    "description": "2 split top photos with hero bottom photo",
    "slotCount": 5,
    "anchorCount": 4,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-5-slots-2-to-top-3-to-bottom.json"
  },
  {
    "id": "5-slots-horizontal",
    "filename": "grid-json-5-slots-horizontal.json",
    "name": "5 Slot Horizontal",
    "category": "Multi-Photo",
    "description": "5 side-by-side vertical columns",
    "slotCount": 5,
    "anchorCount": 4,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-5-slots-horizontal.json"
  },
  {
    "id": "5-slots-vertical",
    "filename": "grid-json-5-slots-vertical.json",
    "name": "5 Slot Vertical",
    "category": "Multi-Photo",
    "description": "5 stacked horizontal rows",
    "slotCount": 5,
    "anchorCount": 4,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-5-slots-vertical.json"
  },
  {
    "id": "6-slots-2-by-3",
    "filename": "grid-json-6-slots-2-by-3.json",
    "name": "6 Slot 2 By 3",
    "category": "Multi-Photo",
    "description": "6 photos in 2 rows by 3 columns",
    "slotCount": 6,
    "anchorCount": 5,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-6-slots-2-by-3.json"
  },
  {
    "id": "6-slots-2-by-4",
    "filename": "grid-json-6-slots-2-by-4.json",
    "name": "6 Slot 2 By 4",
    "category": "Multi-Photo",
    "description": "8 photos in 2 rows by 4 columns",
    "slotCount": 8,
    "anchorCount": 7,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-6-slots-2-by-4.json"
  },
  {
    "id": "6-slots-3-by-2",
    "filename": "grid-json-6-slots-3-by-2.json",
    "name": "6 Slot 3 By 2",
    "category": "Multi-Photo",
    "description": "6 photos in 3 rows by 2 columns",
    "slotCount": 6,
    "anchorCount": 5,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-6-slots-3-by-2.json"
  },
  {
    "id": "6-slots-4-by-2",
    "filename": "grid-json-6-slots-4-by-2.json",
    "name": "6 Slot 4 By 2",
    "category": "Multi-Photo",
    "description": "8 photos in 4 rows by 2 columns",
    "slotCount": 8,
    "anchorCount": 7,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-6-slots-4-by-2.json"
  },
  {
    "id": "9-slots-3-by-3",
    "filename": "grid-json-9-slots-3-by-3.json",
    "name": "9 Slot 3 By 3",
    "category": "Matrix",
    "description": "3x3 balanced Instagram style collage matrix",
    "slotCount": 9,
    "anchorCount": 8,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-9-slots-3-by-3.json"
  },
  {
    "id": "16-slots-4-by-4",
    "filename": "grid-json-sixteen-slots-4-by-4.json",
    "name": "16 Slot 4 By 4",
    "category": "Matrix",
    "description": "4x4 multi-photo panoramic contact sheet",
    "slotCount": 16,
    "anchorCount": 15,
    "isPremium": true,
    "isMovable": false,
    "file": "/assets/grids/grid-json-sixteen-slots-4-by-4.json"
  }
];

// ==========================================
// 3. Shaders (16 WGSL shaders)
// ==========================================
export const SHADERS_MANIFEST: ShaderAsset[] = [
  {
    "id": "adjustments.color_controls",
    "filename": "adjustments.color_controls.wgsl",
    "file": "/assets/shaders/adjustments.color_controls.wgsl"
  },
  {
    "id": "adjustments.color_matrix",
    "filename": "adjustments.color_matrix.wgsl",
    "file": "/assets/shaders/adjustments.color_matrix.wgsl"
  },
  {
    "id": "adjustments.grain",
    "filename": "adjustments.grain.wgsl",
    "file": "/assets/shaders/adjustments.grain.wgsl"
  },
  {
    "id": "adjustments.highlights",
    "filename": "adjustments.highlights.wgsl",
    "file": "/assets/shaders/adjustments.highlights.wgsl"
  },
  {
    "id": "adjustments.shadows",
    "filename": "adjustments.shadows.wgsl",
    "file": "/assets/shaders/adjustments.shadows.wgsl"
  },
  {
    "id": "adjustments.vibrance",
    "filename": "adjustments.vibrance.wgsl",
    "file": "/assets/shaders/adjustments.vibrance.wgsl"
  },
  {
    "id": "blur.narrow",
    "filename": "blur.narrow.wgsl",
    "file": "/assets/shaders/blur.narrow.wgsl"
  },
  {
    "id": "blur.reduce",
    "filename": "blur.reduce.wgsl",
    "file": "/assets/shaders/blur.reduce.wgsl"
  },
  {
    "id": "blur.rotate",
    "filename": "blur.rotate.wgsl",
    "file": "/assets/shaders/blur.rotate.wgsl"
  },
  {
    "id": "blur.upsample_rotate_back",
    "filename": "blur.upsample_rotate_back.wgsl",
    "file": "/assets/shaders/blur.upsample_rotate_back.wgsl"
  },
  {
    "id": "borders.border_generate",
    "filename": "borders.border_generate.wgsl",
    "file": "/assets/shaders/borders.border_generate.wgsl"
  },
  {
    "id": "borders.jfa_seed",
    "filename": "borders.jfa_seed.wgsl",
    "file": "/assets/shaders/borders.jfa_seed.wgsl"
  },
  {
    "id": "borders.jfa_step",
    "filename": "borders.jfa_step.wgsl",
    "file": "/assets/shaders/borders.jfa_step.wgsl"
  },
  {
    "id": "conversions.to_rgba8",
    "filename": "conversions.to_rgba8.wgsl",
    "file": "/assets/shaders/conversions.to_rgba8.wgsl"
  },
  {
    "id": "lut.lut_map",
    "filename": "lut.lut_map.wgsl",
    "file": "/assets/shaders/lut.lut_map.wgsl"
  },
  {
    "id": "sharpen.sharpen",
    "filename": "sharpen.sharpen.wgsl",
    "file": "/assets/shaders/sharpen.sharpen.wgsl"
  }
];

// ==========================================
// 4. Designer Fonts (180 typography assets)
// ==========================================
export const FONTS_MANIFEST: FontAsset[] = [
  {
    "id": "abrilfatface_regular",
    "filename": "abrilfatface_regular.otf",
    "name": "Abrilfatface Regular",
    "family": "Abrilfatface",
    "category": "Sans-Serif",
    "format": "otf",
    "file": "/assets/fonts/abrilfatface_regular.otf"
  },
  {
    "id": "alfaslabone_regular",
    "filename": "alfaslabone_regular.ttf",
    "name": "Alfaslabone Regular",
    "family": "Alfaslabone",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/alfaslabone_regular.ttf"
  },
  {
    "id": "amaticsc_bold",
    "filename": "amaticsc_bold.ttf",
    "name": "Amaticsc Bold",
    "family": "Amaticsc",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/amaticsc_bold.ttf"
  },
  {
    "id": "amaticsc_regular",
    "filename": "amaticsc_regular.ttf",
    "name": "Amaticsc Regular",
    "family": "Amaticsc",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/amaticsc_regular.ttf"
  },
  {
    "id": "americanfavorite",
    "filename": "americanfavorite.ttf",
    "name": "Americanfavorite",
    "family": "Americanfavorite",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/americanfavorite.ttf"
  },
  {
    "id": "anthem",
    "filename": "anthem.otf",
    "name": "Anthem",
    "family": "Anthem",
    "category": "Sans-Serif",
    "format": "otf",
    "file": "/assets/fonts/anthem.otf"
  },
  {
    "id": "architectsdaughter_regular",
    "filename": "architectsdaughter_regular.ttf",
    "name": "Architectsdaughter Regular",
    "family": "Architectsdaughter",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/architectsdaughter_regular.ttf"
  },
  {
    "id": "archive_have_a_great_day",
    "filename": "archive_have_a_great_day.ttf",
    "name": "Archive Have A Great Day",
    "family": "Archive",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/archive_have_a_great_day.ttf"
  },
  {
    "id": "bacasimeantique_regular",
    "filename": "bacasimeantique_regular.ttf",
    "name": "Bacasimeantique Regular",
    "family": "Bacasimeantique",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/bacasimeantique_regular.ttf"
  },
  {
    "id": "balder",
    "filename": "balder.ttf",
    "name": "Balder",
    "family": "Balder",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/balder.ttf"
  },
  {
    "id": "barcelona",
    "filename": "barcelona.ttf",
    "name": "Barcelona",
    "family": "Barcelona",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/barcelona.ttf"
  },
  {
    "id": "bbhbartle_regular",
    "filename": "bbhbartle_regular.ttf",
    "name": "Bbhbartle Regular",
    "family": "Bbhbartle",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/bbhbartle_regular.ttf"
  },
  {
    "id": "bebasneue_regular",
    "filename": "bebasneue_regular.ttf",
    "name": "Bebasneue Regular",
    "family": "Bebasneue",
    "category": "Display",
    "format": "ttf",
    "file": "/assets/fonts/bebasneue_regular.ttf"
  },
  {
    "id": "besley_italic_wght",
    "filename": "besley_italic_wght.ttf",
    "name": "Besley Italic Wght",
    "family": "Besley",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/besley_italic_wght.ttf"
  },
  {
    "id": "besley_wght",
    "filename": "besley_wght.ttf",
    "name": "Besley Wght",
    "family": "Besley",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/besley_wght.ttf"
  },
  {
    "id": "bitter_italic_wght",
    "filename": "bitter_italic_wght.ttf",
    "name": "Bitter Italic Wght",
    "family": "Bitter",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/bitter_italic_wght.ttf"
  },
  {
    "id": "bitter_wght",
    "filename": "bitter_wght.ttf",
    "name": "Bitter Wght",
    "family": "Bitter",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/bitter_wght.ttf"
  },
  {
    "id": "blackopsone_regular",
    "filename": "blackopsone_regular.ttf",
    "name": "Blackopsone Regular",
    "family": "Blackopsone",
    "category": "Display",
    "format": "ttf",
    "file": "/assets/fonts/blackopsone_regular.ttf"
  },
  {
    "id": "bodonimoda_italic_opsz_wght",
    "filename": "bodonimoda_italic_opsz_wght.ttf",
    "name": "Bodonimoda Italic Opsz Wght",
    "family": "Bodonimoda",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/bodonimoda_italic_opsz_wght.ttf"
  },
  {
    "id": "bodonimoda_opsz_wght",
    "filename": "bodonimoda_opsz_wght.ttf",
    "name": "Bodonimoda Opsz Wght",
    "family": "Bodonimoda",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/bodonimoda_opsz_wght.ttf"
  },
  {
    "id": "bradley_aesthetik",
    "filename": "bradley_aesthetik.ttf",
    "name": "Bradley Aesthetik",
    "family": "Bradley",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/bradley_aesthetik.ttf"
  },
  {
    "id": "brown_sugar",
    "filename": "brown_sugar.ttf",
    "name": "Brown Sugar",
    "family": "Brown",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/brown_sugar.ttf"
  },
  {
    "id": "brushscript",
    "filename": "brushscript.otf",
    "name": "Brushscript",
    "family": "Brushscript",
    "category": "Script",
    "format": "otf",
    "file": "/assets/fonts/brushscript.otf"
  },
  {
    "id": "caveat_wght",
    "filename": "caveat_wght.ttf",
    "name": "Caveat Wght",
    "family": "Caveat",
    "category": "Script",
    "format": "ttf",
    "file": "/assets/fonts/caveat_wght.ttf"
  },
  {
    "id": "cheque_regular",
    "filename": "cheque_regular.ttf",
    "name": "Cheque Regular",
    "family": "Cheque",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/cheque_regular.ttf"
  },
  {
    "id": "chomsky",
    "filename": "chomsky.otf",
    "name": "Chomsky",
    "family": "Chomsky",
    "category": "Display",
    "format": "otf",
    "file": "/assets/fonts/chomsky.otf"
  },
  {
    "id": "chunkfive",
    "filename": "chunkfive.otf",
    "name": "Chunkfive",
    "family": "Chunkfive",
    "category": "Display",
    "format": "otf",
    "file": "/assets/fonts/chunkfive.otf"
  },
  {
    "id": "classical_diary",
    "filename": "classical_diary.ttf",
    "name": "Classical Diary",
    "family": "Classical",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/classical_diary.ttf"
  },
  {
    "id": "collathives",
    "filename": "collathives.ttf",
    "name": "Collathives",
    "family": "Collathives",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/collathives.ttf"
  },
  {
    "id": "contrailone_regular",
    "filename": "contrailone_regular.ttf",
    "name": "Contrailone Regular",
    "family": "Contrailone",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/contrailone_regular.ttf"
  },
  {
    "id": "cormorant_italic_wght",
    "filename": "cormorant_italic_wght.ttf",
    "name": "Cormorant Italic Wght",
    "family": "Cormorant",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/cormorant_italic_wght.ttf"
  },
  {
    "id": "cormorant_wght",
    "filename": "cormorant_wght.ttf",
    "name": "Cormorant Wght",
    "family": "Cormorant",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/cormorant_wght.ttf"
  },
  {
    "id": "courier",
    "filename": "courier.otf",
    "name": "Courier",
    "family": "Courier",
    "category": "Monospace",
    "format": "otf",
    "file": "/assets/fonts/courier.otf"
  },
  {
    "id": "courierprime_bold",
    "filename": "courierprime_bold.ttf",
    "name": "Courierprime Bold",
    "family": "Courierprime",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/courierprime_bold.ttf"
  },
  {
    "id": "courierprime_bolditalic",
    "filename": "courierprime_bolditalic.ttf",
    "name": "Courierprime Bolditalic",
    "family": "Courierprime",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/courierprime_bolditalic.ttf"
  },
  {
    "id": "courierprime_italic",
    "filename": "courierprime_italic.ttf",
    "name": "Courierprime Italic",
    "family": "Courierprime",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/courierprime_italic.ttf"
  },
  {
    "id": "courierprime_regular",
    "filename": "courierprime_regular.ttf",
    "name": "Courierprime Regular",
    "family": "Courierprime",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/courierprime_regular.ttf"
  },
  {
    "id": "crayon_cronest",
    "filename": "crayon_cronest.ttf",
    "name": "Crayon Cronest",
    "family": "Crayon",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/crayon_cronest.ttf"
  },
  {
    "id": "crimsontext_bold",
    "filename": "crimsontext_bold.ttf",
    "name": "Crimsontext Bold",
    "family": "Crimsontext",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/crimsontext_bold.ttf"
  },
  {
    "id": "crimsontext_bolditalic",
    "filename": "crimsontext_bolditalic.ttf",
    "name": "Crimsontext Bolditalic",
    "family": "Crimsontext",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/crimsontext_bolditalic.ttf"
  },
  {
    "id": "crimsontext_italic",
    "filename": "crimsontext_italic.ttf",
    "name": "Crimsontext Italic",
    "family": "Crimsontext",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/crimsontext_italic.ttf"
  },
  {
    "id": "crimsontext_regular",
    "filename": "crimsontext_regular.ttf",
    "name": "Crimsontext Regular",
    "family": "Crimsontext",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/crimsontext_regular.ttf"
  },
  {
    "id": "crimsontext_semibold",
    "filename": "crimsontext_semibold.ttf",
    "name": "Crimsontext Semibold",
    "family": "Crimsontext",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/crimsontext_semibold.ttf"
  },
  {
    "id": "crimsontext_semibolditalic",
    "filename": "crimsontext_semibolditalic.ttf",
    "name": "Crimsontext Semibolditalic",
    "family": "Crimsontext",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/crimsontext_semibolditalic.ttf"
  },
  {
    "id": "daily_flashback",
    "filename": "daily_flashback.ttf",
    "name": "Daily Flashback",
    "family": "Daily",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/daily_flashback.ttf"
  },
  {
    "id": "dancingscript_wght",
    "filename": "dancingscript_wght.ttf",
    "name": "Dancingscript Wght",
    "family": "Dancingscript",
    "category": "Script",
    "format": "ttf",
    "file": "/assets/fonts/dancingscript_wght.ttf"
  },
  {
    "id": "digital_7_mono",
    "filename": "digital_7_mono.ttf",
    "name": "Digital 7 Mono",
    "family": "Digital",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/digital_7_mono.ttf"
  },
  {
    "id": "dmmono_italic",
    "filename": "dmmono_italic.ttf",
    "name": "Dmmono Italic",
    "family": "Dmmono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/dmmono_italic.ttf"
  },
  {
    "id": "dmmono_light",
    "filename": "dmmono_light.ttf",
    "name": "Dmmono Light",
    "family": "Dmmono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/dmmono_light.ttf"
  },
  {
    "id": "dmmono_lightitalic",
    "filename": "dmmono_lightitalic.ttf",
    "name": "Dmmono Lightitalic",
    "family": "Dmmono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/dmmono_lightitalic.ttf"
  },
  {
    "id": "dmmono_medium",
    "filename": "dmmono_medium.ttf",
    "name": "Dmmono Medium",
    "family": "Dmmono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/dmmono_medium.ttf"
  },
  {
    "id": "dmmono_mediumitalic",
    "filename": "dmmono_mediumitalic.ttf",
    "name": "Dmmono Mediumitalic",
    "family": "Dmmono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/dmmono_mediumitalic.ttf"
  },
  {
    "id": "dmmono_regular",
    "filename": "dmmono_regular.ttf",
    "name": "Dmmono Regular",
    "family": "Dmmono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/dmmono_regular.ttf"
  },
  {
    "id": "dmsans_italic_opsz_wght",
    "filename": "dmsans_italic_opsz_wght.ttf",
    "name": "Dmsans Italic Opsz Wght",
    "family": "Dmsans",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/dmsans_italic_opsz_wght.ttf"
  },
  {
    "id": "dmsans_opsz_wght",
    "filename": "dmsans_opsz_wght.ttf",
    "name": "Dmsans Opsz Wght",
    "family": "Dmsans",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/dmsans_opsz_wght.ttf"
  },
  {
    "id": "dmseriftext_italic",
    "filename": "dmseriftext_italic.ttf",
    "name": "Dmseriftext Italic",
    "family": "Dmseriftext",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/dmseriftext_italic.ttf"
  },
  {
    "id": "dmseriftext_regular",
    "filename": "dmseriftext_regular.ttf",
    "name": "Dmseriftext Regular",
    "family": "Dmseriftext",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/dmseriftext_regular.ttf"
  },
  {
    "id": "dukecharming",
    "filename": "dukecharming.ttf",
    "name": "Dukecharming",
    "family": "Dukecharming",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/dukecharming.ttf"
  },
  {
    "id": "ed_bienova",
    "filename": "ed_bienova.ttf",
    "name": "Ed Bienova",
    "family": "Ed",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/ed_bienova.ttf"
  },
  {
    "id": "elephant_outline",
    "filename": "elephant_outline.otf",
    "name": "Elephant Outline",
    "family": "Elephant",
    "category": "Sans-Serif",
    "format": "otf",
    "file": "/assets/fonts/elephant_outline.otf"
  },
  {
    "id": "elopement_silently",
    "filename": "elopement_silently.ttf",
    "name": "Elopement Silently",
    "family": "Elopement",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/elopement_silently.ttf"
  },
  {
    "id": "fearlessly_authentic",
    "filename": "fearlessly_authentic.ttf",
    "name": "Fearlessly Authentic",
    "family": "Fearlessly",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/fearlessly_authentic.ttf"
  },
  {
    "id": "fluro",
    "filename": "fluro.ttf",
    "name": "Fluro",
    "family": "Fluro",
    "category": "Display",
    "format": "ttf",
    "file": "/assets/fonts/fluro.ttf"
  },
  {
    "id": "gathrima",
    "filename": "gathrima.ttf",
    "name": "Gathrima",
    "family": "Gathrima",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/gathrima.ttf"
  },
  {
    "id": "gochihand_regular",
    "filename": "gochihand_regular.ttf",
    "name": "Gochihand Regular",
    "family": "Gochihand",
    "category": "Script",
    "format": "ttf",
    "file": "/assets/fonts/gochihand_regular.ttf"
  },
  {
    "id": "gramers",
    "filename": "gramers.ttf",
    "name": "Gramers",
    "family": "Gramers",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/gramers.ttf"
  },
  {
    "id": "handlee_regular",
    "filename": "handlee_regular.ttf",
    "name": "Handlee Regular",
    "family": "Handlee",
    "category": "Script",
    "format": "ttf",
    "file": "/assets/fonts/handlee_regular.ttf"
  },
  {
    "id": "helveticaneueltstd_bdou",
    "filename": "helveticaneueltstd_bdou.otf",
    "name": "Helveticaneueltstd Bdou",
    "family": "Helveticaneueltstd",
    "category": "Sans-Serif",
    "format": "otf",
    "file": "/assets/fonts/helveticaneueltstd_bdou.otf"
  },
  {
    "id": "helveticaworld_regular",
    "filename": "helveticaworld_regular.ttf",
    "name": "Helveticaworld Regular",
    "family": "Helveticaworld",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/helveticaworld_regular.ttf"
  },
  {
    "id": "homemadeapple_regular",
    "filename": "homemadeapple_regular.ttf",
    "name": "Homemadeapple Regular",
    "family": "Homemadeapple",
    "category": "Script",
    "format": "ttf",
    "file": "/assets/fonts/homemadeapple_regular.ttf"
  },
  {
    "id": "indieflower_regular",
    "filename": "indieflower_regular.ttf",
    "name": "Indieflower Regular",
    "family": "Indieflower",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/indieflower_regular.ttf"
  },
  {
    "id": "instrumentsans_italic_wdth_wght",
    "filename": "instrumentsans_italic_wdth_wght.ttf",
    "name": "Instrumentsans Italic Wdth Wght",
    "family": "Instrumentsans",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/instrumentsans_italic_wdth_wght.ttf"
  },
  {
    "id": "instrumentsans_wdth_wght",
    "filename": "instrumentsans_wdth_wght.ttf",
    "name": "Instrumentsans Wdth Wght",
    "family": "Instrumentsans",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/instrumentsans_wdth_wght.ttf"
  },
  {
    "id": "instrumentserif_italic",
    "filename": "instrumentserif_italic.ttf",
    "name": "Instrumentserif Italic",
    "family": "Instrumentserif",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/instrumentserif_italic.ttf"
  },
  {
    "id": "instrumentserif_regular",
    "filename": "instrumentserif_regular.ttf",
    "name": "Instrumentserif Regular",
    "family": "Instrumentserif",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/instrumentserif_regular.ttf"
  },
  {
    "id": "inter",
    "filename": "inter.ttf",
    "name": "Inter",
    "family": "Inter",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/inter.ttf"
  },
  {
    "id": "inter_italic_opsz_wght",
    "filename": "inter_italic_opsz_wght.ttf",
    "name": "Inter Italic Opsz Wght",
    "family": "Inter",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/inter_italic_opsz_wght.ttf"
  },
  {
    "id": "inter_opsz_wght",
    "filename": "inter_opsz_wght.ttf",
    "name": "Inter Opsz Wght",
    "family": "Inter",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/inter_opsz_wght.ttf"
  },
  {
    "id": "jockeyone_regular",
    "filename": "jockeyone_regular.ttf",
    "name": "Jockeyone Regular",
    "family": "Jockeyone",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/jockeyone_regular.ttf"
  },
  {
    "id": "journey",
    "filename": "journey.ttf",
    "name": "Journey",
    "family": "Journey",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/journey.ttf"
  },
  {
    "id": "katrine",
    "filename": "katrine.ttf",
    "name": "Katrine",
    "family": "Katrine",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/katrine.ttf"
  },
  {
    "id": "kenao",
    "filename": "kenao.ttf",
    "name": "Kenao",
    "family": "Kenao",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/kenao.ttf"
  },
  {
    "id": "lavanda",
    "filename": "lavanda.ttf",
    "name": "Lavanda",
    "family": "Lavanda",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/lavanda.ttf"
  },
  {
    "id": "laviosar",
    "filename": "laviosar.ttf",
    "name": "Laviosar",
    "family": "Laviosar",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/laviosar.ttf"
  },
  {
    "id": "leaguespartan_wght",
    "filename": "leaguespartan_wght.ttf",
    "name": "Leaguespartan Wght",
    "family": "Leaguespartan",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/leaguespartan_wght.ttf"
  },
  {
    "id": "lemon_tuesday",
    "filename": "lemon_tuesday.otf",
    "name": "Lemon Tuesday",
    "family": "Lemon",
    "category": "Sans-Serif",
    "format": "otf",
    "file": "/assets/fonts/lemon_tuesday.otf"
  },
  {
    "id": "librebaskerville_italic_wght",
    "filename": "librebaskerville_italic_wght.ttf",
    "name": "Librebaskerville Italic Wght",
    "family": "Librebaskerville",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/librebaskerville_italic_wght.ttf"
  },
  {
    "id": "librebaskerville_wght",
    "filename": "librebaskerville_wght.ttf",
    "name": "Librebaskerville Wght",
    "family": "Librebaskerville",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/librebaskerville_wght.ttf"
  },
  {
    "id": "lora_italic_wght",
    "filename": "lora_italic_wght.ttf",
    "name": "Lora Italic Wght",
    "family": "Lora",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/lora_italic_wght.ttf"
  },
  {
    "id": "lora_wght",
    "filename": "lora_wght.ttf",
    "name": "Lora Wght",
    "family": "Lora",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/lora_wght.ttf"
  },
  {
    "id": "los_angeles",
    "filename": "los_angeles.ttf",
    "name": "Los Angeles",
    "family": "Los",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/los_angeles.ttf"
  },
  {
    "id": "madison",
    "filename": "madison.ttf",
    "name": "Madison",
    "family": "Madison",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/madison.ttf"
  },
  {
    "id": "manrope_wght",
    "filename": "manrope_wght.ttf",
    "name": "Manrope Wght",
    "family": "Manrope",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/manrope_wght.ttf"
  },
  {
    "id": "margin",
    "filename": "margin.ttf",
    "name": "Margin",
    "family": "Margin",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/margin.ttf"
  },
  {
    "id": "megan_display",
    "filename": "megan_display.ttf",
    "name": "Megan Display",
    "family": "Megan",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/megan_display.ttf"
  },
  {
    "id": "memories_awesome_ways",
    "filename": "memories_awesome_ways.ttf",
    "name": "Memories Awesome Ways",
    "family": "Memories",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/memories_awesome_ways.ttf"
  },
  {
    "id": "message_ray_harts",
    "filename": "message_ray_harts.ttf",
    "name": "Message Ray Harts",
    "family": "Message",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/message_ray_harts.ttf"
  },
  {
    "id": "more_dreams",
    "filename": "more_dreams.ttf",
    "name": "More Dreams",
    "family": "More",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/more_dreams.ttf"
  },
  {
    "id": "mynerve_regular",
    "filename": "mynerve_regular.ttf",
    "name": "Mynerve Regular",
    "family": "Mynerve",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/mynerve_regular.ttf"
  },
  {
    "id": "nighty",
    "filename": "nighty.ttf",
    "name": "Nighty",
    "family": "Nighty",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/nighty.ttf"
  },
  {
    "id": "norway",
    "filename": "norway.ttf",
    "name": "Norway",
    "family": "Norway",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/norway.ttf"
  },
  {
    "id": "nothingyoucoulddo",
    "filename": "nothingyoucoulddo.ttf",
    "name": "Nothingyoucoulddo",
    "family": "Nothingyoucoulddo",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/nothingyoucoulddo.ttf"
  },
  {
    "id": "november_gradiattes",
    "filename": "november_gradiattes.ttf",
    "name": "November Gradiattes",
    "family": "November",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/november_gradiattes.ttf"
  },
  {
    "id": "optimistic_vf",
    "filename": "optimistic_vf.ttf",
    "name": "Optimistic Vf",
    "family": "Optimistic",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/optimistic_vf.ttf"
  },
  {
    "id": "ostrich_regular",
    "filename": "ostrich_regular.ttf",
    "name": "Ostrich Regular",
    "family": "Ostrich",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/ostrich_regular.ttf"
  },
  {
    "id": "oswald_wght",
    "filename": "oswald_wght.ttf",
    "name": "Oswald Wght",
    "family": "Oswald",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/oswald_wght.ttf"
  },
  {
    "id": "passionone_black",
    "filename": "passionone_black.ttf",
    "name": "Passionone Black",
    "family": "Passionone",
    "category": "Display",
    "format": "ttf",
    "file": "/assets/fonts/passionone_black.ttf"
  },
  {
    "id": "passionone_bold",
    "filename": "passionone_bold.ttf",
    "name": "Passionone Bold",
    "family": "Passionone",
    "category": "Display",
    "format": "ttf",
    "file": "/assets/fonts/passionone_bold.ttf"
  },
  {
    "id": "passionone_regular",
    "filename": "passionone_regular.ttf",
    "name": "Passionone Regular",
    "family": "Passionone",
    "category": "Display",
    "format": "ttf",
    "file": "/assets/fonts/passionone_regular.ttf"
  },
  {
    "id": "permanentmarker",
    "filename": "permanentmarker.ttf",
    "name": "Permanentmarker",
    "family": "Permanentmarker",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/permanentmarker.ttf"
  },
  {
    "id": "pinyonscript_regular",
    "filename": "pinyonscript_regular.ttf",
    "name": "Pinyonscript Regular",
    "family": "Pinyonscript",
    "category": "Script",
    "format": "ttf",
    "file": "/assets/fonts/pinyonscript_regular.ttf"
  },
  {
    "id": "planet",
    "filename": "planet.ttf",
    "name": "Planet",
    "family": "Planet",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/planet.ttf"
  },
  {
    "id": "platypi_italic_wght",
    "filename": "platypi_italic_wght.ttf",
    "name": "Platypi Italic Wght",
    "family": "Platypi",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/platypi_italic_wght.ttf"
  },
  {
    "id": "platypi_wght",
    "filename": "platypi_wght.ttf",
    "name": "Platypi Wght",
    "family": "Platypi",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/platypi_wght.ttf"
  },
  {
    "id": "playfair_144pt_bold",
    "filename": "playfair_144pt_bold.ttf",
    "name": "Playfair 144pt Bold",
    "family": "Playfair",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/playfair_144pt_bold.ttf"
  },
  {
    "id": "playfair_144pt_bolditalic",
    "filename": "playfair_144pt_bolditalic.ttf",
    "name": "Playfair 144pt Bolditalic",
    "family": "Playfair",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/playfair_144pt_bolditalic.ttf"
  },
  {
    "id": "playfair_144pt_italic",
    "filename": "playfair_144pt_italic.ttf",
    "name": "Playfair 144pt Italic",
    "family": "Playfair",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/playfair_144pt_italic.ttf"
  },
  {
    "id": "playfair_144pt_regular",
    "filename": "playfair_144pt_regular.ttf",
    "name": "Playfair 144pt Regular",
    "family": "Playfair",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/playfair_144pt_regular.ttf"
  },
  {
    "id": "playfairdisplay_italic_wght",
    "filename": "playfairdisplay_italic_wght.ttf",
    "name": "Playfairdisplay Italic Wght",
    "family": "Playfairdisplay",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/playfairdisplay_italic_wght.ttf"
  },
  {
    "id": "playfairdisplay_wght",
    "filename": "playfairdisplay_wght.ttf",
    "name": "Playfairdisplay Wght",
    "family": "Playfairdisplay",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/playfairdisplay_wght.ttf"
  },
  {
    "id": "poiretone_regular",
    "filename": "poiretone_regular.ttf",
    "name": "Poiretone Regular",
    "family": "Poiretone",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/poiretone_regular.ttf"
  },
  {
    "id": "poppins_bold",
    "filename": "poppins_bold.ttf",
    "name": "Poppins Bold",
    "family": "Poppins",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/poppins_bold.ttf"
  },
  {
    "id": "poppins_bolditalic",
    "filename": "poppins_bolditalic.ttf",
    "name": "Poppins Bolditalic",
    "family": "Poppins",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/poppins_bolditalic.ttf"
  },
  {
    "id": "poppins_italic",
    "filename": "poppins_italic.ttf",
    "name": "Poppins Italic",
    "family": "Poppins",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/poppins_italic.ttf"
  },
  {
    "id": "poppins_regular",
    "filename": "poppins_regular.ttf",
    "name": "Poppins Regular",
    "family": "Poppins",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/poppins_regular.ttf"
  },
  {
    "id": "proximanova_bold",
    "filename": "proximanova_bold.otf",
    "name": "Proximanova Bold",
    "family": "Proximanova",
    "category": "Sans-Serif",
    "format": "otf",
    "file": "/assets/fonts/proximanova_bold.otf"
  },
  {
    "id": "proximanova_regular",
    "filename": "proximanova_regular.otf",
    "name": "Proximanova Regular",
    "family": "Proximanova",
    "category": "Sans-Serif",
    "format": "otf",
    "file": "/assets/fonts/proximanova_regular.otf"
  },
  {
    "id": "proximanova_semibold",
    "filename": "proximanova_semibold.otf",
    "name": "Proximanova Semibold",
    "family": "Proximanova",
    "category": "Sans-Serif",
    "format": "otf",
    "file": "/assets/fonts/proximanova_semibold.otf"
  },
  {
    "id": "quirky_quirky_sunflower",
    "filename": "quirky_quirky_sunflower.ttf",
    "name": "Quirky Quirky Sunflower",
    "family": "Quirky",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/quirky_quirky_sunflower.ttf"
  },
  {
    "id": "raleway_italic_wght",
    "filename": "raleway_italic_wght.ttf",
    "name": "Raleway Italic Wght",
    "family": "Raleway",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/raleway_italic_wght.ttf"
  },
  {
    "id": "raleway_wght",
    "filename": "raleway_wght.ttf",
    "name": "Raleway Wght",
    "family": "Raleway",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/raleway_wght.ttf"
  },
  {
    "id": "redhattext_bold",
    "filename": "redhattext_bold.ttf",
    "name": "Redhattext Bold",
    "family": "Redhattext",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/redhattext_bold.ttf"
  },
  {
    "id": "redhattext_bolditalic",
    "filename": "redhattext_bolditalic.ttf",
    "name": "Redhattext Bolditalic",
    "family": "Redhattext",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/redhattext_bolditalic.ttf"
  },
  {
    "id": "redhattext_italic",
    "filename": "redhattext_italic.ttf",
    "name": "Redhattext Italic",
    "family": "Redhattext",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/redhattext_italic.ttf"
  },
  {
    "id": "redhattext_light",
    "filename": "redhattext_light.ttf",
    "name": "Redhattext Light",
    "family": "Redhattext",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/redhattext_light.ttf"
  },
  {
    "id": "redhattext_lightitalic",
    "filename": "redhattext_lightitalic.ttf",
    "name": "Redhattext Lightitalic",
    "family": "Redhattext",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/redhattext_lightitalic.ttf"
  },
  {
    "id": "redhattext_medium",
    "filename": "redhattext_medium.ttf",
    "name": "Redhattext Medium",
    "family": "Redhattext",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/redhattext_medium.ttf"
  },
  {
    "id": "redhattext_mediumitalic",
    "filename": "redhattext_mediumitalic.ttf",
    "name": "Redhattext Mediumitalic",
    "family": "Redhattext",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/redhattext_mediumitalic.ttf"
  },
  {
    "id": "redhattext_regular",
    "filename": "redhattext_regular.ttf",
    "name": "Redhattext Regular",
    "family": "Redhattext",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/redhattext_regular.ttf"
  },
  {
    "id": "redhattext_semibold",
    "filename": "redhattext_semibold.ttf",
    "name": "Redhattext Semibold",
    "family": "Redhattext",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/redhattext_semibold.ttf"
  },
  {
    "id": "redhattext_semibolditalic",
    "filename": "redhattext_semibolditalic.ttf",
    "name": "Redhattext Semibolditalic",
    "family": "Redhattext",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/redhattext_semibolditalic.ttf"
  },
  {
    "id": "reeniebeanie",
    "filename": "reeniebeanie.ttf",
    "name": "Reeniebeanie",
    "family": "Reeniebeanie",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/reeniebeanie.ttf"
  },
  {
    "id": "rem_italic_variablefont_wght",
    "filename": "rem_italic_variablefont_wght.ttf",
    "name": "Rem Italic Variablefont Wght",
    "family": "Rem",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/rem_italic_variablefont_wght.ttf"
  },
  {
    "id": "rem_variablefont_wght",
    "filename": "rem_variablefont_wght.ttf",
    "name": "Rem Variablefont Wght",
    "family": "Rem",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/rem_variablefont_wght.ttf"
  },
  {
    "id": "rethinksans_italic_wght",
    "filename": "rethinksans_italic_wght.ttf",
    "name": "Rethinksans Italic Wght",
    "family": "Rethinksans",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/rethinksans_italic_wght.ttf"
  },
  {
    "id": "rethinksans_wght",
    "filename": "rethinksans_wght.ttf",
    "name": "Rethinksans Wght",
    "family": "Rethinksans",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/rethinksans_wght.ttf"
  },
  {
    "id": "richey",
    "filename": "richey.ttf",
    "name": "Richey",
    "family": "Richey",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/richey.ttf"
  },
  {
    "id": "roboto_italic_wdth_wght",
    "filename": "roboto_italic_wdth_wght.ttf",
    "name": "Roboto Italic Wdth Wght",
    "family": "Roboto",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/roboto_italic_wdth_wght.ttf"
  },
  {
    "id": "roboto_medium_numbers",
    "filename": "roboto_medium_numbers.ttf",
    "name": "Roboto Medium Numbers",
    "family": "Roboto",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/roboto_medium_numbers.ttf"
  },
  {
    "id": "roboto_wdth_wght",
    "filename": "roboto_wdth_wght.ttf",
    "name": "Roboto Wdth Wght",
    "family": "Roboto",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/roboto_wdth_wght.ttf"
  },
  {
    "id": "rubik_italic_variablefont_wght",
    "filename": "rubik_italic_variablefont_wght.ttf",
    "name": "Rubik Italic Variablefont Wght",
    "family": "Rubik",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/rubik_italic_variablefont_wght.ttf"
  },
  {
    "id": "rubik_variablefont_wght",
    "filename": "rubik_variablefont_wght.ttf",
    "name": "Rubik Variablefont Wght",
    "family": "Rubik",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/rubik_variablefont_wght.ttf"
  },
  {
    "id": "salty_mussy",
    "filename": "salty_mussy.ttf",
    "name": "Salty Mussy",
    "family": "Salty",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/salty_mussy.ttf"
  },
  {
    "id": "schoolbell_regular",
    "filename": "schoolbell_regular.ttf",
    "name": "Schoolbell Regular",
    "family": "Schoolbell",
    "category": "Script",
    "format": "ttf",
    "file": "/assets/fonts/schoolbell_regular.ttf"
  },
  {
    "id": "sometypemono_bold",
    "filename": "sometypemono_bold.ttf",
    "name": "Sometypemono Bold",
    "family": "Sometypemono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/sometypemono_bold.ttf"
  },
  {
    "id": "sometypemono_bolditalic",
    "filename": "sometypemono_bolditalic.ttf",
    "name": "Sometypemono Bolditalic",
    "family": "Sometypemono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/sometypemono_bolditalic.ttf"
  },
  {
    "id": "sometypemono_italic",
    "filename": "sometypemono_italic.ttf",
    "name": "Sometypemono Italic",
    "family": "Sometypemono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/sometypemono_italic.ttf"
  },
  {
    "id": "sometypemono_medium",
    "filename": "sometypemono_medium.ttf",
    "name": "Sometypemono Medium",
    "family": "Sometypemono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/sometypemono_medium.ttf"
  },
  {
    "id": "sometypemono_mediumitalic",
    "filename": "sometypemono_mediumitalic.ttf",
    "name": "Sometypemono Mediumitalic",
    "family": "Sometypemono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/sometypemono_mediumitalic.ttf"
  },
  {
    "id": "sometypemono_regular",
    "filename": "sometypemono_regular.ttf",
    "name": "Sometypemono Regular",
    "family": "Sometypemono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/sometypemono_regular.ttf"
  },
  {
    "id": "sometypemono_semibold",
    "filename": "sometypemono_semibold.ttf",
    "name": "Sometypemono Semibold",
    "family": "Sometypemono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/sometypemono_semibold.ttf"
  },
  {
    "id": "sometypemono_semibolditalic",
    "filename": "sometypemono_semibolditalic.ttf",
    "name": "Sometypemono Semibolditalic",
    "family": "Sometypemono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/sometypemono_semibolditalic.ttf"
  },
  {
    "id": "sourcecodepro_italic_wght",
    "filename": "sourcecodepro_italic_wght.ttf",
    "name": "Sourcecodepro Italic Wght",
    "family": "Sourcecodepro",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/sourcecodepro_italic_wght.ttf"
  },
  {
    "id": "sourcecodepro_wght",
    "filename": "sourcecodepro_wght.ttf",
    "name": "Sourcecodepro Wght",
    "family": "Sourcecodepro",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/sourcecodepro_wght.ttf"
  },
  {
    "id": "sourcesans3_italic_wght",
    "filename": "sourcesans3_italic_wght.ttf",
    "name": "Sourcesans3 Italic Wght",
    "family": "Sourcesans3",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/sourcesans3_italic_wght.ttf"
  },
  {
    "id": "sourcesans3_wght",
    "filename": "sourcesans3_wght.ttf",
    "name": "Sourcesans3 Wght",
    "family": "Sourcesans3",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/sourcesans3_wght.ttf"
  },
  {
    "id": "spacemono_italic",
    "filename": "spacemono_italic.ttf",
    "name": "Spacemono Italic",
    "family": "Spacemono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/spacemono_italic.ttf"
  },
  {
    "id": "spacemono_regular",
    "filename": "spacemono_regular.ttf",
    "name": "Spacemono Regular",
    "family": "Spacemono",
    "category": "Monospace",
    "format": "ttf",
    "file": "/assets/fonts/spacemono_regular.ttf"
  },
  {
    "id": "staatliches_regular",
    "filename": "staatliches_regular.ttf",
    "name": "Staatliches Regular",
    "family": "Staatliches",
    "category": "Display",
    "format": "ttf",
    "file": "/assets/fonts/staatliches_regular.ttf"
  },
  {
    "id": "stephanie_fashionista",
    "filename": "stephanie_fashionista.ttf",
    "name": "Stephanie Fashionista",
    "family": "Stephanie",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/stephanie_fashionista.ttf"
  },
  {
    "id": "sunrays",
    "filename": "sunrays.ttf",
    "name": "Sunrays",
    "family": "Sunrays",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/sunrays.ttf"
  },
  {
    "id": "sunset_slashty",
    "filename": "sunset_slashty.ttf",
    "name": "Sunset Slashty",
    "family": "Sunset",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/sunset_slashty.ttf"
  },
  {
    "id": "times",
    "filename": "times.ttf",
    "name": "Times",
    "family": "Times",
    "category": "Serif",
    "format": "ttf",
    "file": "/assets/fonts/times.ttf"
  },
  {
    "id": "urbanist_italic_wght",
    "filename": "urbanist_italic_wght.ttf",
    "name": "Urbanist Italic Wght",
    "family": "Urbanist",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/urbanist_italic_wght.ttf"
  },
  {
    "id": "urbanist_wght",
    "filename": "urbanist_wght.ttf",
    "name": "Urbanist Wght",
    "family": "Urbanist",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/urbanist_wght.ttf"
  },
  {
    "id": "weekend",
    "filename": "weekend.ttf",
    "name": "Weekend",
    "family": "Weekend",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/weekend.ttf"
  },
  {
    "id": "wildkind",
    "filename": "wildkind.ttf",
    "name": "Wildkind",
    "family": "Wildkind",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/wildkind.ttf"
  },
  {
    "id": "wishes_seasony",
    "filename": "wishes_seasony.ttf",
    "name": "Wishes Seasony",
    "family": "Wishes",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/wishes_seasony.ttf"
  },
  {
    "id": "worksans_italic_wght",
    "filename": "worksans_italic_wght.ttf",
    "name": "Worksans Italic Wght",
    "family": "Worksans",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/worksans_italic_wght.ttf"
  },
  {
    "id": "worksans_wght",
    "filename": "worksans_wght.ttf",
    "name": "Worksans Wght",
    "family": "Worksans",
    "category": "Sans-Serif",
    "format": "ttf",
    "file": "/assets/fonts/worksans_wght.ttf"
  }
];

// ==========================================
// Utility Lookup Functions & Helpers
// ==========================================

export function getLutById(id: string): LUTAsset | undefined {
  const target = id.toLowerCase();
  return LUTS_MANIFEST.find(lut => lut.id === target || lut.filename.toLowerCase() === target);
}

export function getGridById(id: string): GridTemplateAsset | undefined {
  return GRIDS_MANIFEST.find(g => g.id === id || g.filename === id);
}

export function getGridsBySlotCount(slotCount: number): GridTemplateAsset[] {
  return GRIDS_MANIFEST.filter(g => g.slotCount === slotCount);
}

export function getFreeGrids(): GridTemplateAsset[] {
  return GRIDS_MANIFEST.filter(g => !g.isPremium);
}

export function getPremiumGrids(): GridTemplateAsset[] {
  return GRIDS_MANIFEST.filter(g => g.isPremium);
}

export function getLutsByCategory(category: LUTAsset['category']): LUTAsset[] {
  return LUTS_MANIFEST.filter(l => l.category === category);
}

export default {
  luts: LUTS_MANIFEST,
  grids: GRIDS_MANIFEST,
  shaders: SHADERS_MANIFEST,
  fonts: FONTS_MANIFEST,
  getLutById,
  getGridById,
  getGridsBySlotCount,
  getFreeGrids,
  getPremiumGrids,
  getLutsByCategory,
};
