import React from 'react';
import { KeyRound } from 'lucide-react';
import type { ApiMode } from '../types/triage';

export type ActiveView = 'overview' | 'triage' | 'benchmark';

interface TopBarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  apiMode: ApiMode;
  avgLatencyMs: number | null;
  schemaPassRate: number | null;
  runCount: number;
  onOpenApiKeyModal: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onSelectView,
  apiMode,
  avgLatencyMs,
  schemaPassRate,
  runCount,
  onOpenApiKeyModal,
}) => {
  return (
    <header className="h-12 shrink-0 border-b border-[#27272A] bg-[#09090B] px-4 flex items-center justify-between gap-3 overflow-hidden">
      {/* Left: Geometric emblem + brand mark */}
      <button
        type="button"
        onClick={() => onSelectView('overview')}
        className="flex items-center gap-2.5 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA] rounded"
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M3 5L12 3L21 5L14.5 12L21 19L12 21L3 19L9.5 12L3 5Z"
            stroke="#FAFAFA"
            strokeWidth="1.5"
            strokeLinejoin="miter"
          />
          <path d="M12 3V21" stroke="#52525B" strokeWidth="1.25" />
        </svg>
        <span className="text-[13px] font-semibold tracking-[0.06em] text-[#FAFAFA] whitespace-nowrap">
          KESTREL
        </span>
        <span className="hidden sm:inline text-[#3F3F46] select-none" aria-hidden="true">
          /
        </span>
        <span className="hidden sm:inline text-[12px] font-medium text-[#A1A1AA] whitespace-nowrap">
          AIOps Triage
        </span>
      </button>

      {/* Center: Clickable API Status Pill + Live Telemetry */}
      <div className="hidden lg:flex items-center gap-4 shrink-0">
        <button
          type="button"
          onClick={onOpenApiKeyModal}
          title="Click to configure Adaption API Key"
          className="flex items-center gap-2 px-2.5 py-1 rounded border border-[#27272A] bg-[#111113] hover:border-[#3F3F46] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FAFAFA]"
        >
          <KeyRound className="w-3 h-3 text-[#71717A] shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-medium text-[#FAFAFA] whitespace-nowrap">
            qwen3.5-397b
          </span>
          <span className="text-[#3F3F46]" aria-hidden="true">
            ·
          </span>
          <span
            className={`text-[11px] font-mono whitespace-nowrap ${
              apiMode === 'live' ? 'text-[#10B981]' : 'text-[#F59E0B]'
            }`}
          >
            {apiMode === 'live'
              ? 'Live Adaption API'
              : apiMode === 'cors_fallback'
                ? 'Preview Fallback (Live on Vercel)'
                : 'Local Preview Mode'}
          </span>
        </button>

        <div className="h-4 w-px bg-[#27272A] shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-3.5 text-[11px] shrink-0">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-[#A1A1AA]">Avg Latency</span>
            <span className="font-mono tabular-nums font-medium text-[#FAFAFA]">
              {avgLatencyMs !== null ? `${avgLatencyMs}ms` : '—'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-[#A1A1AA]">Schema Pass</span>
            <span
              className={`font-mono tabular-nums font-medium ${
                schemaPassRate === null
                  ? 'text-[#FAFAFA]'
                  : schemaPassRate === 100
                    ? 'text-[#10B981]'
                    : 'text-[#F59E0B]'
              }`}
            >
              {schemaPassRate !== null ? `${schemaPassRate.toFixed(1)}%` : '—'}
            </span>
          </div>
          {runCount > 0 && (
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-[#A1A1AA]">Runs</span>
              <span className="font-mono tabular-nums text-[#FAFAFA]">{runCount}</span>
            </div>
          )}
        </div>
      </div>

      {/* Right: Mode Pill (compact on mobile/tablet) + View Switcher */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenApiKeyModal}
          className={`lg:hidden px-2 py-1 rounded border border-[#27272A] bg-[#111113] text-[10.5px] font-mono whitespace-nowrap cursor-pointer ${
            apiMode === 'live' ? 'text-[#10B981]' : 'text-[#F59E0B]'
          }`}
          title="Configure Adaption API Key"
        >
          {apiMode === 'live'
            ? 'Live API'
            : apiMode === 'cors_fallback'
              ? 'Preview Fallback'
              : 'Preview'}
        </button>

        <nav
          aria-label="Console Views"
          className="flex items-center gap-0.5 p-0.5 rounded bg-[#111113] border border-[#27272A] shrink-0"
        >
          <button
            type="button"
            onClick={() => onSelectView('overview')}
            className={`px-2.5 py-1 text-[11.5px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FAFAFA] ${
              activeView === 'overview'
                ? 'bg-[#27272A] text-[#FAFAFA]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => onSelectView('triage')}
            className={`px-2.5 py-1 text-[11.5px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FAFAFA] ${
              activeView === 'triage'
                ? 'bg-[#27272A] text-[#FAFAFA]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Triage Console
          </button>
          <button
            type="button"
            onClick={() => onSelectView('benchmark')}
            className={`px-2.5 py-1 text-[11.5px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FAFAFA] ${
              activeView === 'benchmark'
                ? 'bg-[#27272A] text-[#FAFAFA]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Model Eval
          </button>
        </nav>
      </div>
    </header>
  );
};
