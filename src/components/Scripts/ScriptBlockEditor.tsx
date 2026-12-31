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

const CALLOUT_META: Record<
  ScriptCalloutTone,
  { label: string; icon: React.ElementType; rail: string; tint: string; text: string }
> = {
  hook: {
    label: 'Hook',
    icon: Sparkles,
    rail: 'border-l-[#0492c2] dark:border-l-[#38bdf8]',
    tint: 'bg-[#0492c2]/[0.05] dark:bg-[#38bdf8]/[0.07]',
    text: 'text-[#0492c2] dark:text-[#38bdf8]',
  },
  info: {
    label: 'Note',
    icon: Lightbulb,
    rail: 'border-l-slate-400 dark:border-l-slate-500',
    tint: 'bg-slate-900/[0.03] dark:bg-white/[0.04]',
    text: 'text-slate-600 dark:text-slate-300',
  },
  sponsor: {
    label: 'Sponsor',
    icon: Briefcase,
    rail: 'border-l-emerald-500',
    tint: 'bg-emerald-500/[0.05] dark:bg-emerald-400/[0.07]',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  warning: {
    label: 'Reminder',
    icon: AlertTriangle,
    rail: 'border-l-amber-500',
    tint: 'bg-amber-500/[0.06] dark:bg-amber-400/[0.08]',
    text: 'text-amber-700 dark:text-amber-300',
  },
};

function AutoGrowTextarea({
  value,
  onChange,
  onKeyDown,
  placeholder,
  className,
  ariaLabel,
  inputRef,
}: {
  value: string;
  onChange: (val: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  inputRef?: (el: HTMLTextAreaElement | null) => void;
}) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 26)}px`;
  }, [value]);

  return (
    <textarea
      ref={(el) => {
        localRef.current = el;
        inputRef?.(el);
      }}
      rows={1}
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
 * Calm, editorial script editor with zero nested box clutter:
 * - "Simple" single reading column or "Side-by-side" (What you say | On screen)
 * - Left-rail callouts, collapsible notes, checklists & "/" slash menu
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

  const handlePrimaryKeyDown = (
    block: ScriptBlock,
    index: number,
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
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
    <div data-component="script-block-editor" className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex p-0.5 rounded-full bg-slate-900/[0.04] dark:bg-white/[0.06] text-xs font-medium">
          <button
            type="button"
            data-script-layout="document"
            onClick={() => onLayoutChange('document')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all ${
              !isTwoCol
                ? 'bg-white dark:bg-white/[0.14] text-slate-900 dark:text-white shadow-sm font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <AlignLeft className="w-3.5 h-3.5" />
            Simple
          </button>
          <button
            type="button"
            data-script-layout="two-column"
            onClick={() => onLayoutChange('two-column')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all ${
              isTwoCol
                ? 'bg-white dark:bg-white/[0.14] text-slate-900 dark:text-white shadow-sm font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            Side-by-side
          </button>
        </div>

        <button
          type="button"
          data-action="script-open-slash-bottom"
          onClick={() => {
            const newBlk = createScriptBlock('spoken', { text: '' });
            onChange([...blocks, newBlk]);
            setSlashTargetId(newBlk.id);
            setSlashQuery('');
            setSlashIndex(0);
            setFocusBlockId(newBlk.id);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[#0492c2] dark:text-[#38bdf8] hover:bg-[#0492c2]/10 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add section
        </button>
      </div>

      {isTwoCol && !focusMode && (
        <div className="hidden md:grid md:grid-cols-12 gap-6 pb-2 border-b border-slate-200/60 dark:border-white/[0.07] text-xs font-medium text-slate-400">
          <span className="md:col-span-7">What you say</span>
          <span className="md:col-span-5 flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5" />
            What&rsquo;s on screen
          </span>
        </div>
      )}

      <div className="space-y-1">
        {blocks.map((block, index) => {
          const supportsBroll = isTwoCol && (block.type === 'spoken' || block.type === 'callout');
          const callout = CALLOUT_META[block.tone || 'info'];
          const CalloutIcon = callout.icon;
          const isSlashOpen = slashTargetId === block.id;

          return (
            <div
              key={block.id}
              data-script-block={block.type}
              className={`group relative transition-colors ${
                block.type === 'heading'
                  ? 'pt-5 pb-1'
                  : block.type === 'divider'
                    ? 'py-4'
                    : block.type === 'callout'
                      ? `border-l-2 rounded-r-2xl px-4 py-3 my-2 ${callout.rail} ${callout.tint}`
                      : 'py-2 border-b border-slate-200/40 dark:border-white/[0.05] last:border-b-0'
              }`}
            >
              {block.type === 'divider' ? (
                <hr className="border-slate-200/80 dark:border-white/10" />
              ) : (
                <div
                  className={
                    supportsBroll
                      ? 'grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6 items-start'
                      : 'block'
                  }
                >
                  <div className={supportsBroll ? 'md:col-span-7 min-w-0' : 'min-w-0'}>
                    {block.type === 'heading' && (
                      <AutoGrowTextarea
                        inputRef={(el) => {
                          blockRefs.current[block.id] = el;
                        }}
                        ariaLabel="Section title"
                        value={block.text}
                        onChange={(v) => handlePrimaryChange(block, v)}
                        onKeyDown={(e) => handlePrimaryKeyDown(block, index, e)}
                        placeholder="Section title…"
                        className="text-lg font-bold tracking-tight text-slate-900 dark:text-white placeholder:text-slate-400/80"
                      />
                    )}

                    {block.type === 'spoken' && (
                      <AutoGrowTextarea
                        inputRef={(el) => {
                          blockRefs.current[block.id] = el;
                        }}
                        ariaLabel="Spoken line"
                        value={block.text}
                        onChange={(v) => handlePrimaryChange(block, v)}
                        onKeyDown={(e) => handlePrimaryKeyDown(block, index, e)}
                        placeholder='Write what you want to say… (or type "/")'
                        className="text-[15px] leading-[1.65] text-slate-800 dark:text-slate-100 placeholder:text-slate-400/80"
                      />
                    )}

                    {block.type === 'callout' && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${callout.text}`}>
                            <CalloutIcon className="w-3.5 h-3.5" />
                            {callout.label}
                          </span>
                          <select
                            aria-label="Highlight style"
                            value={block.tone || 'info'}
                            onChange={(e) =>
                              updateBlock(block.id, { tone: e.target.value as ScriptCalloutTone })
                            }
                            className="bg-transparent text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none cursor-pointer"
                          >
                            <option value="hook">Hook</option>
                            <option value="info">Note</option>
                            <option value="sponsor">Sponsor</option>
                            <option value="warning">Reminder</option>
                          </select>
                        </div>
                        <AutoGrowTextarea
                          inputRef={(el) => {
                            blockRefs.current[block.id] = el;
                          }}
                          ariaLabel="Highlighted line"
                          value={block.text}
                          onChange={(v) => handlePrimaryChange(block, v)}
                          onKeyDown={(e) => handlePrimaryKeyDown(block, index, e)}
                          placeholder="Your opening hook or key note…"
                          className="text-[15px] font-medium leading-[1.6] text-slate-900 dark:text-white placeholder:text-slate-400/80"
                        />
                      </div>
                    )}

                    {block.type === 'toggle' && (
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={block.open ? 'Collapse note' : 'Expand note'}
                            onClick={() => updateBlock(block.id, { open: !block.open })}
                            className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0"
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
                            ariaLabel="Note title"
                            value={block.text}
                            onChange={(v) => handlePrimaryChange(block, v)}
                            onKeyDown={(e) => handlePrimaryKeyDown(block, index, e)}
                            placeholder="Collapsible note (extra ideas, alt hooks…)"
                            className="text-sm font-semibold text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                          />
                        </div>
                        {block.open && (
                          <div className="pl-6 border-l border-slate-200 dark:border-white/10">
                            <AutoGrowTextarea
                              ariaLabel="Note details"
                              value={block.details || ''}
                              onChange={(v) => updateBlock(block.id, { details: v })}
                              placeholder="Extra thoughts kept out of your camera teleprompter…"
                              className="text-sm leading-relaxed text-slate-500 dark:text-slate-400 placeholder:text-slate-400/70"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {block.type === 'todo' && (
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          aria-label={block.checked ? 'Mark incomplete' : 'Mark complete'}
                          onClick={() => updateBlock(block.id, { checked: !block.checked })}
                          className="mt-1 text-[#0492c2] shrink-0"
                        >
                          {block.checked ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                          )}
                        </button>
                        <AutoGrowTextarea
                          inputRef={(el) => {
                            blockRefs.current[block.id] = el;
                          }}
                          ariaLabel="Checklist item"
                          value={block.text}
                          onChange={(v) => handlePrimaryChange(block, v)}
                          onKeyDown={(e) => handlePrimaryKeyDown(block, index, e)}
                          placeholder="Prep item…"
                          className={`text-sm leading-relaxed placeholder:text-slate-400/80 ${
                            block.checked
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        />
                      </div>
                    )}
                  </div>

                  {supportsBroll && (
                    <div className="md:col-span-5 min-w-0 md:border-l border-slate-200/50 dark:border-white/[0.06] md:pl-4">
                      <span className="md:hidden text-[11px] font-medium text-slate-400 block mb-0.5">
                        On screen
                      </span>
                      <AutoGrowTextarea
                        ariaLabel="On screen cue"
                        value={block.broll || ''}
                        onChange={(v) => updateBlock(block.id, { broll: v })}
                        placeholder="Camera angle, B-roll, or text on screen…"
                        className="text-sm leading-relaxed text-slate-500 dark:text-slate-400 placeholder:text-slate-400/65"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-0.5 mt-0.5 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => insertAfter(block.id, 'spoken')}
                  aria-label="Add line below"
                  className="p-1 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-400 hover:text-[#0492c2]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(index, -1)}
                  disabled={index === 0}
                  aria-label="Move up"
                  className="p-1 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-400 disabled:opacity-25"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(index, 1)}
                  disabled={index === blocks.length - 1}
                  aria-label="Move down"
                  className="p-1 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-400 disabled:opacity-25"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateBlock(index)}
                  aria-label="Duplicate line"
                  className="p-1 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-400"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteBlock(block.id)}
                  aria-label="Delete line"
                  className="p-1 rounded-full hover:bg-rose-500/10 text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {isSlashOpen && (
                <div
                  data-slash-menu
                  className="absolute left-0 top-full mt-1 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-2xl horizon-glass-strong p-1.5 space-y-0.5 max-h-72 overflow-y-auto"
                >
                  <div className="px-2.5 py-1 text-[11px] font-medium text-slate-400 flex items-center justify-between">
                    <span>Choose type</span>
                    <button
                      type="button"
                      onClick={() => setSlashTargetId(null)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      Esc
                    </button>
                  </div>
                  {filteredCommands.length === 0 ? (
                    <p className="px-2.5 py-2 text-xs text-slate-400">No matches</p>
                  ) : (
                    filteredCommands.map((cmd, idx) => (
                      <button
                        key={cmd.id}
                        type="button"
                        data-slash-cmd={cmd.id}
                        onClick={() => convertBlock(block.id, cmd)}
                        className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center gap-2.5 transition-colors ${
                          idx === slashIndex
                            ? 'bg-[#0492c2]/12 text-[#0492c2] dark:text-[#7dd3fc]'
                            : 'hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.07] text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-slate-900/[0.04] dark:bg-white/[0.08] flex items-center justify-center text-xs font-bold shrink-0">
                          {cmd.badge}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold">{cmd.label}</span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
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

      <div className="pt-3 flex items-center gap-2 flex-wrap">
        {[
          { label: '+ Line', type: 'spoken' as ScriptBlockType },
          { label: '+ Heading', type: 'heading' as ScriptBlockType },
          { label: '+ Hook', type: 'callout' as ScriptBlockType, tone: 'hook' as ScriptCalloutTone },
          { label: '+ Note', type: 'toggle' as ScriptBlockType },
          { label: '+ Checklist', type: 'todo' as ScriptBlockType },
        ].map((btn) => (
          <button
            key={btn.label}
            type="button"
            onClick={() => insertAfter(blocks[blocks.length - 1]?.id ?? null, btn.type, btn.tone)}
            className="px-3 py-1.5 rounded-full text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-900/[0.035] dark:bg-white/[0.05] hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.09] transition-colors"
          >
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
};
