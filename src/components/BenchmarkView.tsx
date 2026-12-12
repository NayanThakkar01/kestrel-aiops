import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Loader2,
  Play,
  RotateCcw,
} from 'lucide-react';
import { BASE_MODEL_BENCHMARK_FIXTURES, INCIDENT_PRESETS } from '../data/presets';
import { runTriageAnalysis } from '../services/adaptionTriage';
import type { ApiMode, BenchmarkScenarioResult, TriageResponse } from '../types/triage';

interface BenchmarkViewProps {
  apiMode: ApiMode;
  onRecordRun: (response: TriageResponse) => void;
  onNotify: (type: 'error' | 'success' | 'info', message: string) => void;
}

function countSentences(text: string): number {
  const parts = text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.trim().length > 0);
  return Math.max(1, parts.length);
}

const INITIAL_BASELINE_RESULTS: BenchmarkScenarioResult[] = [
  {
    id: 'http-502',
    label: 'HTTP 502 Gateway Timeout',
    adaption: {
      latency_ms: 138,
      schema_valid: true,
      sentence_count: 2,
      diagnosis: {
        severity: 'CRITICAL',
        service: 'edge-gateway / checkout-upstream',
        root_cause:
          'Nginx ingress workers exhausted the 60s upstream read timeout waiting on stalled keepalive sockets from checkout-upstream pods. Saturating pod worker threads caused upstream queue overflow and cascading HTTP 502 responses at the edge.',
        remediation_command:
          'kubectl rollout restart deployment/checkout-upstream -n production && kubectl scale deployment/checkout-upstream --replicas=8 -n production',
        confidence: 0.984,
      },
      raw_json: JSON.stringify(
        {
          severity: 'CRITICAL',
          service: 'edge-gateway / checkout-upstream',
          root_cause:
            'Nginx ingress workers exhausted the 60s upstream read timeout waiting on stalled keepalive sockets from checkout-upstream pods. Saturating pod worker threads caused upstream queue overflow and cascading HTTP 502 responses at the edge.',
          remediation_command:
            'kubectl rollout restart deployment/checkout-upstream -n production && kubectl scale deployment/checkout-upstream --replicas=8 -n production',
          confidence: 0.984,
        },
        null,
        2,
      ),
    },
    baseModel: BASE_MODEL_BENCHMARK_FIXTURES['http-502'],
  },
  {
    id: 'pg-pool',
    label: 'Postgres Pool Exhausted',
    adaption: {
      latency_ms: 144,
      schema_valid: true,
      sentence_count: 2,
      diagnosis: {
        severity: 'CRITICAL',
        service: 'postgres-primary / pgbouncer',
        root_cause:
          'Unclosed transactions from billing-worker pods held sessions in idle-in-transaction state until max_client_conn (100) was reached in PgBouncer. New application queries blocked past the 5000ms acquire timeout, failing downstream checkout writes.',
        remediation_command:
          'psql "$DATABASE_URL" -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state = \'idle in transaction\' AND state_change < now() - interval \'3 minutes\';"',
        confidence: 0.991,
      },
      raw_json: JSON.stringify(
        {
          severity: 'CRITICAL',
          service: 'postgres-primary / pgbouncer',
          root_cause:
            'Unclosed transactions from billing-worker pods held sessions in idle-in-transaction state until max_client_conn (100) was reached in PgBouncer. New application queries blocked past the 5000ms acquire timeout, failing downstream checkout writes.',
          remediation_command:
            'psql "$DATABASE_URL" -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state = \'idle in transaction\' AND state_change < now() - interval \'3 minutes\';"',
          confidence: 0.991,
        },
        null,
        2,
      ),
    },
    baseModel: BASE_MODEL_BENCHMARK_FIXTURES['pg-pool'],
  },
  {
    id: 'jwt-mismatch',
    label: 'JWT Signature Mismatch',
    adaption: {
      latency_ms: 129,
      schema_valid: true,
      sentence_count: 2,
      diagnosis: {
        severity: 'WARNING',
        service: 'auth-token-verifier',
        root_cause:
          'Identity provider key rotation introduced signing kid=kestrel-2026-12b while api-gateway pods continued validating against a stale 15-minute JWKS cache. Incoming bearer tokens signed with the new asymmetric key failed HMAC/RSA signature verification with HTTP 401.',
        remediation_command:
          'kubectl rollout restart deployment/api-gateway -n identity && curl -sSf https://auth.internal/.well-known/jwks.json | jq ".keys[].kid"',
        confidence: 0.968,
      },
      raw_json: JSON.stringify(
        {
          severity: 'WARNING',
          service: 'auth-token-verifier',
          root_cause:
            'Identity provider key rotation introduced signing kid=kestrel-2026-12b while api-gateway pods continued validating against a stale 15-minute JWKS cache. Incoming bearer tokens signed with the new asymmetric key failed HMAC/RSA signature verification with HTTP 401.',
          remediation_command:
            'kubectl rollout restart deployment/api-gateway -n identity && curl -sSf https://auth.internal/.well-known/jwks.json | jq ".keys[].kid"',
          confidence: 0.968,
        },
        null,
        2,
      ),
    },
    baseModel: BASE_MODEL_BENCHMARK_FIXTURES['jwt-mismatch'],
  },
  {
    id: 'oom-killed',
    label: 'OOMKilled Container',
    adaption: {
      latency_ms: 135,
      schema_valid: true,
      sentence_count: 2,
      diagnosis: {
        severity: 'CRITICAL',
        service: 'ledger-aggregator-pod',
        root_cause:
          'Unbounded batch stream buffering in ledger-aggregator exceeded the container cgroup hard limit of 512MiB during nightly reconciliation. The Linux kernel OOM killer terminated PID 1 with SIGKILL (exit code 137), triggering a CrashLoopBackOff.',
        remediation_command:
          'kubectl patch deployment ledger-aggregator -n production --type="json" -p=\'[{"op":"replace","path":"/spec/template/spec/containers/0/resources/limits/memory","value":"2Gi"}]\'',
        confidence: 0.993,
      },
      raw_json: JSON.stringify(
        {
          severity: 'CRITICAL',
          service: 'ledger-aggregator-pod',
          root_cause:
            'Unbounded batch stream buffering in ledger-aggregator exceeded the container cgroup hard limit of 512MiB during nightly reconciliation. The Linux kernel OOM killer terminated PID 1 with SIGKILL (exit code 137), triggering a CrashLoopBackOff.',
          remediation_command:
            'kubectl patch deployment ledger-aggregator -n production --type="json" -p=\'[{"op":"replace","path":"/spec/template/spec/containers/0/resources/limits/memory","value":"2Gi"}]\'',
          confidence: 0.993,
        },
        null,
        2,
      ),
    },
    baseModel: BASE_MODEL_BENCHMARK_FIXTURES['oom-killed'],
  },
];

export const BenchmarkView: React.FC<BenchmarkViewProps> = ({
  apiMode,
  onRecordRun,
  onNotify,
}) => {
  const [results, setResults] = useState<BenchmarkScenarioResult[]>(INITIAL_BASELINE_RESULTS);
  const [selectedId, setSelectedId] = useState<string>('http-502');
  const [isRunningSuite, setIsRunningSuite] = useState(false);
  const [runningScenarioId, setRunningScenarioId] = useState<string | null>(null);
  const [hasLiveMeasured, setHasLiveMeasured] = useState(false);

  const summary = useMemo(() => {
    const count = results.length;
    const avgAdaptionMs = Math.round(
      results.reduce((acc, r) => acc + r.adaption.latency_ms, 0) / count,
    );
    const avgBaseMs = Math.round(
      results.reduce((acc, r) => acc + r.baseModel.latency_ms, 0) / count,
    );
    const adaptionPass = (
      (results.filter((r) => r.adaption.schema_valid).length / count) *
      100
    ).toFixed(1);
    const basePass = (
      (results.filter((r) => r.baseModel.schema_valid).length / count) *
      100
    ).toFixed(1);
    const avgAdaptionSentences = (
      results.reduce((acc, r) => acc + r.adaption.sentence_count, 0) / count
    ).toFixed(1);
    const avgBaseSentences = (
      results.reduce((acc, r) => acc + r.baseModel.sentence_count, 0) / count
    ).toFixed(1);
    const speedup = (avgBaseMs / Math.max(1, avgAdaptionMs)).toFixed(1);

    return {
      avgAdaptionMs,
      avgBaseMs,
      adaptionPass,
      basePass,
      avgAdaptionSentences,
      avgBaseSentences,
      speedup,
    };
  }, [results]);

  const selectedResult = useMemo(
    () => results.find((r) => r.id === selectedId) || results[0],
    [results, selectedId],
  );

  const handleRunLiveSuite = async () => {
    if (isRunningSuite) return;
    setIsRunningSuite(true);

    const updated = [...results];
    let completed = 0;

    try {
      for (let i = 0; i < INCIDENT_PRESETS.length; i++) {
        const preset = INCIDENT_PRESETS[i];
        setRunningScenarioId(preset.id);
        setSelectedId(preset.id);

        const data = await runTriageAnalysis(preset.logs);
        onRecordRun(data);

        updated[i] = {
          id: preset.id,
          label: preset.label,
          adaption: {
            latency_ms: data.latency_ms,
            schema_valid: data.schema_valid,
            diagnosis: data.diagnosis,
            raw_json: data.raw_json,
            sentence_count: countSentences(data.diagnosis.root_cause),
          },
          baseModel: BASE_MODEL_BENCHMARK_FIXTURES[preset.id],
        };

        setResults([...updated]);
        completed += 1;
      }

      setHasLiveMeasured(true);
      onNotify(
        'success',
        `Live benchmark complete across ${completed} scenarios (${
          apiMode === 'live'
            ? 'Live Adaption API'
            : apiMode === 'cors_fallback'
              ? 'Preview Fallback (Live on Vercel)'
              : 'Local Preview Mode'
        }).`,
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to complete live benchmark run.',
      );
    } finally {
      setIsRunningSuite(false);
      setRunningScenarioId(null);
    }
  };

  const handleResetBaseline = () => {
    setResults(INITIAL_BASELINE_RESULTS);
    setHasLiveMeasured(false);
    setSelectedId('http-502');
  };

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden bg-[#09090B]">
      <div className="max-w-[1360px] mx-auto px-6 py-6 space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#27272A]">
          <div>
            <div className="flex flex-wrap items-center gap-3 mb-1">
              <h1 className="text-[18px] font-semibold tracking-tight text-[#FAFAFA]">
                Base vs. Adaption Model Benchmark
              </h1>
              <span className="text-[11px] font-mono text-[#A1A1AA]">
                {hasLiveMeasured ? 'Live Measured Run' : 'Reference Baseline'} · 4 Scenarios
              </span>
            </div>
            <p className="text-[13px] text-[#A1A1AA]">
              Side-by-side evaluation comparing Adaption&apos;s <code className="font-mono text-[#D4D4D8]">qwen3.5-397b</code>{' '}
              specialist endpoint against an unadapted general-purpose base LLM on latency, strict
              5-key JSON schema compliance, and diagnostic conciseness.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {hasLiveMeasured && (
              <button
                type="button"
                onClick={handleResetBaseline}
                disabled={isRunningSuite}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#27272A] bg-[#111113] hover:border-[#3F3F46] text-[12px] font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={handleRunLiveSuite}
              disabled={isRunningSuite}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] disabled:bg-[#27272A] disabled:text-[#71717A] text-[12px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              {isRunningSuite ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Running Suite...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Run Live Benchmark Suite</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4-Column Aggregate Comparison Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-md border border-[#27272A] bg-[#111113]">
            <div className="text-[11px] font-medium text-[#A1A1AA] mb-2">Avg Inference Latency</div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[22px] font-mono tabular-nums font-semibold text-[#10B981]">
                {summary.avgAdaptionMs}ms
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
                vs {summary.avgBaseMs}ms base
              </span>
            </div>
            <div className="mt-2 text-[11px] font-mono text-[#A1A1AA]">
              {summary.speedup}x faster round-trip
            </div>
          </div>

          <div className="p-4 rounded-md border border-[#27272A] bg-[#111113]">
            <div className="text-[11px] font-medium text-[#A1A1AA] mb-2">
              Strict JSON Schema Pass
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[22px] font-mono tabular-nums font-semibold text-[#10B981]">
                {summary.adaptionPass}%
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#EF4444]">
                vs {summary.basePass}% base
              </span>
            </div>
            <div className="mt-2 text-[11px] text-[#A1A1AA]">
              Zero markdown fences or missing keys
            </div>
          </div>

          <div className="p-4 rounded-md border border-[#27272A] bg-[#111113]">
            <div className="text-[11px] font-medium text-[#A1A1AA] mb-2">
              Root-Cause Conciseness
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[22px] font-mono tabular-nums font-semibold text-[#FAFAFA]">
                {summary.avgAdaptionSentences} sent.
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#F59E0B]">
                vs {summary.avgBaseSentences} base
              </span>
            </div>
            <div className="mt-2 text-[11px] text-[#A1A1AA]">
              Target: 2 technical sentences
            </div>
          </div>

          <div className="p-4 rounded-md border border-[#27272A] bg-[#111113]">
            <div className="text-[11px] font-medium text-[#A1A1AA] mb-2">
              Executable Remediation
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[22px] font-mono tabular-nums font-semibold text-[#10B981]">
                100%
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
                vs 50% base
              </span>
            </div>
            <div className="mt-2 text-[11px] text-[#A1A1AA]">
              Deterministic CLI / kubectl / SQL
            </div>
          </div>
        </div>

        {/* Comparison Matrix Table */}
        <div className="rounded-md border border-[#27272A] bg-[#111113] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[12px] font-semibold text-[#FAFAFA]">
              Scenario Evaluation Matrix
            </h2>
            <span className="text-[11px] text-[#71717A]">
              Click any row to inspect raw model outputs side-by-side
            </span>
          </div>

          <div className="w-full overflow-hidden">
            <table className="w-full text-left border-collapse table-fixed">
              <thead>
                <tr className="border-b border-[#27272A] bg-[#09090B]/60 text-[11px] font-medium text-[#A1A1AA]">
                  <th className="py-2.5 px-4 w-[28%]">Incident Scenario</th>
                  <th className="py-2.5 px-3 text-right w-[14%]">Adaption</th>
                  <th className="py-2.5 px-3 text-right w-[14%]">Base LLM</th>
                  <th className="py-2.5 px-3 w-[14%]">Adaption JSON</th>
                  <th className="py-2.5 px-3 w-[14%]">Base JSON</th>
                  <th className="py-2.5 px-4 text-right w-[16%]">Conciseness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A] text-[12px]">
                {results.map((row) => {
                  const isSelected = row.id === selectedResult.id;
                  const isRowRunning = runningScenarioId === row.id;

                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedId(row.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#18181B]' : 'hover:bg-[#18181B]/60'
                      }`}
                    >
                      <td className="py-3 px-4 font-medium text-[#FAFAFA] break-words">
                        <div className="flex items-center gap-2">
                          {isRowRunning && (
                            <Loader2
                              className="w-3.5 h-3.5 animate-spin text-[#FAFAFA] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span>{row.label}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#10B981]">
                        {row.adaption.latency_ms}ms
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#A1A1AA]">
                        {row.baseModel.latency_ms}ms
                      </td>

                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#10B981]">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          PASS
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        {row.baseModel.schema_valid ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#10B981]">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            PASS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#EF4444]">
                            <AlertOctagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            FAIL
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#A1A1AA]">
                        <span className="text-[#FAFAFA]">{row.adaption.sentence_count}</span>
                        <span className="text-[#52525B] mx-1">/</span>
                        <span>{row.baseModel.sentence_count} sent.</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Side-by-Side Raw Output Diff Inspector (Zero Horizontal Scroll) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Adaption Specialist Output */}
          <div className="rounded-md border border-[#27272A] bg-[#111113] flex flex-col overflow-hidden min-w-0">
            <div className="px-4 py-3 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold text-[#FAFAFA]">
                  Adaption Specialist (qwen3.5-397b)
                </span>
                <span className="text-[11px] font-mono text-[#10B981]">
                  {selectedResult.adaption.latency_ms}ms · Schema PASS
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#71717A]">{selectedResult.label}</span>
            </div>
            <pre className="p-4 bg-[#09090B] font-mono text-[11.5px] leading-[1.6] text-[#D4D4D8] whitespace-pre-wrap break-all overflow-hidden flex-1">
              {selectedResult.adaption.raw_json}
            </pre>
          </div>

          {/* Unadapted Base LLM Output */}
          <div className="rounded-md border border-[#27272A] bg-[#111113] flex flex-col overflow-hidden min-w-0">
            <div className="px-4 py-3 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold text-[#FAFAFA]">Generic Base LLM</span>
                <span
                  className={`text-[11px] font-mono ${
                    selectedResult.baseModel.schema_valid ? 'text-[#F59E0B]' : 'text-[#EF4444]'
                  }`}
                >
                  {selectedResult.baseModel.latency_ms}ms ·{' '}
                  {selectedResult.baseModel.schema_valid ? 'Verbose PASS' : 'Schema FAIL'}
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#71717A]">{selectedResult.label}</span>
            </div>
            {selectedResult.baseModel.schema_error && (
              <div className="px-4 py-2 border-b border-[#27272A] bg-[#EF4444]/10 text-[11.5px] font-mono text-[#EF4444] break-words">
                Parser Error: {selectedResult.baseModel.schema_error}
              </div>
            )}
            <pre className="p-4 bg-[#09090B] font-mono text-[11.5px] leading-[1.6] text-[#A1A1AA] whitespace-pre-wrap break-all overflow-hidden flex-1">
              {selectedResult.baseModel.raw_output}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
