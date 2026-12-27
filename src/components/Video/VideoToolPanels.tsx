import React, { useRef, useState } from 'react';
import { LUTS_MANIFEST } from '../../data/assetsManifest';
import { QUICK_CARD_PALETTES, SPEED_PRESETS, TEXT_ANIM_PRESETS, TRANSITION_PRESETS, VIDEO_FONTS } from '../../data/videoEffects';
import { DEFAULT_ADJUSTMENTS, PhotoAdjustments, ShapeKind, ShapeLayer, TextLayer } from '../../types/scrl';
import { AudioClipItem, TextAnimId, TimedOverlayItem, TransitionId, VideoProjectState, VideoSegment } from '../../types/video';
import { formatTimeUs } from '../../engine/time';
import { SHAPE_CATALOG } from '../../utils/shapes';
import { ShapeGraphic } from '../Canvas/ShapeGraphic';
import {
  Upload,
  Sparkles,
  Plus,
  RotateCcw,
  Scissors,
  Wand2,
  CopyCheck,
  Music,
  Mic,
  Type,
  Film,
  Image as ImageIcon,
  Check,
  ChevronDown,
  ChevronRight,
  Camera,
} from 'lucide-react';

export type VideoToolTab = 'media' | 'filters' | 'adjust' | 'text' | 'shapes' | 'transitions' | 'audio';

interface VideoToolPanelsProps {
  activeTab: VideoToolTab;
  project: VideoProjectState;
  selectedMain: VideoSegment | null;
  selectedOverlay: TimedOverlayItem | null;
  selectedAudio: AudioClipItem | null;
  onImportMediaFiles: (files: FileList | null) => void;
  onImportAudioFile: (file: File | null, role: AudioClipItem['role']) => void;
  onAddTitleCard: (label: string, bg: string, textColor: string) => void;
  onAdjustChange: (patch: Partial<PhotoAdjustments>, coalesceKey?: string) => void;
  onResetAdjust: () => void;
  onApplyAdjustAll: () => void;
  onSpeedChange: (speed: number) => void;
  onFlipH: () => void;
  onClipVolumeChange: (volume: number) => void;
  onSetTransition: (presetId: TransitionId, durationMs: number) => void;
  onAddTextOverlay: (text: string, fontFamily: string, color: string, bg: string) => void;
  onUpdateOverlayLayer: (patch: Partial<TextLayer | ShapeLayer>, coalesceKey?: string) => void;
  onUpdateOverlayAnim: (enterAnim: TextAnimId, exitAnim: TextAnimId) => void;
  onAddShapeOverlay: (kind: ShapeKind, preset?: Partial<ShapeLayer>) => void;
  onUpdateAudioClip: (patch: Partial<AudioClipItem>, coalesceKey?: string) => void;
  onMasterGainChange: (gain: number) => void;
  onGrabFrame?: () => void;
  onGestureEnd: () => void;
}

const ONE_TAP_LOOKS: { id: string; label: string; desc: string; patch: Partial<PhotoAdjustments> }[] = [
  { id: 'auto', label: 'Auto Fix', desc: 'Balanced pop', patch: { exposure: 8, contrast: 14, vibrance: 16, warmth: 6, vignette: 14 } },
  { id: 'vibrant', label: 'Vibrant', desc: 'Punchy color', patch: { contrast: 12, saturation: 22, vibrance: 24, exposure: 4 } },
  { id: 'warm', label: 'Warm Film', desc: 'Golden glow', patch: { warmth: 26, contrast: 8, shadows: 14, grain: 14, vignette: 18 } },
  { id: 'moody', label: 'Moody', desc: 'Rich shadows', patch: { exposure: -8, contrast: 22, saturation: -14, highlights: -16, vignette: 28 } },
  { id: 'bw', label: 'Crisp B&W', desc: 'Classic mono', patch: { grayscale: 100, contrast: 26, grain: 12 } },
];

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (val: number) => void;
  onEnd: () => void;
}> = ({ label, value, min, max, step = 1, suffix = '', onChange, onEnd }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="font-semibold text-[#5c5868] dark:text-[#c9c3d8]">{label}</span>
      <span className="font-mono text-[#9895a3] dark:text-[#7f7792]">
        {value > 0 && min < 0 ? '+' : ''}
        {value}
        {suffix}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      onPointerUp={onEnd}
      onTouchEnd={onEnd}
      className="w-full"
    />
  </div>
);

export const VideoToolPanels: React.FC<VideoToolPanelsProps> = ({
  activeTab,
  project,
  selectedMain,
  selectedOverlay,
  selectedAudio,
  onImportMediaFiles,
  onImportAudioFile,
  onAddTitleCard,
  onAdjustChange,
  onResetAdjust,
  onApplyAdjustAll,
  onSpeedChange,
  onFlipH,
  onClipVolumeChange,
  onSetTransition,
  onAddTextOverlay,
  onUpdateOverlayLayer,
  onUpdateOverlayAnim,
  onAddShapeOverlay,
  onUpdateAudioClip,
  onMasterGainChange,
  onGrabFrame,
  onGestureEnd,
}) => {
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const [lutCat, setLutCat] = useState('All');
  const [cardLabel, setCardLabel] = useState('NEW REEL');
  const [audioRole, setAudioRole] = useState<AudioClipItem['role']>('music');
  const [showFineSliders, setShowFineSliders] = useState(false);
  const [showChromaSection, setShowChromaSection] = useState(false);

  const adj = selectedMain?.adjustments || DEFAULT_ADJUSTMENTS;
  const accentBtn = 'bg-gradient-to-r from-[#f47ca4] to-[#b8a6f8] hover:opacity-95 shadow-morfy-rose';
  const activeRing = 'border-[#f47ca4] bg-[#fdeaf1] dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3]';

  if (activeTab === 'media') {
    return (
      <div className="p-4 space-y-4 pb-8">
        <div>
          <h3 className="text-sm font-bold text-[#1f1e24] dark:text-white">Add &amp; Clip Controls</h3>
          <p className="text-xs text-[#777382] dark:text-[#a69fb8] mt-0.5">
            Drop videos or photos right from your device. Zero uploads, private &amp; fast.
          </p>
        </div>

        <input
          ref={mediaInputRef}
          type="file"
          data-input="video-media-file"
          multiple
          accept="video/*,image/*"
          className="hidden"
          onChange={(e) => {
            onImportMediaFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          data-action="video-import-media"
          onClick={() => mediaInputRef.current?.click()}
          className={`w-full py-3.5 px-4 rounded-full text-white font-bold text-xs flex items-center justify-center gap-2 transition-transform active:scale-[0.98] min-h-[46px] ${accentBtn}`}
        >
          <Upload className="w-4 h-4" />
          Add Video or Photo from Device
        </button>

        {/* Friendly Quick Guide (only when empty) */}
        {project.timeline.main.length === 0 && (
          <div className="rounded-2xl border border-[#ece8f1] dark:border-[#2a233d] bg-[#faf8fb] dark:bg-[#1f1930]/60 p-3 space-y-1.5 text-[11px] text-[#5c5868] dark:text-[#c9c3d8]">
            <p className="font-bold text-[#1f1e24] dark:text-white">3 simple steps:</p>
            <p>1. Pick clips or try a Title Card below</p>
            <p>2. Drag the edges to trim, tap Split to cut</p>
            <p>3. Hit Export for crisp MP4 — no watermark</p>
          </div>
        )}

        <div className="space-y-2.5 pt-2 border-t border-[#ece8f1] dark:border-[#2a233d]">
          <div className="flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-[#f47ca4]" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5c5868] dark:text-[#c9c3d8]">
              Quick Title Card (3s)
            </span>
          </div>
          <input
            type="text"
            value={cardLabel}
            onChange={(e) => setCardLabel(e.target.value)}
            placeholder="Card headline..."
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#faf8fb] dark:bg-[#0e0b16] border border-[#ece8f1] dark:border-[#2a233d] text-xs text-[#1f1e24] dark:text-white focus:outline-none focus:border-[#f47ca4]"
          />
          <div className="grid grid-cols-2 gap-2">
            {QUICK_CARD_PALETTES.map((pal) => (
              <button
                key={pal.id}
                type="button"
                data-action={`add-title-card-${pal.id}`}
                onClick={() => onAddTitleCard(cardLabel.trim() || pal.label, pal.bg, pal.text)}
                className="p-2.5 rounded-2xl border border-[#ece8f1] dark:border-[#2a233d] hover:border-[#f47ca4]/60 text-left flex items-center gap-2 bg-white dark:bg-[#1f1930]/60 transition-colors min-h-[44px]"
              >
                <span
                  className="w-7 h-7 rounded-lg shrink-0 border border-black/10 dark:border-white/15"
                  style={{ background: pal.bg }}
                />
                <span className="text-[11px] font-bold text-[#1f1e24] dark:text-[#f6f3fa] truncate">{pal.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Selected Clip Quick Controls */}
        {selectedMain && (
          <div className="space-y-3 pt-3 border-t border-[#ece8f1] dark:border-[#2a233d]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5c5868] dark:text-[#c9c3d8] block truncate">
              Editing · {selectedMain.name}
            </span>
            <div>
              <span className="text-[11px] text-[#777382] dark:text-[#a69fb8] font-semibold block mb-1.5">Clip Speed</span>
              <div className="grid grid-cols-4 gap-1.5">
                {SPEED_PRESETS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => onSpeedChange(sp)}
                    className={`py-2 rounded-full text-[11px] font-bold border transition-colors ${
                      Math.abs(selectedMain.speed - sp) < 0.01
                        ? activeRing
                        : 'border-[#ece8f1] dark:border-[#2a233d] text-[#5c5868] dark:text-[#c9c3d8] hover:border-[#f47ca4]/50'
                    }`}
                  >
                    {sp}×
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onFlipH}
                className="flex-1 py-2.5 rounded-full border border-[#ece8f1] dark:border-[#2a233d] text-xs font-bold text-[#1f1e24] dark:text-[#f6f3fa] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930]"
              >
                {selectedMain.flipH ? 'Unflip H' : 'Flip Horizontal'}
              </button>
              {onGrabFrame && (
                <button
                  type="button"
                  onClick={onGrabFrame}
                  className="flex-1 py-2.5 rounded-full border border-[#ece8f1] dark:border-[#2a233d] text-xs font-bold text-[#1f1e24] dark:text-[#f6f3fa] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] inline-flex items-center justify-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5 text-[#b8a6f8]" />
                  Save Frame
                </button>
              )}
            </div>
            {selectedMain.kind === 'video' && (
              <SliderRow
                label="Clip Audio Volume"
                value={Math.round(selectedMain.volume * 100)}
                min={0}
                max={200}
                suffix="%"
                onChange={(v) => onClipVolumeChange(v / 100)}
                onEnd={onGestureEnd}
              />
            )}
          </div>
        )}

        {/* Imported Bin */}
        {Object.keys(project.assets).length > 0 && (
          <div className="pt-3 border-t border-[#ece8f1] dark:border-[#2a233d]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#9895a3] dark:text-[#7f7792] block mb-2">
              Project Bin ({Object.keys(project.assets).length})
            </span>
            <div className="space-y-1.5">
              {Object.values(project.assets).map((asset) => (
                <div
                  key={asset.id}
                  className="px-2.5 py-2 rounded-2xl bg-[#faf8fb] dark:bg-[#1f1930]/60 border border-[#ece8f1] dark:border-[#2a233d] flex items-center gap-2 text-[11px]"
                >
                  {asset.kind === 'video' ? (
                    <Film className="w-3.5 h-3.5 text-[#f47ca4] shrink-0" />
                  ) : asset.kind === 'audio' ? (
                    <Music className="w-3.5 h-3.5 text-[#8bc6f8] shrink-0" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5 text-[#b8a6f8] shrink-0" />
                  )}
                  <span className="truncate flex-1 text-[#1f1e24] dark:text-[#f6f3fa]">{asset.name}</span>
                  <span className="font-mono text-[10px] text-[#9895a3] dark:text-[#7f7792]">{formatTimeUs(asset.durationUs)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'filters') {
    const cats = ['All', 'Cinematic', 'Vintage', 'Film', 'Golden', 'Black & White', 'Travel'];
    const filtered = lutCat === 'All' ? LUTS_MANIFEST : LUTS_MANIFEST.filter((l) => l.category === lutCat);
    return (
      <div className="p-4 space-y-4 pb-8">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#1f1e24] dark:text-white">1-Tap Film Filters</h3>
            <p className="text-xs text-[#777382] dark:text-[#a69fb8]">Tap any look to grade your clip instantly.</p>
          </div>
          {selectedMain && (
            <button
              type="button"
              onClick={onApplyAdjustAll}
              title="Apply grade to all clips"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#f5f2f8] dark:bg-[#1f1930] hover:bg-[#fdeaf1] dark:hover:bg-[#341a2b] text-[10px] font-bold text-[#5c5868] dark:text-[#c9c3d8] shrink-0"
            >
              <CopyCheck className="w-3 h-3" />
              All Clips
            </button>
          )}
        </div>

        {!selectedMain && (
          <p className="text-xs text-[#a1486b] dark:text-[#f9a6c3] bg-[#fdeaf1] dark:bg-[#341a2b]/60 border border-[#f47ca4]/30 p-3 rounded-2xl">
            Add or tap a clip on the timeline first to apply a film look.
          </p>
        )}

        <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-1">
          {cats.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setLutCat(c)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 border transition-colors ${
                lutCat === c ? activeRing : 'border-[#ece8f1] dark:border-[#2a233d] text-[#777382] dark:text-[#a69fb8]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {selectedMain && adj.activeLutId && (
          <SliderRow
            label="Filter Strength"
            value={adj.lutIntensity ?? 100}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => onAdjustChange({ lutIntensity: v }, 'lut-int')}
            onEnd={onGestureEnd}
          />
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!selectedMain}
            onClick={() => onAdjustChange({ activeLutId: null })}
            className={`p-3 rounded-2xl border text-left text-xs font-bold disabled:opacity-40 ${
              !adj.activeLutId ? activeRing : 'border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#1f1930]/60 text-[#5c5868] dark:text-[#c9c3d8]'
            }`}
          >
            Original
          </button>
          {filtered.map((lut) => {
            const active = adj.activeLutId === lut.id;
            return (
              <button
                key={lut.id}
                type="button"
                data-video-lut={lut.id}
                disabled={!selectedMain}
                onClick={() => onAdjustChange({ activeLutId: lut.id, lutIntensity: 100 })}
                className={`p-2.5 rounded-2xl border text-left transition-all disabled:opacity-40 ${
                  active ? activeRing : 'border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#1f1930]/60 hover:border-[#f47ca4]/50'
                }`}
              >
                <div className="flex h-4 rounded-md overflow-hidden mb-1.5">
                  {lut.previewColors.map((hex, i) => (
                    <span key={i} className="flex-1" style={{ background: hex }} />
                  ))}
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-[#1f1e24] dark:text-[#f6f3fa] truncate">{lut.name}</span>
                  {active && <Check className="w-3 h-3 text-[#f47ca4] shrink-0" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeTab === 'adjust') {
    return (
      <div className="p-4 space-y-4 pb-8">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#1f1e24] dark:text-white">Color &amp; Light</h3>
            <p className="text-xs text-[#777382] dark:text-[#a69fb8]">Start with a 1-tap preset, fine-tune if needed.</p>
          </div>
          {selectedMain && (
            <button
              type="button"
              onClick={onResetAdjust}
              className="p-2 rounded-full bg-[#f5f2f8] dark:bg-[#1f1930] hover:bg-[#fdeaf1] dark:hover:bg-[#341a2b] text-[#5c5868] dark:text-[#c9c3d8]"
              title="Reset adjustments"
              aria-label="Reset adjustments"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {!selectedMain ? (
          <p className="text-xs text-[#a1486b] dark:text-[#f9a6c3] bg-[#fdeaf1] dark:bg-[#341a2b]/60 border border-[#f47ca4]/30 p-3 rounded-2xl">
            Tap a clip on the timeline to enhance color or remove a green screen.
          </p>
        ) : (
          <>
            {/* Beginner-Friendly 1-Tap Look Presets */}
            <div className="grid grid-cols-2 gap-2">
              {ONE_TAP_LOOKS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onAdjustChange({ ...DEFAULT_ADJUSTMENTS, ...preset.patch })}
                  className="p-2.5 rounded-2xl border border-[#ece8f1] dark:border-[#2a233d] hover:border-[#f47ca4]/60 bg-white dark:bg-[#1f1930]/60 text-left transition-colors"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1f1e24] dark:text-white">
                    <Wand2 className="w-3 h-3 text-[#f47ca4]" />
                    <span>{preset.label}</span>
                  </div>
                  <span className="text-[10px] text-[#777382] dark:text-[#a69fb8] block mt-0.5">{preset.desc}</span>
                </button>
              ))}
            </div>

            {/* Everyday Sliders (always quick to reach) */}
            <div className="space-y-3 pt-1">
              <SliderRow label="Brightness" value={adj.brightness} min={-100} max={100} onChange={(v) => onAdjustChange({ brightness: v }, 'bri')} onEnd={onGestureEnd} />
              <SliderRow label="Contrast" value={adj.contrast} min={-100} max={100} onChange={(v) => onAdjustChange({ contrast: v }, 'con')} onEnd={onGestureEnd} />
              <SliderRow label="Color Boost (Saturation)" value={adj.saturation} min={-100} max={100} onChange={(v) => onAdjustChange({ saturation: v }, 'sat')} onEnd={onGestureEnd} />
            </div>

            {/* Collapsible Pro Fine-Tuning */}
            <div className="border-t border-[#ece8f1] dark:border-[#2a233d] pt-2">
              <button
                type="button"
                onClick={() => setShowFineSliders((s) => !s)}
                className="w-full py-2 flex items-center justify-between text-xs font-bold text-[#5c5868] dark:text-[#c9c3d8] hover:text-[#1f1e24] dark:hover:text-white"
              >
                <span>Fine-tune (Exposure, Warmth, Grain...)</span>
                {showFineSliders ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
              {showFineSliders && (
                <div className="space-y-3 pt-2">
                  <SliderRow label="Exposure" value={adj.exposure} min={-100} max={100} onChange={(v) => onAdjustChange({ exposure: v }, 'exp')} onEnd={onGestureEnd} />
                  <SliderRow label="Vibrance" value={adj.vibrance} min={-100} max={100} onChange={(v) => onAdjustChange({ vibrance: v }, 'vib')} onEnd={onGestureEnd} />
                  <SliderRow label="Warmth" value={adj.warmth} min={-100} max={100} onChange={(v) => onAdjustChange({ warmth: v }, 'warm')} onEnd={onGestureEnd} />
                  <SliderRow label="Highlights" value={adj.highlights} min={-100} max={100} onChange={(v) => onAdjustChange({ highlights: v }, 'hi')} onEnd={onGestureEnd} />
                  <SliderRow label="Shadows" value={adj.shadows} min={-100} max={100} onChange={(v) => onAdjustChange({ shadows: v }, 'sh')} onEnd={onGestureEnd} />
                  <SliderRow label="Film Grain" value={adj.grain} min={0} max={100} onChange={(v) => onAdjustChange({ grain: v }, 'grn')} onEnd={onGestureEnd} />
                  <SliderRow label="Vignette" value={adj.vignette} min={0} max={100} onChange={(v) => onAdjustChange({ vignette: v }, 'vig')} onEnd={onGestureEnd} />
                </div>
              )}
            </div>

            {/* Collapsible Chroma Key */}
            <div className="border-t border-[#ece8f1] dark:border-[#2a233d] pt-2">
              <button
                type="button"
                onClick={() => setShowChromaSection((s) => !s)}
                className="w-full py-2 flex items-center justify-between text-xs font-bold text-[#5c5868] dark:text-[#c9c3d8] hover:text-[#1f1e24] dark:hover:text-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-emerald-500" />
                  Green Screen / Chroma Key
                  {adj.chromaKeyEnabled && (
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">ON</span>
                  )}
                </span>
                {showChromaSection ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
              {showChromaSection && (
                <div className="space-y-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onAdjustChange({ chromaKeyEnabled: !adj.chromaKeyEnabled })}
                    className={`w-full py-2 rounded-full text-xs font-bold border ${
                      adj.chromaKeyEnabled
                        ? 'bg-emerald-500/15 border-emerald-400 text-emerald-700 dark:text-emerald-200'
                        : 'border-[#ece8f1] dark:border-[#2a233d] text-[#5c5868] dark:text-[#c9c3d8]'
                    }`}
                  >
                    {adj.chromaKeyEnabled ? 'Turn Chroma Key OFF' : 'Enable Chroma Key'}
                  </button>
                  {adj.chromaKeyEnabled && (
                    <div className="space-y-2.5">
                      <div className="flex gap-2">
                        {[
                          { label: 'Green', hex: '#00b140' },
                          { label: 'Blue', hex: '#0047bb' },
                          { label: 'Black', hex: '#000000' },
                        ].map((p) => (
                          <button
                            key={p.hex}
                            type="button"
                            onClick={() => onAdjustChange({ chromaKeyColor: p.hex })}
                            className={`flex-1 py-1.5 rounded-full border text-[10px] font-bold flex items-center justify-center gap-1.5 ${
                              adj.chromaKeyColor === p.hex ? activeRing : 'border-[#ece8f1] dark:border-[#2a233d] text-[#5c5868] dark:text-[#c9c3d8]'
                            }`}
                          >
                            <span className="w-3 h-3 rounded-full border border-black/15" style={{ background: p.hex }} />
                            {p.label}
                          </button>
                        ))}
                      </div>
                      <SliderRow label="Similarity" value={adj.chromaKeySimilarity ?? 38} min={0} max={100} onChange={(v) => onAdjustChange({ chromaKeySimilarity: v }, 'ck-sim')} onEnd={onGestureEnd} />
                      <SliderRow label="Smoothness" value={adj.chromaKeySmoothness ?? 14} min={0} max={50} onChange={(v) => onAdjustChange({ chromaKeySmoothness: v }, 'ck-sm')} onEnd={onGestureEnd} />
                      <SliderRow label="Spill Suppression" value={adj.chromaKeySpill ?? 40} min={0} max={100} onChange={(v) => onAdjustChange({ chromaKeySpill: v }, 'ck-sp')} onEnd={onGestureEnd} />
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  if (activeTab === 'text') {
    const activeText = selectedOverlay?.layer.type === 'text' ? (selectedOverlay.layer as TextLayer) : null;
    return (
      <div className="p-4 space-y-4 pb-8">
        <div>
          <h3 className="text-sm font-bold text-[#1f1e24] dark:text-white">Text &amp; Captions</h3>
          <p className="text-xs text-[#777382] dark:text-[#a69fb8]">Tap a preset, then drag it right on the video.</p>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            data-action="video-add-headline"
            onClick={() => onAddTextOverlay('CREATE BEYOND LIMITS', 'Bebas Neue', '#ffffff', 'rgba(0,0,0,0.45)')}
            className="w-full p-3 rounded-2xl border border-[#ece8f1] dark:border-[#2a233d] hover:border-[#b8a6f8] bg-white dark:bg-[#1f1930]/60 text-left flex items-center justify-between min-h-[48px]"
          >
            <div>
              <span className="text-sm font-extrabold text-[#1f1e24] dark:text-white block">Add Bold Hook Title</span>
              <span className="text-[10px] text-[#777382] dark:text-[#a69fb8]">Bebas Neue · Pop Animation</span>
            </div>
            <Plus className="w-4 h-4 text-[#b8a6f8]" />
          </button>
          <button
            type="button"
            onClick={() => onAddTextOverlay('your caption goes here', 'Inter', '#1f1e24', '#ffffff')}
            className="w-full p-3 rounded-2xl border border-[#ece8f1] dark:border-[#2a233d] hover:border-[#b8a6f8] bg-white dark:bg-[#1f1930]/60 text-left flex items-center justify-between min-h-[48px]"
          >
            <div>
              <span className="text-sm font-bold text-[#1f1e24] dark:text-white block">Add Caption Pill</span>
              <span className="text-[10px] text-[#777382] dark:text-[#a69fb8]">Inter · High-Contrast Pill</span>
            </div>
            <Plus className="w-4 h-4 text-[#b8a6f8]" />
          </button>
        </div>

        {activeText && selectedOverlay && (
          <div className="space-y-3 pt-3 border-t border-[#ece8f1] dark:border-[#2a233d]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1f1e24] dark:text-white">
              <Type className="w-3.5 h-3.5 text-[#b8a6f8]" />
              Edit Selected Text
            </div>
            <textarea
              rows={2}
              value={activeText.text}
              onChange={(e) => onUpdateOverlayLayer({ text: e.target.value }, 'ov-text')}
              className="w-full px-3 py-2 rounded-2xl bg-[#faf8fb] dark:bg-[#0e0b16] border border-[#ece8f1] dark:border-[#2a233d] text-xs text-[#1f1e24] dark:text-white focus:outline-none focus:border-[#b8a6f8]"
            />
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#777382] dark:text-[#a69fb8] block mb-1.5">
                Font
              </label>
              <select
                value={activeText.fontFamily}
                onChange={(e) => onUpdateOverlayLayer({ fontFamily: e.target.value })}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#faf8fb] dark:bg-[#0e0b16] border border-[#ece8f1] dark:border-[#2a233d] text-xs text-[#1f1e24] dark:text-white"
              >
                {VIDEO_FONTS.map((f) => (
                  <option key={f.family} value={f.family}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <SliderRow
              label="Font Size"
              value={activeText.fontSize}
              min={20}
              max={120}
              suffix="px"
              onChange={(v) => onUpdateOverlayLayer({ fontSize: v }, 'ov-fs')}
              onEnd={onGestureEnd}
            />
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-[#777382] dark:text-[#a69fb8] font-bold flex flex-col gap-1">
                Text Color
                <input
                  type="color"
                  value={activeText.color.startsWith('#') ? activeText.color : '#ffffff'}
                  onChange={(e) => onUpdateOverlayLayer({ color: e.target.value }, 'ov-col')}
                  className="w-full h-9 rounded-xl border border-[#ece8f1] dark:border-[#2a233d] bg-transparent cursor-pointer"
                />
              </label>
              <label className="text-[10px] text-[#777382] dark:text-[#a69fb8] font-bold flex flex-col gap-1">
                Pill Background
                <button
                  type="button"
                  onClick={() =>
                    onUpdateOverlayLayer({
                      backgroundColor:
                        activeText.backgroundColor === 'transparent' ? 'rgba(0,0,0,0.65)' : 'transparent',
                    })
                  }
                  className="h-9 rounded-xl border border-[#ece8f1] dark:border-[#2a233d] text-[11px] font-bold text-[#1f1e24] dark:text-[#f6f3fa] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930]"
                >
                  {activeText.backgroundColor === 'transparent' ? 'None' : 'Pill ON'}
                </button>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-[#777382] dark:text-[#a69fb8] font-bold block mb-1">Enter Style</span>
                <select
                  value={selectedOverlay.enterAnim}
                  onChange={(e) => onUpdateOverlayAnim(e.target.value as TextAnimId, selectedOverlay.exitAnim)}
                  className="w-full px-2 py-2 rounded-xl bg-[#faf8fb] dark:bg-[#0e0b16] border border-[#ece8f1] dark:border-[#2a233d] text-[11px] text-[#1f1e24] dark:text-white"
                >
                  {TEXT_ANIM_PRESETS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.id === 'none' ? 'Instant' : a.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="text-[10px] text-[#777382] dark:text-[#a69fb8] font-bold block mb-1">Exit Style</span>
                <select
                  value={selectedOverlay.exitAnim}
                  onChange={(e) => onUpdateOverlayAnim(selectedOverlay.enterAnim, e.target.value as TextAnimId)}
                  className="w-full px-2 py-2 rounded-xl bg-[#faf8fb] dark:bg-[#0e0b16] border border-[#ece8f1] dark:border-[#2a233d] text-[11px] text-[#1f1e24] dark:text-white"
                >
                  {TEXT_ANIM_PRESETS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.id === 'none' ? 'Instant' : a.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'shapes') {
    const activeShape = selectedOverlay?.layer.type === 'shape' ? (selectedOverlay.layer as ShapeLayer) : null;
    return (
      <div className="p-4 space-y-4 pb-8">
        <div>
          <h3 className="text-sm font-bold text-[#1f1e24] dark:text-white">Shapes &amp; Stickers</h3>
          <p className="text-xs text-[#777382] dark:text-[#a69fb8]">All 14 crisp vector shapes shared with Photo Editor.</p>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-2 gap-2">
          {SHAPE_CATALOG.map((item) => (
            <button
              key={item.kind}
              type="button"
              onClick={() => onAddShapeOverlay(item.kind, item.preset)}
              className="p-2.5 rounded-2xl border border-[#ece8f1] dark:border-[#2a233d] hover:border-[#f47ca4] bg-white dark:bg-[#1f1930]/60 flex flex-col items-center gap-1.5 transition-colors"
            >
              <div className="w-8 h-8 flex items-center justify-center">
                <ShapeGraphic
                  shapeKind={item.kind}
                  fill={item.preset.fill === '#ffffff' ? '#b8a6f8' : item.preset.fill || '#f47ca4'}
                  stroke={item.preset.stroke || 'transparent'}
                  strokeWidth={item.kind === 'speech' ? 3 : 0}
                  thumbnail
                />
              </div>
              <span className="text-[10px] font-bold text-[#5c5868] dark:text-[#c9c3d8] truncate max-w-full">{item.label}</span>
            </button>
          ))}
        </div>

        {activeShape && (
          <div className="space-y-3 pt-3 border-t border-[#ece8f1] dark:border-[#2a233d]">
            <label className="text-[10px] font-bold uppercase text-[#777382] dark:text-[#a69fb8] block">
              Shape Fill Color
              <input
                type="color"
                value={activeShape.fill.startsWith('#') ? activeShape.fill : '#f47ca4'}
                onChange={(e) => onUpdateOverlayLayer({ fill: e.target.value }, 'sh-fill')}
                className="w-full h-9 mt-1 rounded-xl border border-[#ece8f1] dark:border-[#2a233d] bg-transparent cursor-pointer"
              />
            </label>
            <SliderRow
              label="Size"
              value={Math.round((activeShape.width || 0.25) * 100)}
              min={8}
              max={90}
              suffix="%"
              onChange={(v) => onUpdateOverlayLayer({ width: v / 100, height: v / 100 }, 'sh-sz')}
              onEnd={onGestureEnd}
            />
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'transitions') {
    const isLast =
      !selectedMain ||
      project.timeline.main.findIndex((s) => s.id === selectedMain.id) ===
        project.timeline.main.length - 1;
    const currentId: TransitionId = selectedMain?.transitionOut?.presetId || 'cut';
    const currentMs = Math.round((selectedMain?.transitionOut?.durationUs || 500_000) / 1000);

    return (
      <div className="p-4 space-y-4 pb-8">
        <div>
          <h3 className="text-sm font-bold text-[#1f1e24] dark:text-white">Smooth Transitions</h3>
          <p className="text-xs text-[#777382] dark:text-[#a69fb8]">Pick how one clip flows into the next.</p>
        </div>

        {isLast ? (
          <p className="text-xs text-[#a1486b] dark:text-[#f9a6c3] bg-[#fdeaf1] dark:bg-[#341a2b]/60 border border-[#f47ca4]/30 p-3 rounded-2xl">
            Add 2 or more clips, then tap the sparkle button between them to pick a transition.
          </p>
        ) : (
          <>
            <div className="space-y-2">
              {TRANSITION_PRESETS.map((tr) => {
                const active = currentId === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    data-transition-preset={tr.id}
                    onClick={() => onSetTransition(tr.id, tr.defaultDurationUs / 1000 || 500)}
                    className={`w-full p-3 rounded-2xl border text-left transition-colors ${
                      active ? activeRing : 'border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#1f1930]/60 hover:border-[#f47ca4]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#1f1e24] dark:text-white flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f47ca4]" />
                        {tr.label}
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-[#f47ca4]" />}
                    </div>
                    <p className="text-[10px] text-[#777382] dark:text-[#a69fb8] mt-0.5">{tr.desc}</p>
                  </button>
                );
              })}
            </div>
            {currentId !== 'cut' && (
              <SliderRow
                label="Duration"
                value={currentMs}
                min={150}
                max={1500}
                step={50}
                suffix="ms"
                onChange={(v) => onSetTransition(currentId, v)}
                onEnd={onGestureEnd}
              />
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 pb-8">
      <div>
        <h3 className="text-sm font-bold text-[#1f1e24] dark:text-white">Music &amp; Voiceover</h3>
        <p className="text-xs text-[#777382] dark:text-[#a69fb8]">Music automatically dips under voiceover clips.</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setAudioRole('music')}
          className={`py-2.5 rounded-full border text-xs font-bold flex items-center justify-center gap-1.5 ${
            audioRole === 'music' ? 'border-[#8bc6f8] bg-[#e8f3ff] dark:bg-[#172638] text-[#2868ab] dark:text-[#a7d5fb]' : 'border-[#ece8f1] dark:border-[#2a233d] text-[#777382] dark:text-[#a69fb8]'
          }`}
        >
          <Music className="w-3.5 h-3.5" /> Music
        </button>
        <button
          type="button"
          onClick={() => setAudioRole('voiceover')}
          className={`py-2.5 rounded-full border text-xs font-bold flex items-center justify-center gap-1.5 ${
            audioRole === 'voiceover' ? activeRing : 'border-[#ece8f1] dark:border-[#2a233d] text-[#777382] dark:text-[#a69fb8]'
          }`}
        >
          <Mic className="w-3.5 h-3.5" /> Voiceover
        </button>
      </div>

      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          onImportAudioFile(e.target.files?.[0] || null, audioRole);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => audioInputRef.current?.click()}
        className={`w-full py-3 px-4 rounded-full text-white font-bold text-xs flex items-center justify-center gap-2 min-h-[44px] ${accentBtn}`}
      >
        <Upload className="w-3.5 h-3.5" />
        Add {audioRole === 'voiceover' ? 'Voiceover' : 'Music'} Audio
      </button>

      <SliderRow
        label="Master Volume"
        value={Math.round((project.timeline.masterGain ?? 1) * 100)}
        min={0}
        max={200}
        suffix="%"
        onChange={(v) => onMasterGainChange(v / 100)}
        onEnd={onGestureEnd}
      />

      {selectedAudio && (
        <div className="space-y-3 pt-3 border-t border-[#ece8f1] dark:border-[#2a233d]">
          <span className="text-[11px] font-bold text-[#1f1e24] dark:text-[#f6f3fa] block truncate">
            Selected: {selectedAudio.name}
          </span>
          <SliderRow
            label="Track Volume"
            value={Math.round(selectedAudio.volume * 100)}
            min={0}
            max={200}
            suffix="%"
            onChange={(v) => onUpdateAudioClip({ volume: v / 100 }, 'aud-vol')}
            onEnd={onGestureEnd}
          />
          <SliderRow
            label="Fade In"
            value={Math.round(selectedAudio.fadeInUs / 1000)}
            min={0}
            max={3000}
            step={50}
            suffix="ms"
            onChange={(v) => onUpdateAudioClip({ fadeInUs: v * 1000 }, 'aud-fi')}
            onEnd={onGestureEnd}
          />
          <SliderRow
            label="Fade Out"
            value={Math.round(selectedAudio.fadeOutUs / 1000)}
            min={0}
            max={3000}
            step={50}
            suffix="ms"
            onChange={(v) => onUpdateAudioClip({ fadeOutUs: v * 1000 }, 'aud-fo')}
            onEnd={onGestureEnd}
          />
          {selectedAudio.role === 'music' && (
            <label className="flex items-center justify-between p-2.5 rounded-2xl border border-[#ece8f1] dark:border-[#2a233d] text-[11px] cursor-pointer">
              <span className="font-semibold text-[#1f1e24] dark:text-[#f6f3fa]">Auto-duck under voiceover</span>
              <input
                type="checkbox"
                checked={selectedAudio.duckUnderVoice}
                onChange={(e) => onUpdateAudioClip({ duckUnderVoice: e.target.checked })}
                className="accent-[#f47ca4]"
              />
            </label>
          )}
        </div>
      )}
    </div>
  );
};
