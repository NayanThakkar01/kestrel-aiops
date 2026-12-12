const ADAPTION_ENDPOINT = 'https://api.prod.adaptionlabs.ai/api/v1/responses';
const ADAPTION_MODEL = 'qwen3.5-397b';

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

type SeverityLevel = 'CRITICAL' | 'WARNING' | 'RESOLVED';

interface TriageDiagnosis {
  severity: SeverityLevel;
  service: string;
  root_cause: string;
  remediation_command: string;
  confidence: number;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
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

function getServerApiKey(request: Request): string {
  const headerKey = (request.headers.get('x-adaption-key') || '').trim();
  if (headerKey) {
    return headerKey;
  }

  const nodeProcess =
    typeof process !== 'undefined' && process && typeof process === 'object'
      ? (process as { env?: Record<string, string | undefined> })
      : null;

  return (nodeProcess?.env?.ADAPTION_API_KEY || '').trim();
}

export async function GET(request: Request): Promise<Response> {
  const apiKey = getServerApiKey(request);
  return jsonResponse({
    status: 'operational',
    mode: apiKey ? 'live' : 'preview',
    model: ADAPTION_MODEL,
  });
}

export async function POST(request: Request): Promise<Response> {
  let body: { logs?: unknown } | undefined;
  try {
    body = (await request.json()) as { logs?: unknown };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (!body || typeof body.logs !== 'string') {
    return jsonResponse({ error: 'Request body must contain a "logs" string.' }, 400);
  }

  const logs = body.logs.trim();
  if (logs.length < 5) {
    return jsonResponse({ error: 'Log payload is too short. Paste at least one log line.' }, 400);
  }
  if (logs.length > 40000) {
    return jsonResponse({ error: 'Log payload exceeds the 40,000-character limit.' }, 400);
  }

  const apiKey = getServerApiKey(request);
  if (!apiKey) {
    return jsonResponse(
      {
        error: 'ADAPTION_API_KEY is not configured on the server or x-adaption-key header.',
        code: 'NO_API_KEY',
      },
      401,
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);
  const startTime = performance.now();

  try {
    const upstreamResponse = await fetch(ADAPTION_ENDPOINT, {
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
    clearTimeout(timeoutId);

    const rawBody = await upstreamResponse.text();

    if (!upstreamResponse.ok) {
      let detail = `Adaption API responded with HTTP ${upstreamResponse.status}.`;
      if (rawBody.trim().startsWith('{')) {
        try {
          const parsedErr = JSON.parse(rawBody) as {
            error?: { message?: string } | string;
            message?: string;
            detail?: string;
          };
          if (typeof parsedErr.error === 'string') {
            detail = parsedErr.error;
          } else if (parsedErr.error?.message) {
            detail = parsedErr.error.message;
          } else if (parsedErr.message) {
            detail = parsedErr.message;
          } else if (parsedErr.detail) {
            detail = parsedErr.detail;
          }
        } catch {
          // keep generic HTTP status message
        }
      }
      return jsonResponse({ error: detail, latency_ms, mode: 'live' }, 502);
    }

    let upstreamData: unknown;
    try {
      upstreamData = JSON.parse(rawBody);
    } catch {
      return jsonResponse(
        {
          error: 'Adaption API returned non-JSON payload.',
          latency_ms,
          mode: 'live',
        },
        502,
      );
    }

    const extractedText = extractTextFromResponsesApi(upstreamData);
    if (!extractedText) {
      return jsonResponse(
        {
          error: 'Adaption API returned an empty output payload.',
          latency_ms,
          mode: 'live',
          schema_valid: false,
        },
        502,
      );
    }

    let parsedObject: unknown;
    try {
      parsedObject = parseJsonFromModelText(extractedText);
    } catch (parseErr) {
      return jsonResponse(
        {
          error:
            parseErr instanceof Error
              ? parseErr.message
              : 'Failed to parse JSON from model response.',
          latency_ms,
          mode: 'live',
          schema_valid: false,
        },
        422,
      );
    }

    const validation = normalizeDiagnosis(parsedObject);
    if (!validation.valid || !validation.diagnosis) {
      return jsonResponse(
        {
          error: validation.error || 'Model output failed 5-key JSON schema validation.',
          latency_ms,
          mode: 'live',
          schema_valid: false,
        },
        422,
      );
    }

    return jsonResponse({
      mode: 'live',
      model: ADAPTION_MODEL,
      latency_ms,
      schema_valid: true,
      diagnosis: validation.diagnosis,
      raw_json: JSON.stringify(validation.diagnosis, null, 2),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    clearTimeout(timeoutId);
    const latency_ms = Math.round(performance.now() - startTime);
    const isAbort = err instanceof Error && err.name === 'AbortError';

    return jsonResponse(
      {
        error: isAbort
          ? 'Adaption API request timed out after 60,000ms.'
          : err instanceof Error
            ? `Failed to reach Adaption API: ${err.message}`
            : 'Unexpected error communicating with Adaption API.',
        latency_ms,
        mode: 'live',
      },
      504,
    );
  }
}
