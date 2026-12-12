import type { ApiMode, SeverityLevel, TriageDiagnosis, TriageResponse } from '../types/triage';

export const ADAPTION_ENDPOINT = 'https://api.prod.adaptionlabs.ai/api/v1/responses';
export const ADAPTION_MODEL = 'qwen3.5-397b';
const STORAGE_KEY = 'kestrel_adaption_api_key';

const SYSTEM_INSTRUCTIONS = `You are Kestrel, a deterministic AIOps incident triage specialist.
Analyze the provided raw production logs or stack trace and return ONLY a single valid JSON object with no markdown fences, no commentary, and exact keys:
{
  "severity": "CRITICAL" | "WARNING" | "RESOLVED",
  "service": "concise affected service or pod identifier",
  "root_cause": "concise, technical 2-sentence explanation identifying the exact failure mechanism and trigger",
  "remediation_command": "single actionable CLI, kubectl, psql, or curl remediation command",
  "confidence": 0.0 to 1.0 numeric confidence score
}
Strict rules:
- Output raw JSON only. Never wrap in markdown code fences.
- root_cause must be exactly 2 concise technical sentences.
- severity must be one of CRITICAL, WARNING, or RESOLVED.
- confidence must be a number between 0 and 1.`;

export type KeySource = 'localStorage' | 'env' | 'none';

export function getStoredApiKey(): string {
  try {
    return (window.localStorage.getItem(STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredApiKey(key: string): void {
  const trimmed = key.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export function clearStoredApiKey(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function resolveAdaptionApiKey(): { apiKey: string; source: KeySource } {
  const stored = getStoredApiKey();
  if (stored) {
    return { apiKey: stored, source: 'localStorage' };
  }

  const viteEnv = (import.meta.env?.VITE_ADAPTION_API_KEY as string | undefined)?.trim();
  if (viteEnv) {
    return { apiKey: viteEnv, source: 'env' };
  }

  const nodeProcess =
    typeof process !== 'undefined' && process && typeof process === 'object'
      ? (process as { env?: Record<string, string | undefined> })
      : null;
  const processEnv = nodeProcess?.env?.ADAPTION_API_KEY?.trim();
  if (processEnv) {
    return { apiKey: processEnv, source: 'env' };
  }

  return { apiKey: '', source: 'none' };
}

export function getCurrentApiMode(): ApiMode {
  return resolveAdaptionApiKey().apiKey ? 'live' : 'preview';
}

export class TriageExecutionError extends Error {
  latencyMs?: number;
  schemaValid?: boolean;

  constructor(message: string, latencyMs?: number, schemaValid?: boolean) {
    super(message);
    this.name = 'TriageExecutionError';
    this.latencyMs = latencyMs;
    this.schemaValid = schemaValid;
  }
}

function normalizeDiagnosis(
  raw: unknown,
): { valid: boolean; diagnosis: TriageDiagnosis | null; error?: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, diagnosis: null, error: 'Model output was not a JSON object.' };
  }

  const obj = raw as Record<string, unknown>;
  const requiredKeys = [
    'severity',
    'service',
    'root_cause',
    'remediation_command',
    'confidence',
  ] as const;

  for (const key of requiredKeys) {
    if (!(key in obj) || obj[key] === undefined || obj[key] === null) {
      return { valid: false, diagnosis: null, error: `Missing required schema key: ${key}` };
    }
  }

  const rawSeverity = String(obj.severity).toUpperCase().trim();
  const severity: SeverityLevel =
    rawSeverity === 'CRITICAL' || rawSeverity === 'WARNING' || rawSeverity === 'RESOLVED'
      ? rawSeverity
      : 'WARNING';

  const service = String(obj.service).trim();
  const root_cause = String(obj.root_cause).trim();
  const remediation_command = String(obj.remediation_command).trim();

  let confidence = Number(obj.confidence);
  if (!Number.isFinite(confidence)) {
    return { valid: false, diagnosis: null, error: 'Invalid numeric confidence value.' };
  }
  if (confidence > 1 && confidence <= 100) {
    confidence = Number((confidence / 100).toFixed(3));
  }
  confidence = Math.min(1, Math.max(0, Number(confidence.toFixed(3))));

  if (!service || !root_cause || !remediation_command) {
    return { valid: false, diagnosis: null, error: 'All schema string fields must be non-empty.' };
  }

  return {
    valid: true,
    diagnosis: {
      severity,
      service,
      root_cause,
      remediation_command,
      confidence,
    },
  };
}

function extractTextFromResponsesApi(payload: unknown): string {
  if (!payload || typeof payload !== 'object') {
    return '';
  }

  const data = payload as Record<string, unknown>;

  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }

  if (Array.isArray(data.output)) {
    const parts: string[] = [];
    for (const item of data.output) {
      if (item && typeof item === 'object') {
        const entry = item as Record<string, unknown>;
        if (typeof entry.text === 'string' && entry.text.trim()) {
          parts.push(entry.text.trim());
        }
        if (Array.isArray(entry.content)) {
          for (const block of entry.content) {
            if (block && typeof block === 'object') {
              const b = block as Record<string, unknown>;
              if (typeof b.text === 'string' && b.text.trim()) {
                parts.push(b.text.trim());
              }
            }
          }
        }
      }
    }
    if (parts.length > 0) {
      return parts.join('\n').trim();
    }
  }

  if (Array.isArray(data.choices) && data.choices.length > 0) {
    const first = data.choices[0] as Record<string, unknown>;
    const msg = first?.message as Record<string, unknown> | undefined;
    if (msg && typeof msg.content === 'string') {
      return msg.content.trim();
    }
  }

  if ('severity' in data && 'service' in data && 'root_cause' in data) {
    return JSON.stringify(data);
  }

  return '';
}

function parseJsonFromModelText(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Model response did not contain a valid JSON object.');
  }
}

function extractServiceName(logs: string): string {
  const serviceMatch =
    logs.match(/(?:service|svc|app|pod|container|logger)[=:\s/]+([a-zA-Z0-9._-]{2,40})/i) ||
    logs.match(/\[([a-zA-Z0-9._-]{3,32})\]/);
  if (serviceMatch && serviceMatch[1]) {
    return serviceMatch[1].toLowerCase();
  }
  return 'core-runtime-service';
}

function analyzePreviewLogs(logs: string): TriageDiagnosis {
  const lower = logs.toLowerCase();

  if (
    lower.includes('502') ||
    lower.includes('bad gateway') ||
    lower.includes('upstream timed out') ||
    lower.includes('upstream prematurely closed')
  ) {
    return {
      severity: 'CRITICAL',
      service: 'edge-gateway / checkout-upstream',
      root_cause:
        'Nginx ingress workers exhausted the 60s upstream read timeout waiting on stalled keepalive sockets from checkout-upstream pods. Saturating pod worker threads caused upstream queue overflow and cascading HTTP 502 responses at the edge.',
      remediation_command:
        'kubectl rollout restart deployment/checkout-upstream -n production && kubectl scale deployment/checkout-upstream --replicas=8 -n production',
      confidence: 0.984,
    };
  }

  if (
    lower.includes('pool exhausted') ||
    lower.includes('remaining connection slots') ||
    lower.includes('pgbouncer') ||
    lower.includes('too many clients') ||
    (lower.includes('postgres') && lower.includes('timeout'))
  ) {
    return {
      severity: 'CRITICAL',
      service: 'postgres-primary / pgbouncer',
      root_cause:
        'Unclosed transactions from billing-worker pods held sessions in idle-in-transaction state until max_client_conn (100) was reached in PgBouncer. New application queries blocked past the 5000ms acquire timeout, failing downstream checkout writes.',
      remediation_command:
        'psql "$DATABASE_URL" -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state = \'idle in transaction\' AND state_change < now() - interval \'3 minutes\';"',
      confidence: 0.991,
    };
  }

  if (
    lower.includes('jwt') ||
    lower.includes('signature') ||
    lower.includes('jwks') ||
    lower.includes('kid') ||
    lower.includes('invalid token')
  ) {
    return {
      severity: 'WARNING',
      service: 'auth-token-verifier',
      root_cause:
        'Identity provider key rotation introduced signing kid=kestrel-2026-12b while api-gateway pods continued validating against a stale 15-minute JWKS cache. Incoming bearer tokens signed with the new asymmetric key failed HMAC/RSA signature verification with HTTP 401.',
      remediation_command:
        'kubectl rollout restart deployment/api-gateway -n identity && curl -sSf https://auth.internal/.well-known/jwks.json | jq ".keys[].kid"',
      confidence: 0.968,
    };
  }

  if (
    lower.includes('oomkilled') ||
    lower.includes('exit code 137') ||
    lower.includes('out of memory') ||
    lower.includes('memory cgroup')
  ) {
    return {
      severity: 'CRITICAL',
      service: 'ledger-aggregator-pod',
      root_cause:
        'Unbounded batch stream buffering in ledger-aggregator exceeded the container cgroup hard limit of 512MiB during nightly reconciliation. The Linux kernel OOM killer terminated PID 1 with SIGKILL (exit code 137), triggering a CrashLoopBackOff.',
      remediation_command:
        'kubectl patch deployment ledger-aggregator -n production --type="json" -p=\'[{"op":"replace","path":"/spec/template/spec/containers/0/resources/limits/memory","value":"2Gi"}]\'',
      confidence: 0.993,
    };
  }

  if (lower.includes('resolved') || lower.includes('recovered') || lower.includes('healthy')) {
    return {
      severity: 'RESOLVED',
      service: extractServiceName(logs),
      root_cause:
        'Health probes and readiness endpoints returned consecutive HTTP 200 responses after connection draining completed. Error rates and p99 request latency returned within baseline SLO thresholds.',
      remediation_command: 'kubectl get pods -A --field-selector=status.phase!=Running',
      confidence: 0.942,
    };
  }

  const detectedService = extractServiceName(logs);
  const isCritical =
    lower.includes('fatal') ||
    lower.includes('panic') ||
    lower.includes('critical') ||
    lower.includes('crash') ||
    lower.includes('500') ||
    lower.includes('econnrefused');

  const firstErrorLine =
    logs
      .split('\n')
      .map((line) => line.trim())
      .find((line) => /error|fatal|exception|panic|fail|timeout|warn/i.test(line)) ||
    logs.trim().split('\n')[0]?.trim() ||
    'Unhandled runtime anomaly';

  const sanitizedSnippet = firstErrorLine.slice(0, 110).replace(/"/g, "'");

  return {
    severity: isCritical ? 'CRITICAL' : 'WARNING',
    service: detectedService,
    root_cause: `Service ${detectedService} emitted an operational fault matching "${sanitizedSnippet}". Downstream request pipelines experienced elevated failure rates due to resource contention or dependency unavailability.`,
    remediation_command: `kubectl logs -l app=${detectedService.replace(/[^a-zA-Z0-9_-]/g, '-')} --tail=200 --since=15m && kubectl describe pods -l app=${detectedService.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
    confidence: isCritical ? 0.918 : 0.884,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function buildSimulatedResponse(logs: string, mode: ApiMode): Promise<TriageResponse> {
  const startTime = performance.now();
  const deterministicJitter = 115 + (logs.length % 48);
  await sleep(deterministicJitter);
  const diagnosis = analyzePreviewLogs(logs);
  const latency_ms = Math.round(performance.now() - startTime);

  return {
    mode,
    model: ADAPTION_MODEL,
    latency_ms,
    schema_valid: true,
    diagnosis,
    raw_json: JSON.stringify(diagnosis, null, 2),
    timestamp: new Date().toISOString(),
  };
}

async function tryServerlessProxy(
  logs: string,
  apiKey: string,
): Promise<{ handled: boolean; response?: TriageResponse; noApiKey?: boolean }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers['x-adaption-key'] = apiKey;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 60000);
  const startTime = performance.now();

  let res: Response;
  try {
    res = await fetch('/api/triage', {
      method: 'POST',
      headers,
      body: JSON.stringify({ logs }),
      signal: controller.signal,
    });
  } catch (err) {
    window.clearTimeout(timeoutId);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new TriageExecutionError(
        'Adaption API request timed out after 60,000ms.',
        Math.round(performance.now() - startTime),
      );
    }
    return { handled: false };
  } finally {
    window.clearTimeout(timeoutId);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawBody = await res.text();
  const trimmed = rawBody.trim();

  // If Vite in client-only preview returns index.html (<!doctype ...) or non-JSON 404/405, fall back
  if (trimmed.startsWith('<') || contentType.includes('text/html')) {
    return { handled: false };
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    if (res.status === 404 || res.status === 405) {
      return { handled: false };
    }
    throw new TriageExecutionError(
      `HTTP ${res.status}: /api/triage returned non-JSON response.`,
    );
  }

  if (!res.ok) {
    if (parsed.code === 'NO_API_KEY') {
      return { handled: true, noApiKey: true };
    }
    throw new TriageExecutionError(
      typeof parsed.error === 'string'
        ? parsed.error
        : `Server triage failed with HTTP ${res.status}.`,
      typeof parsed.latency_ms === 'number' ? parsed.latency_ms : undefined,
      typeof parsed.schema_valid === 'boolean' ? parsed.schema_valid : undefined,
    );
  }

  const normalizedResponse: TriageResponse = {
    ...(parsed as unknown as TriageResponse),
    mode: 'live',
  };

  return { handled: true, response: normalizedResponse };
}

export async function probeServerApiMode(): Promise<ApiMode | null> {
  try {
    const res = await fetch('/api/triage', { method: 'GET' });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const text = await res.text();
    if (!res.ok || text.trim().startsWith('<') || contentType.includes('text/html')) {
      return null;
    }
    const data = JSON.parse(text) as { mode?: unknown };
    if (data.mode === 'live' || data.mode === 'preview') {
      return data.mode;
    }
    return null;
  } catch {
    return null;
  }
}

export async function runTriageAnalysis(rawLogs: string): Promise<TriageResponse> {
  const logs = rawLogs.trim();
  if (logs.length < 5) {
    throw new TriageExecutionError('Log payload is too short. Paste at least one log line.');
  }
  if (logs.length > 40000) {
    throw new TriageExecutionError('Log payload exceeds the 40,000-character limit.');
  }

  const { apiKey } = resolveAdaptionApiKey();

  // 1. Try /api/triage first (works server-to-server on Vercel with zero CORS issues)
  const proxyAttempt = await tryServerlessProxy(logs, apiKey);
  if (proxyAttempt.handled) {
    if (proxyAttempt.response) {
      return proxyAttempt.response;
    }
    if (proxyAttempt.noApiKey) {
      return buildSimulatedResponse(logs, 'preview');
    }
  }

  // 2. Inside Google AI Studio's client-only preview (/api/triage returned HTML)
  if (!apiKey) {
    return buildSimulatedResponse(logs, 'preview');
  }

  // 3. Attempt direct browser fetch; if blocked by CORS, automatically fall back with cors_fallback badge
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 60000);
  const startTime = performance.now();

  try {
    const response = await fetch(ADAPTION_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: ADAPTION_MODEL,
        instructions: SYSTEM_INSTRUCTIONS,
        input: logs,
      }),
      signal: controller.signal,
    });

    const latency_ms = Math.round(performance.now() - startTime);
    window.clearTimeout(timeoutId);

    const contentType = response.headers.get('content-type') || '';
    const rawBody = await response.text();

    if (!response.ok) {
      let errorDetail = `HTTP ${response.status} ${response.statusText || 'Request Failed'}`.trim();
      if (rawBody.trim().startsWith('{')) {
        try {
          const errJson = JSON.parse(rawBody) as {
            error?: { message?: string } | string;
            message?: string;
            detail?: string;
          };
          if (typeof errJson.error === 'string') {
            errorDetail = `HTTP ${response.status}: ${errJson.error}`;
          } else if (errJson.error?.message) {
            errorDetail = `HTTP ${response.status}: ${errJson.error.message}`;
          } else if (errJson.message) {
            errorDetail = `HTTP ${response.status}: ${errJson.message}`;
          } else if (errJson.detail) {
            errorDetail = `HTTP ${response.status}: ${errJson.detail}`;
          }
        } catch {
          // keep generic HTTP error detail
        }
      } else if (rawBody.trim().length > 0) {
        const plainText = rawBody.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (plainText) {
          errorDetail = `HTTP ${response.status}: ${plainText.slice(0, 160)}`;
        }
      }
      throw new TriageExecutionError(errorDetail, latency_ms);
    }

    if (rawBody.trim().startsWith('<')) {
      throw new TriageExecutionError(
        `HTTP ${response.status}: Expected JSON from Adaption API but received HTML (${contentType || 'text/html'}).`,
        latency_ms,
      );
    }

    let upstreamData: unknown;
    try {
      upstreamData = JSON.parse(rawBody);
    } catch {
      throw new TriageExecutionError(
        `HTTP ${response.status}: Adaption API returned invalid JSON (${contentType || 'unknown content-type'}).`,
        latency_ms,
      );
    }

    const extractedText = extractTextFromResponsesApi(upstreamData);
    if (!extractedText) {
      throw new TriageExecutionError(
        'Adaption API returned an empty output payload.',
        latency_ms,
        false,
      );
    }

    let parsedObject: unknown;
    try {
      parsedObject = parseJsonFromModelText(extractedText);
    } catch (parseErr) {
      throw new TriageExecutionError(
        parseErr instanceof Error ? parseErr.message : 'Failed to parse JSON from model output.',
        latency_ms,
        false,
      );
    }

    const validation = normalizeDiagnosis(parsedObject);
    if (!validation.valid || !validation.diagnosis) {
      throw new TriageExecutionError(
        validation.error || 'Model output failed 5-key JSON schema validation.',
        latency_ms,
        false,
      );
    }

    return {
      mode: 'live',
      model: ADAPTION_MODEL,
      latency_ms,
      schema_valid: true,
      diagnosis: validation.diagnosis,
      raw_json: JSON.stringify(validation.diagnosis, null, 2),
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    window.clearTimeout(timeoutId);
    if (err instanceof TriageExecutionError) {
      throw err;
    }

    const latency_ms = Math.round(performance.now() - startTime);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new TriageExecutionError(
        'Adaption API request timed out after 60,000ms.',
        latency_ms,
      );
    }

    const message = err instanceof Error ? err.message : String(err);
    const isCorsOrNetwork =
      err instanceof TypeError || /failed to fetch|networkerror|cors|load failed/i.test(message);

    if (isCorsOrNetwork) {
      // Browser blocked direct cross-origin fetch — gracefully fall back for preview
      return buildSimulatedResponse(logs, 'cors_fallback');
    }

    throw new TriageExecutionError(`Adaption API request error: ${message}`, latency_ms);
  }
}
