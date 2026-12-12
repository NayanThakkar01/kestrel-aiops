export type SeverityLevel = 'CRITICAL' | 'WARNING' | 'RESOLVED';

export type ApiMode = 'live' | 'preview' | 'cors_fallback';

export interface TriageDiagnosis {
  severity: SeverityLevel;
  service: string;
  root_cause: string;
  remediation_command: string;
  confidence: number;
}

export interface TriageResponse {
  mode: ApiMode;
  model: string;
  latency_ms: number;
  schema_valid: boolean;
  diagnosis: TriageDiagnosis;
  raw_json: string;
  timestamp: string;
}

export interface IncidentPreset {
  id: string;
  label: string;
  shortLabel: string;
  serviceHint: string;
  logs: string;
}

export interface BenchmarkScenarioResult {
  id: string;
  label: string;
  adaption: {
    latency_ms: number;
    schema_valid: boolean;
    diagnosis: TriageDiagnosis;
    raw_json: string;
    sentence_count: number;
  };
  baseModel: {
    latency_ms: number;
    schema_valid: boolean;
    schema_error: string | null;
    raw_output: string;
    sentence_count: number;
  };
}
