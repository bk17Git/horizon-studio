import React from 'react';
import { Layer, TextLayer } from '../../types/scrl';
import { Type, AlignLeft, AlignCenter, AlignRight, Bold, Italic, Palette } from 'lucide-react';

interface TextPanelProps {
  selectedLayer: Layer | null;
  onAddText: (text: string, fontSize: number, fontWeight: string, fontFamily: string) => void;
  onUpdateLayer: (layerId: string, updates: Partial<TextLayer>, commit?: boolean) => void;
  onCommit?: () => void;
}

const FONTS = [
  { name: 'Inter', family: 'Inter', category: 'Modern Sans' },
  { name: 'Instrument Serif', family: 'Instrument Serif', category: 'Magazine Serif' },
  { name: 'Cormorant Garamond', family: 'Cormorant Garamond', category: 'Editorial Serif' },
  { name: 'Pinyon Script', family: 'Pinyon Script', category: 'Coquette Script' },
  { name: 'Homemade Apple', family: 'Homemade Apple', category: 'Handwritten' },
  { name: 'Caveat', family: 'Caveat', category: 'Journal Script' },
  { name: 'Courier Prime', family: 'Courier Prime', category: 'Typewriter' },
  { name: 'Bebas Neue', family: 'Bebas Neue', category: 'Display Poster' },
  { name: 'Digital-7 Mono', family: 'Digital-7 Mono', category: 'Digicam LCD' },
  { name: 'Space Mono', family: 'Space Mono', category: 'Archival Mono' },
  { name: 'Playfair Display', family: 'Playfair Display', category: 'Classic Serif' },
  { name: 'Space Grotesk', family: 'Space Grotesk', category: 'Geometric' },
];

export const TextPanel: React.FC<TextPanelProps> = ({
  selectedLayer,
  onAddText,
  onUpdateLayer,
  onCommit,
}) => {
  const isTextSelected = selectedLayer?.type === 'text';
  const textLayer = isTextSelected ? (selectedLayer as TextLayer) : null;

  return (
    <div className="flex flex-col space-y-4 p-4 pb-10">
      <div className="shrink-0">
        <div className="flex items-center gap-1.5">
          <Type className="w-4 h-4 text-scrl-primary" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Typography</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Fonts and spacing controls for headlines, captions, and notes.
        </p>
      </div>

      {/* Quick Add Presets */}
      <div className="space-y-2">
        <button
          onClick={() => onAddText('EDITORIAL HEADLINE', 48, '800', 'Inter')}
          className="w-full p-3 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-scrl-primary dark:hover:border-scrl-accent bg-white dark:bg-slate-800/40 hover:bg-scrl-light/30 dark:hover:bg-slate-800/80 transition-all text-left shadow-sm group"
        >
          <span className="font-extrabold text-lg text-slate-900 dark:text-slate-100 block group-hover:text-scrl-primary dark:group-hover:text-scrl-accent transition-colors">
            Add Headline
          </span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500">Bold 48px · Modern Sans</span>
        </button>

        <button
          onClick={() => onAddText('Notes from the afternoon walk', 32, '600', 'Playfair Display')}
          className="w-full p-3 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-scrl-primary dark:hover:border-scrl-accent bg-white dark:bg-slate-800/40 hover:bg-scrl-light/30 dark:hover:bg-slate-800/80 transition-all text-left shadow-sm group"
        >
          <span className="font-serif italic text-base text-slate-800 dark:text-slate-200 block group-hover:text-scrl-primary dark:group-hover:text-scrl-accent transition-colors">
            Add Editorial Subtitle
          </span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500">Playfair Display Serif · 32px</span>
        </button>

        <button
          onClick={() =>
            onAddText(
              'Keep related moments together from one frame to the next.',
              20,
              '400',
              'Inter'
            )
          }
          className="w-full p-3 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-scrl-primary dark:hover:border-scrl-accent bg-white dark:bg-slate-800/40 hover:bg-scrl-light/30 dark:hover:bg-slate-800/80 transition-all text-left shadow-sm group"
        >
          <span className="text-xs text-slate-600 dark:text-slate-300 block line-clamp-1 group-hover:text-scrl-primary dark:group-hover:text-scrl-accent transition-colors">
            Add Body Paragraph
          </span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500">Regular 20px · Narrative</span>
        </button>
      </div>

      {/* Text Properties if Text Layer is selected */}
      {isTextSelected && textLayer && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">Edit Selected Text</span>

          {/* Text Content */}
          <div>
            <textarea
              value={textLayer.text}
              onChange={(e) => onUpdateLayer(textLayer.id, { text: e.target.value })}
              rows={3}
              className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-scrl-primary focus:ring-1 focus:ring-scrl-primary outline-none"
            />
          </div>

          {/* Font Family */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">Font Family</label>
            <select
              value={textLayer.fontFamily}
              onChange={(e) => onUpdateLayer(textLayer.id, { fontFamily: e.target.value })}
              className="w-full p-2 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl outline-none"
            >
              {FONTS.map((f) => (
                <option key={f.family} value={f.family}>
                  {f.name} ({f.category})
                </option>
              ))}
            </select>
          </div>

          {/* Font Size & Weight */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                Size: {textLayer.fontSize}px
              </label>
              <input
                type="range"
                min="12"
                max="120"
                value={textLayer.fontSize}
                onChange={(e) => onUpdateLayer(textLayer.id, { fontSize: Number(e.target.value) }, false)}
                onPointerUp={() => onCommit?.()}
                onTouchEnd={() => onCommit?.()}
                className="w-full cursor-pointer"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">Weight</label>
              <select
                value={textLayer.fontWeight}
                onChange={(e) => onUpdateLayer(textLayer.id, { fontWeight: e.target.value })}
                className="w-full p-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl outline-none"
              >
                <option value="400">Regular (400)</option>
                <option value="600">Semibold (600)</option>
                <option value="800">Bold (800)</option>
                <option value="900">Black (900)</option>
              </select>
            </div>
          </div>

          {/* Alignment & Styles */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                onClick={() => onUpdateLayer(textLayer.id, { textAlign: 'left' })}
                className={`p-1.5 rounded-lg transition-colors ${
                  textLayer.textAlign === 'left' ? 'bg-white dark:bg-slate-700 text-scrl-primary dark:text-scrl-accent shadow-sm' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onUpdateLayer(textLayer.id, { textAlign: 'center' })}
                className={`p-1.5 rounded-lg transition-colors ${
                  textLayer.textAlign === 'center' ? 'bg-white dark:bg-slate-700 text-scrl-primary dark:text-scrl-accent shadow-sm' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onUpdateLayer(textLayer.id, { textAlign: 'right' })}
                className={`p-1.5 rounded-lg transition-colors ${
                  textLayer.textAlign === 'right' ? 'bg-white dark:bg-slate-700 text-scrl-primary dark:text-scrl-accent shadow-sm' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <AlignRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  onUpdateLayer(textLayer.id, {
                    fontStyle: textLayer.fontStyle === 'italic' ? 'normal' : 'italic',
                  })
                }
                className={`p-1.5 rounded-xl border ${
                  textLayer.fontStyle === 'italic'
                    ? 'border-scrl-primary bg-scrl-light dark:bg-scrl-dark/30 text-scrl-primary dark:text-scrl-accent'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Italic className="w-4 h-4" />
              </button>

              <button
                onClick={() =>
                  onUpdateLayer(textLayer.id, {
                    textDecoration: textLayer.textDecoration === 'underline' ? 'none' : 'underline',
                  })
                }
                title="Underline"
                className={`px-2 py-1.5 rounded-xl border text-xs font-bold underline ${
                  textLayer.textDecoration === 'underline'
                    ? 'border-scrl-primary bg-scrl-light dark:bg-scrl-dark/30 text-scrl-primary dark:text-scrl-accent'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                U
              </button>

              <button
                onClick={() =>
                  onUpdateLayer(
                    textLayer.id,
                    textLayer.backgroundColor && textLayer.backgroundColor !== 'transparent'
                      ? { backgroundColor: 'transparent', backgroundPadding: 0 }
                      : { backgroundColor: '#0f172a', color: '#ffffff', backgroundPadding: 14, borderRadius: 12 }
                  )
                }
                title="Toggle Pill Backdrop"
                className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold ${
                  textLayer.backgroundColor && textLayer.backgroundColor !== 'transparent'
                    ? 'border-scrl-primary bg-scrl-light dark:bg-scrl-dark/30 text-scrl-primary dark:text-scrl-accent'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                Bg
              </button>

              {/* Color picker */}
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={textLayer.color || '#000000'}
                  onChange={(e) => onUpdateLayer(textLayer.id, { color: e.target.value })}
                  className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer overflow-hidden p-0"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
