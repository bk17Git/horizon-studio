import { LUTS_MANIFEST } from '../data/assetsManifest';
import { PhotoAdjustments, ShapeLayer, TextLayer } from '../types/scrl';
import { TimedOverlayItem, TransitionId, TimeUs } from '../types/video';
import { parseHexColor, applyCssFallbackToImageData, applyPixelAdjustmentsToImageData, loadLutImageData } from '../utils/filterEngine';
import { HEART_SVG_PATH, SPEECH_SVG_PATH, getSvgPolygonPoints } from '../utils/shapes';
import { evaluateTextAnimTransform } from './time';

export type DrawableMediaSource = HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | ImageBitmap;

/**
 * Return true only when adjustments require our WebGL2 per-pixel uber-shader
 * (LUT, Chroma Key, Warmth, Highlights, Shadows, Vibrance, Grain, Vignette).
 * Simple Brightness/Exposure/Contrast/Saturation/Hue/Sepia/Grayscale can run directly
 * on the hardware video plane via CSS filter with zero CPU/GPU readback lag!
 */
export function needsWebGlShader(adj: PhotoAdjustments): boolean {
  return Boolean(
    adj.chromaKeyEnabled ||
      adj.activeLutId ||
      (adj.warmth && adj.warmth !== 0) ||
      (adj.highlights && adj.highlights !== 0) ||
      (adj.shadows && adj.shadows !== 0) ||
      (adj.vibrance && adj.vibrance !== 0) ||
      (adj.grain && adj.grain > 0) ||
      (adj.vignette && adj.vignette > 0)
  );
}

/**
 * Fast hardware-composited CSS filter string for the zero-copy native <video> preview path.
 */
export function getVideoPreviewCssFilter(adj: PhotoAdjustments): string {
  const parts: string[] = [];
  const brightness = Math.max(0.1, 1 + (adj.brightness + adj.exposure * 0.8) / 100);
  if (Math.abs(brightness - 1) > 0.005) parts.push(`brightness(${brightness.toFixed(2)})`);
  const contrast = Math.max(0.1, 1 + adj.contrast / 100);
  if (Math.abs(contrast - 1) > 0.005) parts.push(`contrast(${contrast.toFixed(2)})`);
  const sat = Math.max(0, 1 + (adj.saturation || 0) / 100);
  if (Math.abs(sat - 1) > 0.005) parts.push(`saturate(${sat.toFixed(2)})`);
  if (adj.hue) parts.push(`hue-rotate(${adj.hue}deg)`);
  if (adj.sepia && adj.sepia > 0) parts.push(`sepia(${adj.sepia}%)`);
  if (adj.grayscale && adj.grayscale > 0) parts.push(`grayscale(${adj.grayscale}%)`);
  return parts.join(' ') || 'none';
}

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Clean-room GLSL ES 3.00 uber-shader matching Horizon's filterEngine.ts color math
const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_tex;
uniform sampler2D u_lut;
uniform int u_hasLut;
uniform ivec2 u_lutDims;
uniform int u_haldLevel;
uniform int u_cubeSize;
uniform float u_lutWeight;

uniform vec2 u_srcSize;
uniform vec2 u_dstSize;
uniform int u_fitContain;
uniform int u_flipH;

uniform float u_brightness;
uniform float u_contrast;
uniform float u_saturation;
uniform float u_hueRad;
uniform float u_sepia;
uniform float u_gray;
uniform float u_warmth;
uniform float u_highlights;
uniform float u_shadows;
uniform float u_vibrance;
uniform float u_grain;
uniform float u_vignette;
uniform float u_frameSeed;

uniform int u_chromaEnabled;
uniform vec3 u_chromaKey;
uniform float u_chromaTol;
uniform float u_chromaFeather;
uniform float u_chromaSpill;
uniform int u_chromaIsChromatic;
uniform int u_chromaIsGreen;
uniform int u_chromaIsBlue;

uniform vec3 u_bgColor;
uniform float u_opacity;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 sampleHaldLut(vec3 rgb) {
  int cubeSize = max(2, u_cubeSize);
  int cubeMax = cubeSize - 1;
  int colsPerRow = max(1, u_lutDims.x / cubeSize);

  vec3 scaled = clamp(rgb, 0.0, 1.0) * float(cubeMax);
  int r0 = int(floor(scaled.r));
  int g0 = int(floor(scaled.g));
  int b0 = int(floor(scaled.b));
  int r1 = min(cubeMax, r0 + 1);
  int g1 = min(cubeMax, g0 + 1);
  int b1 = min(cubeMax, b0 + 1);
  float dr = scaled.r - float(r0);
  float dg = scaled.g - float(g0);
  float db = scaled.b - float(b0);

  vec3 c000 = texelFetch(u_lut, ivec2((b0 % colsPerRow) * cubeSize + r0, (b0 / colsPerRow) * cubeSize + g0), 0).rgb;
  vec3 c100 = texelFetch(u_lut, ivec2((b0 % colsPerRow) * cubeSize + r1, (b0 / colsPerRow) * cubeSize + g0), 0).rgb;
  vec3 c010 = texelFetch(u_lut, ivec2((b0 % colsPerRow) * cubeSize + r0, (b0 / colsPerRow) * cubeSize + g1), 0).rgb;
  vec3 c110 = texelFetch(u_lut, ivec2((b0 % colsPerRow) * cubeSize + r1, (b0 / colsPerRow) * cubeSize + g1), 0).rgb;
  vec3 c001 = texelFetch(u_lut, ivec2((b1 % colsPerRow) * cubeSize + r0, (b1 / colsPerRow) * cubeSize + g0), 0).rgb;
  vec3 c101 = texelFetch(u_lut, ivec2((b1 % colsPerRow) * cubeSize + r1, (b1 / colsPerRow) * cubeSize + g0), 0).rgb;
  vec3 c011 = texelFetch(u_lut, ivec2((b1 % colsPerRow) * cubeSize + r0, (b1 / colsPerRow) * cubeSize + g1), 0).rgb;
  vec3 c111 = texelFetch(u_lut, ivec2((b1 % colsPerRow) * cubeSize + r1, (b1 / colsPerRow) * cubeSize + g1), 0).rgb;

  vec3 x00 = mix(c000, c100, dr);
  vec3 x10 = mix(c010, c110, dr);
  vec3 x01 = mix(c001, c101, dr);
  vec3 x11 = mix(c011, c111, dr);
  vec3 y0 = mix(x00, x10, dg);
  vec3 y1 = mix(x01, x11, dg);
  return mix(y0, y1, db);
}

void main() {
  float srcAspect = max(0.0001, u_srcSize.x / max(1.0, u_srcSize.y));
  float dstAspect = max(0.0001, u_dstSize.x / max(1.0, u_dstSize.y));
  vec2 uv = v_uv - 0.5;
  if (u_fitContain == 1) {
    if (srcAspect > dstAspect) {
      uv.y *= srcAspect / dstAspect;
    } else {
      uv.x *= dstAspect / srcAspect;
    }
  } else {
    if (srcAspect > dstAspect) {
      uv.x *= dstAspect / srcAspect;
    } else {
      uv.y *= srcAspect / dstAspect;
    }
  }
  uv += 0.5;
  if (u_flipH == 1) {
    uv.x = 1.0 - uv.x;
  }

  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    outColor = vec4(u_bgColor, u_opacity);
    return;
  }

  vec4 tex = texture(u_tex, uv);
  vec3 rgb = tex.rgb;
  float alpha = tex.a;

  // 1. Pre-grade YCbCr Chroma Key
  if (u_chromaEnabled == 1 && alpha > 0.0) {
    float tY = 0.299 * u_chromaKey.r + 0.587 * u_chromaKey.g + 0.114 * u_chromaKey.b;
    float tCb = 0.564 * (u_chromaKey.b - tY);
    float tCr = 0.713 * (u_chromaKey.r - tY);
    float pY = 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
    float pCb = 0.564 * (rgb.b - pY);
    float pCr = 0.713 * (rgb.r - pY);
    float lumW = u_chromaIsChromatic == 1 ? 0.25 : 1.0;
    float dist = length(vec3(pCb - tCb, pCr - tCr, lumW * (pY - tY)));
    if (dist <= u_chromaTol) {
      alpha = 0.0;
    } else {
      float mask = smoothstep(u_chromaTol, u_chromaTol + u_chromaFeather, dist);
      alpha *= mask;
      float spillReach = u_chromaTol + u_chromaFeather * 2.5;
      if (u_chromaSpill > 0.0 && dist < spillReach) {
        float w = min(1.0, u_chromaSpill * max(0.2, 1.0 - (dist - u_chromaTol) / max(0.01, spillReach - u_chromaTol)));
        if (u_chromaIsGreen == 1) {
          float cap = (rgb.r + rgb.b) * 0.55;
          if (rgb.g > cap) rgb.g -= (rgb.g - cap) * w;
        } else if (u_chromaIsBlue == 1) {
          float cap = (rgb.r + rgb.g) * 0.55;
          if (rgb.b > cap) rgb.b -= (rgb.b - cap) * w;
        }
      }
    }
  }

  // 2. Exposure / Brightness / Contrast / Saturation / Hue / Sepia / Grayscale
  rgb *= u_brightness;
  rgb = (rgb - 0.5) * u_contrast + 0.5;

  const vec3 lumCoeff = vec3(0.2126, 0.7152, 0.0722);
  if (abs(u_saturation - 1.0) > 0.001) {
    float l = dot(rgb, lumCoeff);
    rgb = mix(vec3(l), rgb, u_saturation);
  }
  if (abs(u_hueRad) > 0.0001) {
    float c = cos(u_hueRad);
    float s = sin(u_hueRad);
    rgb = vec3(
      rgb.r * (0.2126 + c * 0.7874 + s * -0.2126) + rgb.g * (0.7152 + c * -0.7152 + s * -0.7152) + rgb.b * (0.0722 + c * -0.0722 + s * 0.9278),
      rgb.r * (0.2126 + c * -0.2126 + s * 0.143) + rgb.g * (0.7152 + c * 0.2848 + s * 0.14) + rgb.b * (0.0722 + c * -0.0722 + s * -0.283),
      rgb.r * (0.2126 + c * -0.2126 + s * -0.7874) + rgb.g * (0.7152 + c * -0.7152 + s * 0.7152) + rgb.b * (0.0722 + c * 0.9278 + s * 0.0722)
    );
  }
  if (u_sepia > 0.0) {
    vec3 sep = vec3(
      dot(rgb, vec3(0.393, 0.769, 0.189)),
      dot(rgb, vec3(0.349, 0.686, 0.168)),
      dot(rgb, vec3(0.272, 0.534, 0.131))
    );
    rgb = mix(rgb, sep, u_sepia);
  }
  if (u_gray > 0.0) {
    float l = dot(rgb, lumCoeff);
    rgb = mix(rgb, vec3(l), u_gray);
  }
  rgb = clamp(rgb, 0.0, 1.0);

  // 3. Hald 3D LUT trilinear lookup
  if (u_hasLut == 1 && u_lutWeight > 0.0) {
    vec3 graded = sampleHaldLut(rgb);
    rgb = mix(rgb, graded, u_lutWeight);
  }

  // 4. Warmth / Shadows / Highlights / Vibrance
  if (abs(u_warmth) > 0.001) {
    rgb.r += u_warmth * 0.18;
    rgb.b -= u_warmth * 0.18;
  }
  float luma = dot(clamp(rgb, 0.0, 1.0), vec3(0.299, 0.587, 0.114));
  if (abs(u_shadows) > 0.001 && luma < 0.55) {
    float w = pow(1.0 - luma / 0.55, 1.4);
    rgb += u_shadows * 0.28 * w;
  }
  if (abs(u_highlights) > 0.001 && luma > 0.45) {
    float w = pow((luma - 0.45) / 0.55, 1.4);
    rgb += u_highlights * 0.28 * w;
  }
  if (abs(u_vibrance) > 0.001) {
    float mx = max(rgb.r, max(rgb.g, rgb.b));
    float mn = min(rgb.r, min(rgb.g, rgb.b));
    float sat = mx - mn;
    float boost = (1.0 - sat) * u_vibrance * 0.65;
    float l = dot(rgb, vec3(0.299, 0.587, 0.114));
    rgb = mix(vec3(l), rgb, 1.0 + boost);
  }

  // 5. Deterministic hash-seeded grain (no frame-to-frame Math.random jitter)
  if (u_grain > 0.0) {
    float n = hash12(floor(v_uv * u_dstSize) + u_frameSeed) - 0.5;
    rgb += n * u_grain * 0.14;
  }

  // 6. Vignette
  if (u_vignette > 0.0) {
    float d = length((v_uv - 0.5) * vec2(1.0, 1.0)) / 0.70710678;
    float vig = 1.0 - smoothstep(0.45, 1.12, d) * u_vignette * 0.78;
    rgb *= vig;
  }

  rgb = clamp(rgb, 0.0, 1.0);
  vec3 comp = mix(u_bgColor, rgb, alpha);
  outColor = vec4(comp, u_opacity);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.warn('Video shader compile error:', gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function parseBgRgb(bg: string): [number, number, number] {
  if (bg.startsWith('#')) {
    const [r, g, b] = parseHexColor(bg);
    return [r / 255, g / 255, b / 255];
  }
  const m = bg.match(/#([0-9a-fA-F]{3,6})/);
  if (m) {
    const [r, g, b] = parseHexColor('#' + m[1]);
    return [r / 255, g / 255, b / 255];
  }
  return [0.035, 0.05, 0.086];
}

function getSourceDims(src: DrawableMediaSource): { width: number; height: number } {
  if (typeof HTMLVideoElement !== 'undefined' && src instanceof HTMLVideoElement) {
    return { width: src.videoWidth || 1, height: src.videoHeight || 1 };
  }
  if (typeof HTMLImageElement !== 'undefined' && src instanceof HTMLImageElement) {
    return { width: src.naturalWidth || src.width || 1, height: src.naturalHeight || src.height || 1 };
  }
  return { width: Math.max(1, src.width || 1), height: Math.max(1, src.height || 1) };
}

/**
 * Clean-room WebGL2 frame shader runner with cached Hald-8 3D LUT textures.
 */
export class HorizonWebGlFrameGrader {
  public readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private srcTex: WebGLTexture | null = null;
  private dummyLutTex: WebGLTexture | null = null;
  private lutTextures = new Map<string, { tex: WebGLTexture; width: number; height: number; haldLevel: number; cubeSize: number }>();
  private loadingLuts = new Set<string>();
  private uniforms = new Map<string, WebGLUniformLocation | null>();
  private fallbackCanvas: HTMLCanvasElement | null = null;
  private fallbackCtx: CanvasRenderingContext2D | null = null;

  constructor(width: number = 720, height: number = 1280) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.max(2, width);
    this.canvas.height = Math.max(2, height);
    this.initWebGl();
  }

  private initWebGl() {
    try {
      const gl = this.canvas.getContext('webgl2', {
        alpha: true,
        antialias: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true,
      });
      if (!gl) return;
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) return;
      const prog = gl.createProgram();
      if (!prog) return;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        return;
      }
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const loc = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      this.srcTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      this.dummyLutTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.dummyLutTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

      const names = [
        'u_tex', 'u_lut', 'u_hasLut', 'u_lutDims', 'u_haldLevel', 'u_cubeSize', 'u_lutWeight',
        'u_srcSize', 'u_dstSize', 'u_fitContain', 'u_flipH',
        'u_brightness', 'u_contrast', 'u_saturation', 'u_hueRad', 'u_sepia', 'u_gray',
        'u_warmth', 'u_highlights', 'u_shadows', 'u_vibrance', 'u_grain', 'u_vignette', 'u_frameSeed',
        'u_chromaEnabled', 'u_chromaKey', 'u_chromaTol', 'u_chromaFeather', 'u_chromaSpill',
        'u_chromaIsChromatic', 'u_chromaIsGreen', 'u_chromaIsBlue',
        'u_bgColor', 'u_opacity',
      ];
      for (const n of names) this.uniforms.set(n, gl.getUniformLocation(prog, n));

      this.gl = gl;
      this.program = prog;
    } catch {
      this.gl = null;
    }
  }

  public isWebGlActive(): boolean {
    return Boolean(this.gl && this.program && !this.gl.isContextLost());
  }

  public ensureLutLoaded(lutId: string | null | undefined, onLoaded?: () => void): void {
    if (!lutId || this.lutTextures.has(lutId) || this.loadingLuts.has(lutId)) return;
    const entry = LUTS_MANIFEST.find((l) => l.id === lutId);
    if (!entry) return;
    this.loadingLuts.add(lutId);
    loadLutImageData(entry.file)
      .then((imgData) => {
        if (!imgData || !this.gl) return;
        const gl = this.gl;
        const tex = gl.createTexture();
        if (!tex) return;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          imgData.width,
          imgData.height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          imgData.data
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        const haldLevel = Math.round(Math.pow(imgData.width * imgData.height, 1 / 6));
        const cubeSize = Math.max(2, haldLevel * haldLevel);
        this.lutTextures.set(lutId, {
          tex,
          width: imgData.width,
          height: imgData.height,
          haldLevel,
          cubeSize,
        });
        onLoaded?.();
      })
      .finally(() => {
        this.loadingLuts.delete(lutId);
      });
  }

  public async preloadLutAsync(lutId: string | null | undefined): Promise<void> {
    if (!lutId) return;
    if (this.lutTextures.has(lutId)) return;
    const entry = LUTS_MANIFEST.find((l) => l.id === lutId);
    if (!entry) return;
    const imgData = await loadLutImageData(entry.file);
    if (!imgData || !this.gl || this.lutTextures.has(lutId)) return;
    const gl = this.gl;
    const tex = gl.createTexture();
    if (!tex) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, imgData.width, imgData.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, imgData.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const haldLevel = Math.round(Math.pow(imgData.width * imgData.height, 1 / 6));
    const cubeSize = Math.max(2, haldLevel * haldLevel);
    this.lutTextures.set(lutId, { tex, width: imgData.width, height: imgData.height, haldLevel, cubeSize });
  }

  public render(
    source: DrawableMediaSource,
    width: number,
    height: number,
    adj: PhotoAdjustments,
    opts: { fit: 'cover' | 'contain'; flipH: boolean; bgColor: string; frameIndex?: number; opacity?: number }
  ): HTMLCanvasElement {
    const w = Math.max(2, Math.round(width));
    const h = Math.max(2, Math.round(height));
    const dims = getSourceDims(source);

    if (this.isWebGlActive() && this.gl && this.program && this.srcTex) {
      const gl = this.gl;
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.useProgram(this.program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source as TexImageSource);
      } catch {
        // Ignore transient video frame upload hiccups
      }
      gl.uniform1i(this.uniforms.get('u_tex')!, 0);

      const lutInfo = adj.activeLutId ? this.lutTextures.get(adj.activeLutId) : undefined;
      if (adj.activeLutId && !lutInfo) {
        this.ensureLutLoaded(adj.activeLutId);
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, lutInfo ? lutInfo.tex : this.dummyLutTex);
      gl.uniform1i(this.uniforms.get('u_lut')!, 1);
      gl.uniform1i(this.uniforms.get('u_hasLut')!, lutInfo ? 1 : 0);
      gl.uniform2i(this.uniforms.get('u_lutDims')!, lutInfo?.width || 1, lutInfo?.height || 1);
      gl.uniform1i(this.uniforms.get('u_haldLevel')!, lutInfo?.haldLevel || 8);
      gl.uniform1i(this.uniforms.get('u_cubeSize')!, lutInfo?.cubeSize || 64);
      gl.uniform1f(this.uniforms.get('u_lutWeight')!, Math.min(1, Math.max(0, (adj.lutIntensity ?? 100) / 100)));

      gl.uniform2f(this.uniforms.get('u_srcSize')!, dims.width, dims.height);
      gl.uniform2f(this.uniforms.get('u_dstSize')!, w, h);
      gl.uniform1i(this.uniforms.get('u_fitContain')!, opts.fit === 'contain' ? 1 : 0);
      gl.uniform1i(this.uniforms.get('u_flipH')!, opts.flipH ? 1 : 0);

      gl.uniform1f(this.uniforms.get('u_brightness')!, Math.max(0.1, 1 + (adj.brightness + adj.exposure * 0.8) / 100));
      gl.uniform1f(this.uniforms.get('u_contrast')!, Math.max(0.1, 1 + adj.contrast / 100));
      gl.uniform1f(this.uniforms.get('u_saturation')!, Math.max(0, 1 + (adj.saturation || 0) / 100));
      gl.uniform1f(this.uniforms.get('u_hueRad')!, ((adj.hue || 0) * Math.PI) / 180);
      gl.uniform1f(this.uniforms.get('u_sepia')!, Math.min(1, Math.max(0, (adj.sepia || 0) / 100)));
      gl.uniform1f(this.uniforms.get('u_gray')!, Math.min(1, Math.max(0, (adj.grayscale || 0) / 100)));
      gl.uniform1f(this.uniforms.get('u_warmth')!, (adj.warmth || 0) / 100);
      gl.uniform1f(this.uniforms.get('u_highlights')!, (adj.highlights || 0) / 100);
      gl.uniform1f(this.uniforms.get('u_shadows')!, (adj.shadows || 0) / 100);
      gl.uniform1f(this.uniforms.get('u_vibrance')!, (adj.vibrance || 0) / 100);
      gl.uniform1f(this.uniforms.get('u_grain')!, Math.max(0, (adj.grain || 0) / 100));
      gl.uniform1f(this.uniforms.get('u_vignette')!, Math.max(0, (adj.vignette || 0) / 100));
      gl.uniform1f(this.uniforms.get('u_frameSeed')!, ((opts.frameIndex || 0) % 1024) * 17.31);

      const [tr, tg, tb] = parseHexColor(adj.chromaKeyColor);
      const tSat = (Math.max(tr, tg, tb) - Math.min(tr, tg, tb)) / 255;
      const isChromatic = tSat >= 0.095;
      const isGreen = isChromatic && tg >= tr + 20 && tg >= tb + 20;
      const isBlue = isChromatic && tb >= tr + 20 && tb >= tg + 20;
      const sim = Math.min(100, Math.max(0, adj.chromaKeySimilarity ?? 38));
      const smooth = Math.min(50, Math.max(0, adj.chromaKeySmoothness ?? 14));
      const spill = Math.min(100, Math.max(0, adj.chromaKeySpill ?? 40)) / 100;

      gl.uniform1i(this.uniforms.get('u_chromaEnabled')!, adj.chromaKeyEnabled ? 1 : 0);
      gl.uniform3f(this.uniforms.get('u_chromaKey')!, tr / 255, tg / 255, tb / 255);
      gl.uniform1f(this.uniforms.get('u_chromaTol')!, (sim / 100) * 0.48);
      gl.uniform1f(this.uniforms.get('u_chromaFeather')!, Math.max(0.005, (smooth / 100) * 0.32));
      gl.uniform1f(this.uniforms.get('u_chromaSpill')!, spill);
      gl.uniform1i(this.uniforms.get('u_chromaIsChromatic')!, isChromatic ? 1 : 0);
      gl.uniform1i(this.uniforms.get('u_chromaIsGreen')!, isGreen ? 1 : 0);
      gl.uniform1i(this.uniforms.get('u_chromaIsBlue')!, isBlue ? 1 : 0);

      const [bgr, bgg, bgb] = parseBgRgb(opts.bgColor);
      gl.uniform3f(this.uniforms.get('u_bgColor')!, bgr, bgg, bgb);
      gl.uniform1f(this.uniforms.get('u_opacity')!, opts.opacity ?? 1);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return this.canvas;
    }

    // 2D Canvas CPU fallback (e.g. headless environments without WebGL2)
    if (!this.fallbackCanvas) {
      this.fallbackCanvas = document.createElement('canvas');
      this.fallbackCtx = this.fallbackCanvas.getContext('2d', { willReadFrequently: true });
    }
    const c = this.fallbackCanvas;
    const ctx = this.fallbackCtx;
    if (!ctx) return this.canvas;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    ctx.fillStyle = opts.bgColor || '#090d16';
    ctx.fillRect(0, 0, w, h);

    const srcAspect = dims.width / Math.max(1, dims.height);
    const dstAspect = w / Math.max(1, h);
    let drawW = w;
    let drawH = h;
    if (opts.fit === 'contain') {
      if (srcAspect > dstAspect) drawH = w / srcAspect;
      else drawW = h * srcAspect;
    } else {
      if (srcAspect > dstAspect) drawW = h * srcAspect;
      else drawH = w / srcAspect;
    }
    ctx.save();
    ctx.translate(w / 2, h / 2);
    if (opts.flipH) ctx.scale(-1, 1);
    ctx.drawImage(source as CanvasImageSource, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    const needsFallback =
      adj.chromaKeyEnabled ||
      adj.brightness !== 0 ||
      adj.exposure !== 0 ||
      adj.contrast !== 0 ||
      adj.saturation !== 0 ||
      adj.warmth !== 0 ||
      adj.highlights !== 0 ||
      adj.shadows !== 0 ||
      adj.vibrance !== 0 ||
      adj.vignette > 0;
    if (needsFallback) {
      try {
        const imgData = ctx.getImageData(0, 0, w, h);
        applyCssFallbackToImageData(imgData, adj);
        applyPixelAdjustmentsToImageData(imgData, adj, null, w, h, true);
        ctx.putImageData(imgData, 0, 0);
      } catch {
        // Ignore tainted canvas
      }
    }
    return c;
  }

  public dispose() {
    if (this.gl) {
      if (this.srcTex) this.gl.deleteTexture(this.srcTex);
      if (this.dummyLutTex) this.gl.deleteTexture(this.dummyLutTex);
      for (const info of this.lutTextures.values()) {
        this.gl.deleteTexture(info.tex);
      }
      this.lutTextures.clear();
      if (this.program) this.gl.deleteProgram(this.program);
    }
    this.gl = null;
    this.program = null;
  }
}

/**
 * Composite a transition pair (clip A -> clip B) onto the target 2D canvas.
 */
export function drawTransitionFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frameA: HTMLCanvasElement,
  frameB: HTMLCanvasElement,
  presetId: TransitionId,
  progress: number
) {
  const p = Math.min(1, Math.max(0, progress));
  // Smooth ease-in-out
  const e = p * p * (3 - 2 * p);

  ctx.save();
  switch (presetId) {
    case 'dissolve':
      ctx.globalAlpha = 1;
      ctx.drawImage(frameA, 0, 0, w, h);
      ctx.globalAlpha = e;
      ctx.drawImage(frameB, 0, 0, w, h);
      break;
    case 'slide-left':
      ctx.drawImage(frameA, -e * w, 0, w, h);
      ctx.drawImage(frameB, (1 - e) * w, 0, w, h);
      break;
    case 'slide-right':
      ctx.drawImage(frameA, e * w, 0, w, h);
      ctx.drawImage(frameB, -(1 - e) * w, 0, w, h);
      break;
    case 'zoom-fade': {
      ctx.drawImage(frameA, 0, 0, w, h);
      const scale = 1.12 - 0.12 * e;
      ctx.globalAlpha = e;
      ctx.translate(w / 2, h / 2);
      ctx.scale(scale, scale);
      ctx.drawImage(frameB, -w / 2, -h / 2, w, h);
      break;
    }
    case 'dip-black':
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      if (e < 0.5) {
        ctx.globalAlpha = 1 - e * 2;
        ctx.drawImage(frameA, 0, 0, w, h);
      } else {
        ctx.globalAlpha = (e - 0.5) * 2;
        ctx.drawImage(frameB, 0, 0, w, h);
      }
      break;
    default:
      ctx.drawImage(e < 0.5 ? frameA : frameB, 0, 0, w, h);
  }
  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Draw all visible timed overlays (Text & Horizon 14 Vector Shapes) onto the stage/export canvas.
 * Overlay coordinates are stored in normalized [0..1] canvas space inside x/y/width/height.
 */
export function drawTimedOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  overlays: TimedOverlayItem[],
  tUs: TimeUs
) {
  const scaleRef = Math.min(w, h) / 720;

  for (const item of overlays) {
    if (tUs < item.startUs || tUs > item.endUs) continue;
    const layer = item.layer;
    if (!layer.visible) continue;

    const anim = evaluateTextAnimTransform(tUs, item.startUs, item.endUs, item.enterAnim, item.exitAnim);
    const alpha = Math.min(1, Math.max(0, (layer.opacity ?? 1) * anim.opacity));
    if (alpha <= 0.005) continue;

    const cx = layer.x * w;
    const cy = (layer.y + anim.translateYFrac) * h;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    if (layer.rotation) {
      ctx.rotate((layer.rotation * Math.PI) / 180);
    }
    ctx.scale(anim.scale, anim.scale);

    if (layer.type === 'text') {
      const tl = layer as TextLayer;
      const fontPx = Math.max(12, Math.round(tl.fontSize * scaleRef));
      const fontStyle = tl.fontStyle === 'italic' ? 'italic ' : '';
      const fontWeight = tl.fontWeight || '700';
      ctx.font = `${fontStyle}${fontWeight} ${fontPx}px "${tl.fontFamily}", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = tl.textAlign || 'center';

      const maxLineWidth = Math.max(w * 0.2, (tl.width || 0.8) * w);
      const rawParagraphs = (tl.text || '').split('\n');
      const lines: string[] = [];
      for (const para of rawParagraphs) {
        const words = para.split(' ');
        let current = '';
        for (const word of words) {
          const test = current ? `${current} ${word}` : word;
          if (ctx.measureText(test).width > maxLineWidth && current) {
            lines.push(current);
            current = word;
          } else {
            current = test;
          }
        }
        lines.push(current);
      }

      const lineH = fontPx * (tl.lineHeight || 1.2);
      const totalH = lines.length * lineH;
      const widest = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 20);
      const padX = (tl.backgroundPadding ?? 16) * scaleRef;
      const padY = padX * 0.55;

      if (tl.backgroundColor && tl.backgroundColor !== 'transparent') {
        ctx.fillStyle = tl.backgroundColor;
        drawRoundedRect(
          ctx,
          -widest / 2 - padX,
          -totalH / 2 - padY,
          widest + padX * 2,
          totalH + padY * 2,
          (tl.borderRadius ?? 16) * scaleRef
        );
        ctx.fill();
      }

      if (tl.shadowBlur > 0) {
        ctx.shadowColor = tl.shadowColor || 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = tl.shadowBlur * scaleRef;
        ctx.shadowOffsetY = 2 * scaleRef;
      }

      ctx.fillStyle = tl.color || '#ffffff';
      const alignX =
        tl.textAlign === 'left' ? -widest / 2 : tl.textAlign === 'right' ? widest / 2 : 0;
      lines.forEach((line, i) => {
        const y = -totalH / 2 + lineH * (i + 0.5);
        ctx.fillText(line, alignX, y);
      });
    } else if (layer.type === 'shape') {
      const sl = layer as ShapeLayer;
      const sw = Math.max(16, (sl.width || 0.25) * w);
      const sh = Math.max(16, (sl.height || 0.25) * w); // square-proportioned to canvas width
      const fill = sl.fill || '#0492c2';
      const stroke = sl.strokeWidth > 0 && sl.stroke ? sl.stroke : '';
      const strokePx = (sl.strokeWidth || 0) * scaleRef;

      ctx.save();
      ctx.translate(-sw / 2, -sh / 2);

      if (sl.shapeKind === 'line') {
        ctx.strokeStyle = fill === 'transparent' ? '#0492c2' : fill;
        ctx.lineWidth = Math.max(3, (sl.strokeWidth || 6) * scaleRef);
        ctx.lineCap = 'round';
        if (sl.strokeStyle === 'dashed') ctx.setLineDash([14 * scaleRef, 10 * scaleRef]);
        ctx.beginPath();
        ctx.moveTo(0, sh / 2);
        ctx.lineTo(sw, sh / 2);
        ctx.stroke();
      } else {
        const poly = getSvgPolygonPoints(sl.shapeKind);
        if (poly) {
          const pts = poly
            .trim()
            .split(/\s+/)
            .map((pair) => pair.split(',').map(Number));
          ctx.beginPath();
          pts.forEach(([px, py], idx) => {
            const x = (px / 100) * sw;
            const y = (py / 100) * sh;
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.closePath();
        } else if (sl.shapeKind === 'heart' || sl.shapeKind === 'speech') {
          const pathStr = sl.shapeKind === 'heart' ? HEART_SVG_PATH : SPEECH_SVG_PATH;
          ctx.scale(sw / 100, sh / 100);
          const p2d = new Path2D(pathStr);
          if (fill !== 'transparent') {
            ctx.fillStyle = fill;
            ctx.fill(p2d);
          }
          if (stroke && strokePx > 0) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = (strokePx * 100) / Math.max(sw, sh);
            ctx.stroke(p2d);
          }
          ctx.restore();
          ctx.restore();
          continue;
        } else if (sl.shapeKind === 'circle') {
          ctx.beginPath();
          ctx.ellipse(sw / 2, sh / 2, sw / 2, sh / 2, 0, 0, Math.PI * 2);
        } else if (sl.shapeKind === 'badge') {
          drawRoundedRect(ctx, 0, sh * 0.25, sw, sh * 0.5, sh * 0.25);
        } else {
          drawRoundedRect(ctx, 0, 0, sw, sh, (sl.borderRadius || 16) * scaleRef);
        }

        if (fill !== 'transparent') {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        if (stroke && strokePx > 0) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = strokePx;
          if (sl.strokeStyle === 'dashed') ctx.setLineDash([12 * scaleRef, 8 * scaleRef]);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
