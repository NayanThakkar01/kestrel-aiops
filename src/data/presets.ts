import type { IncidentPreset } from '../types/triage';

export const INCIDENT_PRESETS: IncidentPreset[] = [
  {
    id: 'http-502',
    label: 'HTTP 502 Gateway Timeout',
    shortLabel: 'HTTP 502 Gateway Timeout',
    serviceHint: 'edge-gateway / checkout-upstream',
    logs: `2026-12-11T23:14:02.118Z [error] 412#412: *981423 upstream timed out (110: Connection timed out) while reading response header from upstream, client: 10.42.8.19, server: api.kestrel.prod, request: "POST /v2/checkout/confirm HTTP/2.0", upstream: "http://10.42.19.84:8080/v2/checkout/confirm", host: "api.kestrel.prod"
2026-12-11T23:14:02.121Z [warn] nginx-ingress-controller: upstream "prod-checkout-upstream-8080" failed (502 Bad Gateway) after 60001ms
2026-12-11T23:14:02.409Z [error] envoy-proxy[18]: cluster="checkout-upstream" upstream_reset_before_response_started{remote_connection_termination} active_conns=512 max_pending=512
2026-12-11T23:14:03.012Z [error] checkout-upstream-7c9f4b8d6-xk29p: WorkerThreadPool exhausted (64/64 threads blocked in SocketInputStream.socketRead0)
    at com.kestrel.checkout.gateway.PaymentClient.authorize(PaymentClient.java:184)
    at com.kestrel.checkout.service.OrderService.confirm(OrderService.java:92)
    at com.kestrel.checkout.http.CheckoutHandler.handle(CheckoutHandler.java:47)
2026-12-11T23:14:03.440Z [critical] edge-gateway: 5xx rate jumped to 38.4% over 30s window; tripping circuit breaker for /v2/checkout/confirm`,
  },
  {
    id: 'pg-pool',
    label: 'Postgres Pool Exhausted',
    shortLabel: 'Postgres Pool Exhausted',
    serviceHint: 'postgres-primary / pgbouncer',
    logs: `2026-12-11T23:08:41.004Z [error] pgbouncer[102]: pooler_error: no more connections allowed (max_client_conn=100, active_server=98, idle_in_transaction=84)
2026-12-11T23:08:41.219Z [error] billing-worker-5b8d9f4c7-m4n2v: sqlalchemy.exc.TimeoutError: QueuePool limit of size 20 overflow 10 reached, connection timed out, timeout 5.00
2026-12-11T23:08:41.220Z Traceback (most recent call last):
  File "/app/billing/repo/ledger.py", line 142, in record_invoice_settlement
    async with self.engine.begin() as conn:
  File "/usr/local/lib/python3.12/site-packages/sqlalchemy/pool/impl.py", line 179, in _do_get
    raise exc.TimeoutError("QueuePool limit reached")
2026-12-11T23:08:41.615Z [fatal] postgres-primary: FATAL: remaining connection slots are reserved for roles with the SUPERUSER attribute
2026-12-11T23:08:42.088Z [critical] pg_stat_activity: 84 connections stuck in "idle in transaction" > 420s originating from pod billing-worker-5b8d9f4c7-old`,
  },
  {
    id: 'jwt-mismatch',
    label: 'JWT Signature Mismatch',
    shortLabel: 'JWT Signature Mismatch',
    serviceHint: 'auth-token-verifier',
    logs: `2026-12-11T22:57:14.882Z [warn] auth-token-verifier: Token validation failed for kid="kestrel-2026-12b" (alg=RS256)
2026-12-11T22:57:14.883Z [error] api-gateway-64c8b9d5f-q9w2z: JsonWebTokenError: invalid signature
    at Object.verify (/app/node_modules/jsonwebtoken/verify.js:171:19)
    at AuthMiddleware.verifyBearer (/app/src/middleware/auth.ts:63:28)
    at process.processTicksAndRejections (node:internal/process/task_queues:95:5)
2026-12-11T22:57:15.102Z [warn] jwks-cache: Cached JWKS keyset age=812s (TTL=900s); active key IDs=["kestrel-2026-11a"] missing requested kid="kestrel-2026-12b"
2026-12-11T22:57:15.441Z [error] edge-auth: HTTP 401 Unauthorized spike on /v1/account/* (1,420 rejected tokens/min) after IdP key rotation`,
  },
  {
    id: 'oom-killed',
    label: 'OOMKilled Container',
    shortLabel: 'OOMKilled Container',
    serviceHint: 'ledger-aggregator-pod',
    logs: `2026-12-11T23:01:19.011Z [warn] ledger-aggregator-6f7d8c9b4-v8z1k: Heap allocation surged to 498.6MiB / 512MiB during batch reconciliation job #99412
2026-12-11T23:01:19.304Z [error] kernel: Memory cgroup out of memory: Killed process 1 (node) total-vm:1482912kB, anon-rss:523840kB, file-rss:420kB, shmem-rss:0kB
2026-12-11T23:01:19.309Z [critical] kubelet[node-pool-04]: Container "ledger-aggregator" in pod "ledger-aggregator-6f7d8c9b4-v8z1k" terminated with Exit Code 137 (OOMKilled)
2026-12-11T23:01:21.500Z [error] k8s-scheduler: Back-off restarting failed container ledger-aggregator in pod ledger-aggregator-6f7d8c9b4-v8z1k_production (CrashLoopBackOff, restarts=6)`,
  },
];

export interface BaseModelFixture {
  latency_ms: number;
  schema_valid: boolean;
  schema_error: string | null;
  raw_output: string;
  sentence_count: number;
}

export const BASE_MODEL_BENCHMARK_FIXTURES: Record<string, BaseModelFixture> = {
  'http-502': {
    latency_ms: 1420,
    schema_valid: false,
    schema_error: 'Wrapped in markdown code fence with conversational preamble; unexpected key "steps".',
    sentence_count: 5,
    raw_output: `Sure! Looking at the nginx and Envoy logs you shared, it appears your checkout service is experiencing a 502 Bad Gateway timeout. Here is a structured breakdown of what might be happening:

\`\`\`json
{
  "severity": "HIGH",
  "service": "nginx / checkout",
  "root_cause": "The ingress controller timed out waiting for the checkout upstream because all 64 worker threads were blocked reading from sockets. This could be caused by a slow downstream payment provider, network latency, or insufficient pod replicas. You may also want to inspect Envoy active connections and circuit breaker thresholds. Increasing timeouts or scaling pods should help mitigate the issue.",
  "steps": ["Check pod CPU", "Restart nginx", "Increase proxy_read_timeout"],
  "confidence": "90%"
}
\`\`\`

Let me know if you'd like me to analyze thread dumps as well!`,
  },
  'pg-pool': {
    latency_ms: 1285,
    schema_valid: false,
    schema_error: 'Missing required key "remediation_command"; invalid severity enum "P1".',
    sentence_count: 4,
    raw_output: `{
  "severity": "P1",
  "service": "PostgreSQL Database",
  "root_cause": "PgBouncer has run out of available client connections because max_client_conn is set to 100 and 84 sessions are stuck idle in transaction. As a result, SQLAlchemy's QueuePool timed out after 5 seconds when trying to record an invoice settlement. Additionally, PostgreSQL is reporting that remaining slots are reserved for superusers. Consider reviewing application transaction commit blocks and tuning pool_size.",
  "suggested_fix": "Restart the database or terminate idle connections manually in psql.",
  "confidence": 0.85
}`,
  },
  'jwt-mismatch': {
    latency_ms: 1160,
    schema_valid: true,
    schema_error: null,
    sentence_count: 4,
    raw_output: `{
  "severity": "WARNING",
  "service": "api-gateway",
  "root_cause": "Tokens are failing verification with invalid signature errors because the gateway is using an outdated JWKS cache. When the identity provider rotated keys to kid kestrel-2026-12b, the cached keyset only held kestrel-2026-11a. Because the cache TTL is 900 seconds, requests are rejected with HTTP 401 until the cache refreshes. You should flush the JWKS cache or restart the gateway pods.",
  "remediation_command": "curl https://auth.internal/.well-known/jwks.json",
  "confidence": 0.82
}`,
  },
  'oom-killed': {
    latency_ms: 1510,
    schema_valid: false,
    schema_error: 'Trailing prose after JSON object broke strict JSON.parse().',
    sentence_count: 5,
    raw_output: `{
  "severity": "CRITICAL",
  "service": "ledger-aggregator-6f7d8c9b4-v8z1k",
  "root_cause": "The Node.js container hit its 512MiB memory limit during a batch reconciliation job and was killed by the Linux kernel OOM killer with Exit Code 137. Kubernetes is now placing the pod into CrashLoopBackOff after 6 restarts. This typically happens when large datasets are loaded into memory instead of streamed. You should increase memory limits and profile heap usage.",
  "remediation_command": "kubectl get pods -n production",
  "confidence": 0.91
}
Note: Make sure to also check Node --max-old-space-size flags in your Dockerfile.`,
  },
};
