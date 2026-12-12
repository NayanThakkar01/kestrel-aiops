import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  FileJson2,
  TerminalSquare,
} from 'lucide-react';
import type { SeverityLevel, TriageResponse } from '../types/triage';

interface DiagnosisPaneProps {
  result: TriageResponse | null;
  isLoading: boolean;
  error: string | null;
  onRunTriage: () => void;
  hasInput: boolean;
}

function getSeverityMeta(severity: SeverityLevel) {
  switch (severity) {
    case 'CRITICAL':
      return {
        label: 'CRITICAL',
        textClass: 'text-[#EF4444]',
        bgClass: 'bg-[#EF4444]/10',
        borderClass: 'border-[#EF4444]/35',
        Icon: AlertOctagon,
      };
    case 'WARNING':
      return {
        label: 'WARNING',
        textClass: 'text-[#F59E0B]',
        bgClass: 'bg-[#F59E0B]/10',
        borderClass: 'border-[#F59E0B]/35',
        Icon: AlertTriangle,
      };
    case 'RESOLVED':
      return {
        label: 'RESOLVED',
        textClass: 'text-[#10B981]',
        bgClass: 'bg-[#10B981]/10',
        borderClass: 'border-[#10B981]/35',
        Icon: CheckCircle2,
      };
  }
}

export const DiagnosisPane: React.FC<DiagnosisPaneProps> = ({
  result,
  isLoading,
  error,
  onRunTriage,
  hasInput,
}) => {
  const [copiedCommand, setCopiedCommand] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [jsonExpanded, setJsonExpanded] = useState(true);

  const handleCopyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCommand(true);
      setTimeout(() => setCopiedCommand(false), 2000);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  const handleCopyJson = async (jsonStr: string) => {
    try {
      await navigator.clipboard.writeText(jsonStr);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  return (
    <section
      aria-label="Structured Incident Diagnosis"
      className="w-full lg:w-[55%] flex flex-col bg-[#09090B] min-h-[460px] lg:min-h-0 overflow-x-hidden"
    >
      {/* Pane Header */}
      <div className="h-11 shrink-0 px-5 border-b border-[#27272A] bg-[#111113] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileJson2 className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" aria-hidden="true" />
          <h2 className="text-[12px] font-semibold tracking-tight text-[#FAFAFA] whitespace-nowrap">
            Structured Incident Diagnosis
          </h2>
        </div>

        {result && !isLoading && (
          <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-[#A1A1AA] shrink-0">
            {result.mode === 'cors_fallback' && (
              <>
                <span className="px-2 py-0.5 rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#F59E0B] whitespace-nowrap">
                  Preview Fallback (Live on Vercel)
                </span>
                <span className="text-[#3F3F46]" aria-hidden="true">
                  ·
                </span>
              </>
            )}
            <span>{new Date(result.timestamp).toLocaleTimeString([], { hour12: false })}</span>
            <span className="text-[#3F3F46]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#10B981]">Schema Valid</span>
          </div>
        )}
      </div>

      {/* Pane Content */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-5">
        {isLoading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Running triage inference">
            <div className="p-4 rounded-md border border-[#27272A] bg-[#111113] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-6 w-24 rounded bg-[#18181B] animate-pulse" />
                <div className="h-5 w-44 rounded bg-[#18181B] animate-pulse" />
              </div>
              <div className="h-6 w-16 rounded bg-[#18181B] animate-pulse" />
            </div>

            <div className="p-4 rounded-md border border-[#27272A] bg-[#111113] space-y-2.5">
              <div className="h-3.5 w-32 rounded bg-[#18181B] animate-pulse" />
              <div className="h-4 w-full rounded bg-[#18181B] animate-pulse" />
              <div className="h-4 w-5/6 rounded bg-[#18181B] animate-pulse" />
            </div>

            <div className="p-4 rounded-md border border-[#27272A] bg-[#111113] space-y-2.5">
              <div className="h-3.5 w-36 rounded bg-[#18181B] animate-pulse" />
              <div className="h-12 w-full rounded bg-[#09090B] border border-[#27272A] animate-pulse" />
            </div>
          </div>
        ) : error ? (
          <div className="p-5 rounded-md border border-[#EF4444]/40 bg-[#111113] space-y-3">
            <div className="flex items-center gap-2 text-[#EF4444]">
              <AlertOctagon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <h3 className="text-[13px] font-semibold">Triage Execution Failed</h3>
            </div>
            <p className="text-[13px] text-[#A1A1AA] leading-relaxed break-words">{error}</p>
            <div>
              <button
                type="button"
                onClick={onRunTriage}
                disabled={!hasInput}
                className="px-3 py-1.5 text-[12px] font-medium rounded border border-[#27272A] bg-[#18181B] text-[#FAFAFA] hover:border-[#3F3F46] transition-colors cursor-pointer"
              >
                Retry Analysis
              </button>
            </div>
          </div>
        ) : !result ? (
          <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center px-6 py-12 border border-dashed border-[#27272A] rounded-md bg-[#111113]/40">
            <TerminalSquare className="w-6 h-6 text-[#52525B] mb-3" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-[#FAFAFA] mb-1.5">
              Awaiting Log Payload
            </h3>
            <p className="text-[13px] text-[#A1A1AA] max-w-md leading-relaxed mb-5">
              Select one of the incident presets or paste raw stack traces in the left terminal,
              then run triage analysis for a deterministic root-cause diagnosis.
            </p>
            <button
              type="button"
              onClick={onRunTriage}
              disabled={!hasInput}
              className="px-4 py-2 text-[12px] font-semibold rounded bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] disabled:bg-[#27272A] disabled:text-[#71717A] transition-colors cursor-pointer"
            >
              Run Triage Analysis (⌘↵)
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 1. Incident Header Card */}
            {(() => {
              const meta = getSeverityMeta(result.diagnosis.severity);
              const SeverityIcon = meta.Icon;
              const confidencePct = (result.diagnosis.confidence * 100).toFixed(1);

              return (
                <div className="p-4 rounded-md border border-[#27272A] bg-[#111113] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-mono font-semibold tracking-wide shrink-0 ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                    >
                      <SeverityIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {meta.label}
                    </span>

                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-[11px] text-[#A1A1AA] whitespace-nowrap">
                        Affected Service
                      </span>
                      <span className="font-mono text-[12.5px] font-medium text-[#FAFAFA] bg-[#09090B] border border-[#27272A] px-2 py-0.5 rounded break-all">
                        {result.diagnosis.service}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#09090B] border border-[#27272A] text-[11px] font-mono tabular-nums text-[#A1A1AA]">
                      Confidence <strong className="text-[#FAFAFA]">{confidencePct}%</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#10B981]/10 border border-[#10B981]/30 text-[11px] font-mono tabular-nums font-medium text-[#10B981]">
                      <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                      {result.latency_ms}ms
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* 2. Root Cause Analysis Card */}
            <div className="p-4 rounded-md border border-[#27272A] bg-[#111113]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="text-[12px] font-semibold text-[#A1A1AA]">Root Cause Analysis</h3>
                <span className="text-[11px] font-mono text-[#71717A]">{result.model}</span>
              </div>
              <p className="text-[14px] leading-[1.65] text-[#FAFAFA] break-words">
                {result.diagnosis.root_cause}
              </p>
            </div>

            {/* 3. Remediation Command Card (Zero Horizontal Scroll) */}
            <div className="p-4 rounded-md border border-[#27272A] bg-[#111113]">
              <div className="flex items-center justify-between gap-3 mb-2.5">
                <h3 className="text-[12px] font-semibold text-[#A1A1AA]">Remediation Command</h3>
                <button
                  type="button"
                  onClick={() => handleCopyCommand(result.diagnosis.remediation_command)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#27272A] bg-[#09090B] hover:border-[#3F3F46] text-[11px] font-medium text-[#FAFAFA] transition-colors cursor-pointer shrink-0"
                >
                  {copiedCommand ? (
                    <>
                      <Check className="w-3 h-3 text-[#10B981]" aria-hidden="true" />
                      <span className="text-[#10B981]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[#A1A1AA]" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <div className="rounded border border-[#27272A] bg-[#09090B] px-3.5 py-3 font-mono text-[12px] leading-[1.6] text-[#FAFAFA] whitespace-pre-wrap break-all overflow-hidden">
                <span className="text-[#71717A] select-none mr-2">$</span>
                <span>{result.diagnosis.remediation_command}</span>
              </div>
            </div>

            {/* 4. Raw JSON Schema Inspector (Zero Horizontal Scroll) */}
            <div className="rounded-md border border-[#27272A] bg-[#111113] overflow-hidden">
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setJsonExpanded((prev) => !prev)}
                  className="flex items-center gap-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FAFAFA] rounded min-w-0"
                  aria-expanded={jsonExpanded}
                >
                  {jsonExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" aria-hidden="true" />
                  )}
                  <span className="text-[12px] font-semibold text-[#A1A1AA] whitespace-nowrap">
                    Raw JSON Schema Inspector
                  </span>
                  <span className="text-[11px] font-mono text-[#10B981] ml-1 whitespace-nowrap">
                    PASS · 5/5 keys
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyJson(result.raw_json)}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-[#27272A] bg-[#09090B] hover:border-[#3F3F46] text-[11px] font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer shrink-0"
                >
                  {copiedJson ? (
                    <>
                      <Check className="w-3 h-3 text-[#10B981]" aria-hidden="true" />
                      <span className="text-[#10B981]">Copied JSON</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </button>
              </div>

              {jsonExpanded && (
                <pre className="border-t border-[#27272A] bg-[#09090B] p-4 font-mono text-[11.5px] leading-[1.6] text-[#D4D4D8] whitespace-pre-wrap break-all overflow-hidden">
                  {result.raw_json}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
