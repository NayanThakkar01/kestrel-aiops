import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { BenchmarkView } from './components/BenchmarkView';
import { DiagnosisPane } from './components/DiagnosisPane';
import { LogIngestionPane } from './components/LogIngestionPane';
import { OverviewPage } from './components/OverviewPage';
import { StatusFooter } from './components/StatusFooter';
import { ToastContainer, type ToastItem } from './components/ToastContainer';
import { TopBar, type ActiveView } from './components/TopBar';
import { INCIDENT_PRESETS } from './data/presets';
import {
  clearStoredApiKey,
  getCurrentApiMode,
  probeServerApiMode,
  runTriageAnalysis,
  setStoredApiKey,
  TriageExecutionError,
} from './services/adaptionTriage';
import type { ApiMode, IncidentPreset, TriageResponse } from './types/triage';

interface TelemetryRun {
  latency_ms: number;
  schema_valid: boolean;
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [apiMode, setApiMode] = useState<ApiMode>(() => getCurrentApiMode());
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);

  const [logs, setLogs] = useState<string>(INCIDENT_PRESETS[0].logs);
  const [activePresetId, setActivePresetId] = useState<string | null>(INCIDENT_PRESETS[0].id);

  const [result, setResult] = useState<TriageResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runs, setRuns] = useState<TelemetryRun[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    void probeServerApiMode().then((serverMode) => {
      if (!cancelled && serverMode === 'live') {
        setApiMode('live');
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastItem['type'], message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        dismissToast(id);
      }, 5000);
    },
    [dismissToast],
  );

  const recordRun = useCallback(
    (response: TriageResponse) => {
      setApiMode((prev) => {
        if (response.mode === 'cors_fallback' && prev !== 'cors_fallback') {
          notify(
            'info',
            'Direct browser fetch blocked by CORS — showing Preview Fallback (runs live server-to-server via /api/triage on Vercel).',
          );
        }
        return response.mode;
      });
      setRuns((prev) => [
        ...prev,
        { latency_ms: response.latency_ms, schema_valid: response.schema_valid },
      ]);
    },
    [notify],
  );

  const handleSaveApiKey = (newKey: string) => {
    setStoredApiKey(newKey);
    const updatedMode = getCurrentApiMode();
    setApiMode(updatedMode);
    setIsKeyModalOpen(false);
    notify(
      updatedMode === 'live' ? 'success' : 'info',
      updatedMode === 'live'
        ? 'Adaption API key saved. Switched to Live Adaption API (qwen3.5-397b).'
        : 'API key cleared. Switched to Local Preview Mode.',
    );
  };

  const handleClearApiKey = () => {
    clearStoredApiKey();
    const updatedMode = getCurrentApiMode();
    setApiMode(updatedMode);
    setIsKeyModalOpen(false);
    notify(
      'info',
      updatedMode === 'live'
        ? 'Cleared saved browser key. Falling back to environment API key.'
        : 'Cleared saved browser key. Running in Local Preview Mode.',
    );
  };

  const handleSelectPreset = (preset: IncidentPreset) => {
    setActivePresetId(preset.id);
    setLogs(preset.logs);
    setError(null);
  };

  const handleChangeLogs = (value: string) => {
    setLogs(value);
    const matching = INCIDENT_PRESETS.find((p) => p.logs === value);
    setActivePresetId(matching ? matching.id : null);
  };

  const handleRunTriage = useCallback(async () => {
    const trimmed = logs.trim();
    if (trimmed.length < 5) {
      notify('error', 'Paste at least one log line before running triage analysis.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const payload = await runTriageAnalysis(trimmed);
      setResult(payload);
      recordRun(payload);
    } catch (err) {
      if (err instanceof TriageExecutionError) {
        if (typeof err.latencyMs === 'number' && err.schemaValid === false) {
          setRuns((prev) => [...prev, { latency_ms: err.latencyMs!, schema_valid: false }]);
        }
        setError(err.message);
        notify('error', err.message);
      } else {
        const msg = err instanceof Error ? err.message : 'Unexpected triage execution error.';
        setError(msg);
        notify('error', msg);
      }
    } finally {
      setIsLoading(false);
    }
  }, [logs, notify, recordRun]);

  // Global Cmd+Enter / Ctrl+Enter shortcut in Triage Console view
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (activeView !== 'triage') return;
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        const target = e.target as HTMLElement | null;
        if (target && target.tagName === 'TEXTAREA') {
          return;
        }
        e.preventDefault();
        if (!isLoading && logs.trim().length >= 5) {
          void handleRunTriage();
        }
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [activeView, handleRunTriage, isLoading, logs]);

  const telemetry = useMemo(() => {
    if (runs.length === 0) {
      return { avgLatencyMs: null, schemaPassRate: null };
    }
    const avgLatencyMs = Math.round(
      runs.reduce((sum, r) => sum + r.latency_ms, 0) / runs.length,
    );
    const passCount = runs.filter((r) => r.schema_valid).length;
    const schemaPassRate = (passCount / runs.length) * 100;
    return { avgLatencyMs, schemaPassRate };
  }, [runs]);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#09090B] text-[#FAFAFA] overflow-x-hidden lg:overflow-hidden">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        apiMode={apiMode}
        avgLatencyMs={telemetry.avgLatencyMs}
        schemaPassRate={telemetry.schemaPassRate}
        runCount={runs.length}
        onOpenApiKeyModal={() => setIsKeyModalOpen(true)}
      />

      <main className="flex-1 min-h-0 flex flex-col overflow-x-hidden">
        {activeView === 'overview' ? (
          <OverviewPage
            onLaunchConsole={() => setActiveView('triage')}
            onOpenBenchmark={() => setActiveView('benchmark')}
            apiMode={apiMode}
            onOpenApiKeyModal={() => setIsKeyModalOpen(true)}
          />
        ) : activeView === 'triage' ? (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-x-hidden">
            <LogIngestionPane
              logs={logs}
              onChangeLogs={handleChangeLogs}
              presets={INCIDENT_PRESETS}
              activePresetId={activePresetId}
              onSelectPreset={handleSelectPreset}
              onRunTriage={handleRunTriage}
              isLoading={isLoading}
            />
            <DiagnosisPane
              result={result}
              isLoading={isLoading}
              error={error}
              onRunTriage={handleRunTriage}
              hasInput={logs.trim().length >= 5}
            />
          </div>
        ) : (
          <BenchmarkView apiMode={apiMode} onRecordRun={recordRun} onNotify={notify} />
        )}
      </main>

      <StatusFooter />
      <ApiKeyModal
        isOpen={isKeyModalOpen}
        onClose={() => setIsKeyModalOpen(false)}
        onSaveKey={handleSaveApiKey}
        onClearKey={handleClearApiKey}
      />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
