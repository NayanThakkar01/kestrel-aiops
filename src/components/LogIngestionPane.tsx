import React, { useLayoutEffect, useRef, useState } from 'react';
import { CornerDownLeft, Loader2, Play, RotateCcw, Terminal } from 'lucide-react';
import type { IncidentPreset } from '../types/triage';

interface LogIngestionPaneProps {
  logs: string;
  onChangeLogs: (value: string) => void;
  presets: IncidentPreset[];
  activePresetId: string | null;
  onSelectPreset: (preset: IncidentPreset) => void;
  onRunTriage: () => void;
  isLoading: boolean;
}

export const LogIngestionPane: React.FC<LogIngestionPaneProps> = ({
  logs,
  onChangeLogs,
  presets,
  activePresetId,
  onSelectPreset,
  onRunTriage,
  isLoading,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const mirrorRef = useRef<HTMLDivElement | null>(null);
  const editorWrapperRef = useRef<HTMLDivElement | null>(null);

  const lines = logs.length > 0 ? logs.split('\n') : [''];
  const lineCount = lines.length;
  const [lineHeights, setLineHeights] = useState<number[]>([]);

  useLayoutEffect(() => {
    const mirror = mirrorRef.current;
    const textarea = textareaRef.current;
    if (!mirror || !textarea) return;

    const measure = () => {
      const targetWidth = textarea.clientWidth;
      if (targetWidth > 0) {
        mirror.style.width = `${targetWidth}px`;
      }
      const heights = Array.from(mirror.children).map(
        (child) => (child as HTMLElement).getBoundingClientRect().height,
      );
      setLineHeights(heights);
    };

    measure();

    const ro = new ResizeObserver(() => {
      measure();
    });
    ro.observe(textarea);
    return () => ro.disconnect();
  }, [logs]);

  const handleScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!isLoading && logs.trim().length > 0) {
        onRunTriage();
      }
    }
  };

  return (
    <section
      aria-label="Raw Log Ingestion"
      className="w-full lg:w-[45%] flex flex-col border-b lg:border-b-0 lg:border-r border-[#27272A] bg-[#09090B] min-h-[420px] lg:min-h-0 overflow-x-hidden"
    >
      {/* Pane Header */}
      <div className="h-11 shrink-0 px-4 border-b border-[#27272A] bg-[#111113] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" aria-hidden="true" />
          <h2 className="text-[12px] font-semibold tracking-tight text-[#FAFAFA] whitespace-nowrap">
            Raw Log Ingestion
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-[11px] font-mono tabular-nums text-[#A1A1AA] whitespace-nowrap">
            {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {logs.length} chars
          </span>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeLogs('')}
              disabled={isLoading}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#A1A1AA] hover:text-[#FAFAFA] rounded border border-transparent hover:border-[#27272A] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              title="Clear log buffer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Compact Preset Toolbar */}
      <div className="shrink-0 px-4 py-2.5 border-b border-[#27272A] bg-[#111113]/60">
        <div className="flex items-center justify-between mb-1.5 gap-2">
          <span className="text-[11px] font-medium text-[#A1A1AA]">Incident Presets</span>
          <span className="text-[11px] font-mono text-[#71717A]">One-click stack traces</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {presets.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                disabled={isLoading}
                className={`px-2.5 py-1.5 text-left text-[11.5px] font-medium rounded border transition-colors truncate cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FAFAFA] disabled:opacity-50 ${
                  isActive
                    ? 'bg-[#18181B] border-[#52525B] text-[#FAFAFA]'
                    : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
                }`}
                title={preset.label}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Terminal Log Editor with Wrapped Text & Synchronized Line Numbers */}
      <div
        ref={editorWrapperRef}
        className="flex-1 min-h-0 flex bg-[#09090B] relative overflow-hidden"
      >
        {/* Line Numbers Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-11 shrink-0 py-3 pr-2.5 pl-2 bg-[#09090B] border-r border-[#27272A] text-right font-mono text-[12px] leading-[1.65] text-[#52525B] select-none overflow-hidden tabular-nums"
        >
          {lines.map((_, idx) => (
            <div
              key={idx}
              style={lineHeights[idx] ? { height: `${lineHeights[idx]}px` } : undefined}
            >
              {idx + 1}
            </div>
          ))}
        </div>

        {/* Hidden Mirror for Pixel-Accurate Wrapped Line Heights */}
        <div
          ref={mirrorRef}
          aria-hidden="true"
          className="pointer-events-none invisible fixed -top-[9999px] -left-[9999px] py-0 px-3.5 font-mono text-[12px] leading-[1.65] whitespace-pre-wrap break-all"
        >
          {lines.map((line, idx) => (
            <div key={idx}>{line.length > 0 ? line : ' '}</div>
          ))}
        </div>

        {/* Editable Log Textarea (Zero Horizontal Scroll) */}
        <textarea
          ref={textareaRef}
          value={logs}
          onChange={(e) => onChangeLogs(e.target.value)}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          aria-label="Production stack trace and log input"
          placeholder="Paste raw Kubernetes events, nginx error logs, Postgres pool traces, or application stack traces..."
          className="flex-1 min-w-0 w-full h-full resize-none bg-[#09090B] py-3 px-3.5 font-mono text-[12px] leading-[1.65] text-[#FAFAFA] placeholder:text-[#52525B] focus:outline-none overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-all"
        />
      </div>

      {/* Action Footer */}
      <div className="h-13 shrink-0 px-4 border-t border-[#27272A] bg-[#111113] flex items-center justify-between gap-3">
        <span className="text-[11px] text-[#71717A] truncate">
          Zero-wrap terminal · Strict JSON output enforced
        </span>

        <button
          type="button"
          onClick={onRunTriage}
          disabled={isLoading || logs.trim().length < 5}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] disabled:bg-[#27272A] disabled:text-[#71717A] text-[12px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>Analyzing Logs...</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Run Triage Analysis</span>
              <kbd className="ml-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-medium rounded bg-[#09090B]/10 text-[#09090B]/80 border border-[#09090B]/15">
                ⌘
                <CornerDownLeft className="w-2.5 h-2.5" aria-hidden="true" />
              </kbd>
            </>
          )}
        </button>
      </div>
    </section>
  );
};
