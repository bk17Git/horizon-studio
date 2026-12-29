import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  ChevronRight,
  ChevronDown,
  CheckSquare,
  Square,
  Columns2,
  AlignLeft,
  Video,
  Sparkles,
  Lightbulb,
  Briefcase,
  AlertTriangle,
  Slash,
} from 'lucide-react';
import { ScriptBlock, ScriptBlockType, ScriptCalloutTone } from '../../types/workflow';
import {
  SLASH_COMMANDS,
  SlashCommandDef,
  createScriptBlock,
} from '../../data/scriptTemplates';

interface ScriptBlockEditorProps {
  blocks: ScriptBlock[];
  layout: 'two-column' | 'document';
  onLayoutChange: (layout: 'two-column' | 'document') => void;
  onChange: (blocks: ScriptBlock[]) => void;
  focusMode?: boolean;
}

const CALLOUT_STYLES: Record<
  ScriptCalloutTone,
  { label: string; icon: React.ElementType; className: string; badgeClass: string }
> = {
  hook: {
    label: 'Hook · 0–3s',
    icon: Sparkles,
    className:
      'border-[#0492c2]/35 bg-[#0492c2]/10 dark:bg-[#0492c2]/15 text-slate-900 dark:text-white',
    badgeClass: 'text-[#0492c2] dark:text-[#38bdf8]',
  },
  info: {
    label: 'Director Note',
    icon: Lightbulb,
    className:
      'border-indigo-400/35 bg-indigo-500/10 dark:bg-indigo-500/15 text-slate-900 dark:text-slate-100',
    badgeClass: 'text-indigo-600 dark:text-indigo-300',
  },
  sponsor: {
    label: 'Sponsor Read',
    icon: Briefcase,
    className:
      'border-emerald-500/35 bg-emerald-500/10 dark:bg-emerald-500/15 text-slate-900 dark:text-slate-100',
    badgeClass: 'text-emerald-700 dark:text-emerald-300',
  },
  warning: {
    label: 'Retention Warning',
    icon: AlertTriangle,
    className:
      'border-amber-500/40 bg-amber-500/10 dark:bg-amber-500/15 text-slate-900 dark:text-slate-100',
    badgeClass: 'text-amber-700 dark:text-amber-300',
  },
};

function AutoGrowTextarea({
  value,
  onChange,
  onKeyDown,
  placeholder,
  className,
  ariaLabel,
  autoFocus,
  inputRef,
}: {
  value: string;
  onChange: (val: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  autoFocus?: boolean;
  inputRef?: (el: HTMLTextAreaElement | null) => void;
}) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 28)}px`;
  }, [value]);

  return (
    <textarea
      ref={(el) => {
        localRef.current = el;
        inputRef?.(el);
      }}
      rows={1}
      autoFocus={autoFocus}
      value={value}
      aria-label={ariaLabel}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      className={`w-full resize-none bg-transparent focus:outline-none overflow-hidden ${className || ''}`}
    />
  );
}

/**
 * Notion-inspired modular video script editor:
 * - Toggle between 2-Column A/B Script (Spoken A-Roll left | B-Roll / Visual cues right) & Flow Doc
 * - `/` Slash Command menu (type "/" in any block OR tap the "+ / Block" button)
 * - Headings, Spoken Lines, Callouts (Hook / Director / Sponsor / Warning), Toggles, To-Dos, Dividers
 * - Keyboard-friendly reordering, duplicating, and block insertion
 */
export const ScriptBlockEditor: React.FC<ScriptBlockEditorProps> = ({
  blocks,
  layout,
  onLayoutChange,
  onChange,
  focusMode = false,
}) => {
  const [slashTargetId, setSlashTargetId] = useState<string | null>(null);
  const [slashQuery, setSlashQuery] = useState('');
  const [slashIndex, setSlashIndex] = useState(0);
  const [focusBlockId, setFocusBlockId] = useState<string | null>(null);
  const blockRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    if (!focusBlockId) return;
    const el = blockRefs.current[focusBlockId];
    if (el) {
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }
    setFocusBlockId(null);
  }, [focusBlockId, blocks.length]);

  const filteredCommands = useMemo(() => {
    const q = slashQuery.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q) ||
        cmd.keywords.some((k) => k.includes(q))
    );
  }, [slashQuery]);

  const updateBlock = (id: string, patch: Partial<ScriptBlock>) => {
    onChange(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const insertAfter = (afterId: string | null, type: ScriptBlockType, tone?: ScriptCalloutTone) => {
    const nextBlock = createScriptBlock(type, { tone });
    if (!afterId) {
      onChange([...blocks, nextBlock]);
    } else {
      const idx = blocks.findIndex((b) => b.id === afterId);
      const copy = [...blocks];
      copy.splice(idx + 1, 0, nextBlock);
      onChange(copy);
    }
    setFocusBlockId(nextBlock.id);
    setSlashTargetId(null);
    setSlashQuery('');
    setSlashIndex(0);
  };

  const convertBlock = (id: string, cmd: SlashCommandDef) => {
    const updated = blocks.map((b) => {
      if (b.id !== id) return b;
      const cleanedText = b.text.startsWith('/') ? '' : b.text;
      return {
        ...b,
        type: cmd.type,
        tone: cmd.tone ?? (cmd.type === 'callout' ? 'info' : undefined),
        open: cmd.type === 'toggle' ? true : undefined,
        checked: cmd.type === 'todo' ? false : undefined,
        text: cleanedText,
      };
    });
    onChange(updated);
    setSlashTargetId(null);
    setSlashQuery('');
    setSlashIndex(0);
    if (cmd.type !== 'divider') setFocusBlockId(id);
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= blocks.length) return;
    const copy = [...blocks];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, item);
    onChange(copy);
  };

  const duplicateBlock = (index: number) => {
    const source = blocks[index];
    const dup = createScriptBlock(source.type, {
      text: source.text,
      broll: source.broll,
      details: source.details,
      tone: source.tone,
      checked: source.checked,
      open: source.open,
    });
    const copy = [...blocks];
    copy.splice(index + 1, 0, dup);
    onChange(copy);
    setFocusBlockId(dup.id);
  };

  const deleteBlock = (id: string) => {
    if (blocks.length <= 1) {
      onChange([createScriptBlock('spoken', { text: '', broll: '' })]);
      return;
    }
    onChange(blocks.filter((b) => b.id !== id));
    if (slashTargetId === id) setSlashTargetId(null);
  };

  const handlePrimaryChange = (block: ScriptBlock, nextVal: string) => {
    updateBlock(block.id, { text: nextVal });
    if (nextVal.startsWith('/')) {
      setSlashTargetId(block.id);
      setSlashQuery(nextVal.slice(1));
      setSlashIndex(0);
    } else if (slashTargetId === block.id) {
      setSlashTargetId(null);
      setSlashQuery('');
    }
  };

  const handlePrimaryKeyDown = (block: ScriptBlock, index: number, e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashTargetId === block.id) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (filteredCommands.length ? (i + 1) % filteredCommands.length : 0));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) =>
          filteredCommands.length ? (i - 1 + filteredCommands.length) % filteredCommands.length : 0
        );
        return;
      }
      if (e.key === 'Enter' && filteredCommands[slashIndex]) {
        e.preventDefault();
        convertBlock(block.id, filteredCommands[slashIndex]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashTargetId(null);
        setSlashQuery('');
        return;
      }
    }

    // Enter creates a new Spoken Line right below (Shift+Enter inserts newline)
    if (e.key === 'Enter' && !e.shiftKey && block.type !== 'toggle') {
      e.preventDefault();
      insertAfter(block.id, block.type === 'todo' ? 'todo' : 'spoken');
    } else if (e.key === 'Backspace' && block.text === '' && blocks.length > 1) {
      e.preventDefault();
      const prev = blocks[Math.max(0, index - 1)];
      deleteBlock(block.id);
      if (prev) setFocusBlockId(prev.id);
    }
  };

  const isTwoCol = layout === 'two-column';

  return (
    <div data-component="script-block-editor" className="space-y-3">
      {/* Editor Sub-toolbar: View mode switch + "/" helper */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex p-1 rounded-full horizon-glass text-[11px] font-bold">
          <button
            type="button"
            data-script-layout="two-column"
            onClick={() => onLayoutChange('two-column')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full transition-all ${
              isTwoCol
                ? 'bg-white dark:bg-white/[0.16] text-[#0492c2] dark:text-[#7dd3fc] shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            2-Col A/B Script
          </button>
          <button
            type="button"
            data-script-layout="document"
            onClick={() => onLayoutChange('document')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full transition-all ${
              !isTwoCol
                ? 'bg-white dark:bg-white/[0.16] text-[#0492c2] dark:text-[#7dd3fc] shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <AlignLeft className="w-3.5 h-3.5" />
            Flow Doc
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <span className="hidden sm:inline-flex items-center gap-1">
            Type <kbd className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-white/10 font-mono text-[10px] font-bold text-slate-600 dark:text-slate-200">/</kbd> for blocks
          </span>
          <button
            type="button"
            data-action="script-open-slash-bottom"
            onClick={() => {
              const lastId = blocks[blocks.length - 1]?.id ?? null;
              const newBlk = createScriptBlock('spoken', { text: '' });
              onChange([...blocks, newBlk]);
              setSlashTargetId(newBlk.id);
              setSlashQuery('');
              setSlashIndex(0);
              if (lastId) setFocusBlockId(newBlk.id);
            }}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full horizon-glass-btn text-[11px] font-bold text-[#0492c2] dark:text-[#38bdf8]"
          >
            <Slash className="w-3 h-3" />
            Add Block
          </button>
        </div>
      </div>

      {/* Column Headers for 2-Column A-Roll / B-Roll Mode (desktop) */}
      {isTwoCol && !focusMode && (
        <div className="hidden md:grid md:grid-cols-12 gap-3 px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
          <span className="md:col-span-7">A-Roll · Spoken Dialogue &amp; Beats</span>
          <span className="md:col-span-5 flex items-center gap-1">
            <Video className="w-3 h-3 text-[#0492c2]" />
            B-Roll · Shot / Text / SFX Cue
          </span>
        </div>
      )}

      {/* Blocks Stack */}
      <div className="space-y-2.5">
        {blocks.map((block, index) => {
          const supportsBroll = isTwoCol && (block.type === 'spoken' || block.type === 'callout');
          const calloutMeta = CALLOUT_STYLES[block.tone || 'info'];
          const CalloutIcon = calloutMeta.icon;
          const isSlashOpen = slashTargetId === block.id;

          return (
            <div
              key={block.id}
              data-script-block={block.type}
              className="group relative"
            >
              {/* Main Row */}
              <div
                className={`rounded-2xl transition-all ${
                  block.type === 'heading'
                    ? 'pt-3 pb-1 px-2'
                    : block.type === 'divider'
                      ? 'py-2 px-2'
                      : block.type === 'callout'
                        ? `border p-3 sm:p-3.5 ${calloutMeta.className}`
                        : block.type === 'toggle'
                          ? 'horizon-glass-inset p-3'
                          : block.type === 'todo'
                            ? 'horizon-glass-inset px-3 py-2.5'
                            : 'horizon-glass-inset px-3 py-2.5'
                }`}
              >
                {block.type === 'divider' ? (
                  <hr className="border-slate-300/70 dark:border-white/15" />
                ) : (
                  <div
                    className={
                      supportsBroll
                        ? 'grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-4 items-start'
                        : 'block'
                    }
                  >
                    {/* PRIMARY / A-ROLL COLUMN */}
                    <div className={supportsBroll ? 'md:col-span-7 min-w-0' : 'min-w-0'}>
                      {block.type === 'heading' && (
                        <AutoGrowTextarea
                          inputRef={(el) => {
                            blockRefs.current[block.id] = el;
                          }}
                          ariaLabel="Section heading"
                          value={block.text}
                          onChange={(v) => handlePrimaryChange(block, v)}
                          onKeyDown={(e) => handlePrimaryKeyDown(block, index, e)}
                          placeholder="Section heading (e.g. 0–3s · Hook)..."
                          className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white placeholder:text-slate-400"
                        />
                      )}

                      {block.type === 'spoken' && (
                        <AutoGrowTextarea
                          inputRef={(el) => {
                            blockRefs.current[block.id] = el;
                          }}
                          ariaLabel="Spoken dialogue line"
                          value={block.text}
                          onChange={(v) => handlePrimaryChange(block, v)}
                          onKeyDown={(e) => handlePrimaryKeyDown(block, index, e)}
                          placeholder='Write spoken line… or type "/" for headings, hooks, toggles'
                          className="text-sm leading-relaxed text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                        />
                      )}

                      {block.type === 'callout' && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider ${calloutMeta.badgeClass}`}
                            >
                              <CalloutIcon className="w-3 h-3" />
                              {calloutMeta.label}
                            </span>
                            <select
                              aria-label="Callout style"
                              value={block.tone || 'info'}
                              onChange={(e) =>
                                updateBlock(block.id, { tone: e.target.value as ScriptCalloutTone })
                              }
                              className="bg-transparent text-[10px] font-bold text-slate-500 dark:text-slate-300 focus:outline-none cursor-pointer"
                            >
                              <option value="hook">Hook</option>
                              <option value="info">Note</option>
                              <option value="sponsor">Sponsor</option>
                              <option value="warning">Warning</option>
                            </select>
                          </div>
                          <AutoGrowTextarea
                            inputRef={(el) => {
                              blockRefs.current[block.id] = el;
                            }}
                            ariaLabel="Callout text"
                            value={block.text}
                            onChange={(v) => handlePrimaryChange(block, v)}
                            onKeyDown={(e) => handlePrimaryKeyDown(block, index, e)}
                            placeholder="Write your hook, sponsor note, or retention warning..."
                            className="text-sm font-semibold leading-relaxed placeholder:text-slate-400"
                          />
                        </div>
                      )}

                      {block.type === 'toggle' && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={block.open ? 'Collapse toggle' : 'Expand toggle'}
                              onClick={() => updateBlock(block.id, { open: !block.open })}
                              className="p-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-500 shrink-0"
                            >
                              {block.open ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                            <AutoGrowTextarea
                              inputRef={(el) => {
                                blockRefs.current[block.id] = el;
                              }}
                              ariaLabel="Toggle title"
                              value={block.text}
                              onChange={(v) => handlePrimaryChange(block, v)}
                              onKeyDown={(e) => handlePrimaryKeyDown(block, index, e)}
                              placeholder="Toggle title (e.g. Research, Alt Hooks, Sources)"
                              className="text-sm font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                            />
                          </div>
                          {block.open && (
                            <div className="pl-6 border-l-2 border-[#0492c2]/25">
                              <AutoGrowTextarea
                                ariaLabel="Toggle body notes"
                                value={block.details || ''}
                                onChange={(v) => updateBlock(block.id, { details: v })}
                                placeholder="Hidden notes, alternate hooks, stats, or links (excluded from teleprompter & speaking time)..."
                                className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 placeholder:text-slate-400"
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {block.type === 'todo' && (
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            aria-label={block.checked ? 'Mark incomplete' : 'Mark complete'}
                            onClick={() => updateBlock(block.id, { checked: !block.checked })}
                            className="mt-0.5 text-[#0492c2] shrink-0"
                          >
                            {block.checked ? (
                              <CheckSquare className="w-4 h-4" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400" />
                            )}
                          </button>
                          <AutoGrowTextarea
                            inputRef={(el) => {
                              blockRefs.current[block.id] = el;
                            }}
                            ariaLabel="To-do item"
                            value={block.text}
                            onChange={(v) => handlePrimaryChange(block, v)}
                            onKeyDown={(e) => handlePrimaryKeyDown(block, index, e)}
                            placeholder="Prep or shot-list item..."
                            className={`text-sm placeholder:text-slate-400 ${
                              block.checked
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-800 dark:text-slate-100'
                            }`}
                          />
                        </div>
                      )}
                    </div>

                    {/* RIGHT / B-ROLL VISUAL CUE COLUMN */}
                    {supportsBroll && (
                      <div className="md:col-span-5 md:border-l border-t md:border-t-0 border-slate-200/70 dark:border-white/10 pt-2 md:pt-0 md:pl-3.5 min-w-0">
                        <span className="md:hidden inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-[#0492c2] dark:text-[#38bdf8] mb-0.5">
                          <Video className="w-2.5 h-2.5" /> B-Roll / Visual Cue
                        </span>
                        <AutoGrowTextarea
                          ariaLabel="B-Roll or visual cue"
                          value={block.broll || ''}
                          onChange={(v) => updateBlock(block.id, { broll: v })}
                          placeholder="B-roll shot, angle, SFX, or on-screen text…"
                          className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 placeholder:text-slate-400 italic"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Compact Block Action Controls */}
              <div className="flex items-center justify-end gap-1 mt-1 px-1 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => insertAfter(block.id, 'spoken')}
                  title="Add spoken line below"
                  aria-label="Add block below"
                  className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-400 hover:text-[#0492c2]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(index, -1)}
                  disabled={index === 0}
                  title="Move block up"
                  aria-label="Move block up"
                  className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(index, 1)}
                  disabled={index === blocks.length - 1}
                  title="Move block down"
                  aria-label="Move block down"
                  className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateBlock(index)}
                  title="Duplicate block"
                  aria-label="Duplicate block"
                  className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteBlock(block.id)}
                  title="Delete block"
                  aria-label="Delete block"
                  className="p-1 rounded-md hover:bg-rose-500/15 text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Floating "/" Slash Command Menu */}
              {isSlashOpen && (
                <div
                  data-slash-menu
                  className="absolute left-2 top-full mt-1 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-2xl horizon-glass-strong p-1.5 space-y-0.5 max-h-72 overflow-y-auto"
                >
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                    <span>Insert Block</span>
                    <button
                      type="button"
                      onClick={() => setSlashTargetId(null)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      Esc
                    </button>
                  </div>
                  {filteredCommands.length === 0 ? (
                    <p className="px-2.5 py-2 text-xs text-slate-400">No matching blocks</p>
                  ) : (
                    filteredCommands.map((cmd, idx) => (
                      <button
                        key={cmd.id}
                        type="button"
                        data-slash-cmd={cmd.id}
                        onClick={() => convertBlock(block.id, cmd)}
                        className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center gap-2.5 transition-colors ${
                          idx === slashIndex
                            ? 'bg-[#0492c2]/15 text-[#0492c2] dark:text-[#7dd3fc]'
                            : 'hover:bg-slate-100/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-white/80 dark:bg-white/10 border border-white/70 dark:border-white/10 flex items-center justify-center text-xs font-extrabold shrink-0">
                          {cmd.badge}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold leading-tight">{cmd.label}</span>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {cmd.description}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Quick-Insert Row */}
      <div className="pt-2 flex items-center gap-2 flex-wrap">
        {[
          { label: '+ Spoken Line', type: 'spoken' as ScriptBlockType },
          { label: '+ Heading', type: 'heading' as ScriptBlockType },
          { label: '+ Hook', type: 'callout' as ScriptBlockType, tone: 'hook' as ScriptCalloutTone },
          { label: '+ Toggle Note', type: 'toggle' as ScriptBlockType },
          { label: '+ Shot Task', type: 'todo' as ScriptBlockType },
        ].map((btn) => (
          <button
            key={btn.label}
            type="button"
            onClick={() => insertAfter(blocks[blocks.length - 1]?.id ?? null, btn.type, btn.tone)}
            className="px-3 py-1.5 rounded-full horizon-glass-btn text-[11px] font-bold text-slate-600 dark:text-slate-200"
          >
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
};
