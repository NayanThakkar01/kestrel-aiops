# Kestrel — AI-Powered Server Log & Incident Triage Engine

**Live Deployment:** [https://kestrel-aiops.vercel.app](https://kestrel-aiops.vercel.app)  
**Author:** Nayan Thakkar

Kestrel is a deterministic AIOps incident triage and root-cause analysis console designed to transform noisy production stack traces, Kubernetes container crashes, gateway timeouts, and database pool errors into strict, machine-parseable JSON diagnoses and single-command remediations.

---

## Problem Statement

During high-severity production incidents, on-call engineers paste raw stack traces into general-purpose LLMs and receive multi-paragraph explanations, markdown-fenced payloads that break automated parsers, inconsistent severity labels, and high round-trip latency. Downstream observability pipelines and incident bots require **strict schema compliance**, **sub-second/low-latency responses**, and **immediately executable CLI remediation commands**.

---

## Adaption Integration

Kestrel pairs live structured inference with custom domain specialization on Adaption:

### 1. Live Inference (`/api/triage` + `qwen3.5-397b`)
- **Serverless Proxy (`api/triage.ts`):** Uses standard Web `Request` and `Response` handlers to forward `POST` triage requests server-to-server to `https://api.prod.adaptionlabs.ai/api/v1/responses` using `model: "qwen3.5-397b"` and a `60,000ms` timeout budget.
- **Authentication:** Reads `process.env.ADAPTION_API_KEY` on the server (or an optional `x-adaption-key` header submitted from the client API configuration modal).
- **Strict 5-Key JSON Schema Validation:** Both the serverless endpoint and client parser strip any accidental markdown fences and enforce the exact 5-key contract:
  - `severity`: `"CRITICAL" | "WARNING" | "RESOLVED"`
  - `service`: Affected service, gateway, or pod identifier
  - `root_cause`: Concise 2-sentence technical explanation of the failure mechanism and trigger
  - `remediation_command`: Single-line actionable `kubectl`, `psql`, or `curl` remediation command
  - `confidence`: Normalized numeric confidence score (`0.0` – `1.0`)

### 2. AutoScientist Custom Fine-Tuning
- **Dataset ID:** `6ed63f00-c1c7-454a-9043-1a5032a0dee0`
- **Training Run ID:** `3f12b308-2dec-49e6-97a7-aae2c4b77caa`
- Domain-specialized training aligns model outputs for zero-preamble JSON formatting, consistent 2-sentence root-cause precision, and accurate infrastructure remediation commands.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│ React + TypeScript Frontend (Vite, Tailwind CSS v4, Motion)             │
│  ├── OverviewPage        Live-streaming log packet canvas & 3-step flow │
│  ├── Triage Console      45% wrapped log editor / 55% diagnosis cards   │
│  ├── Model Eval          Base LLM vs. Adaption live benchmark suite     │
│  └── ApiKeyModal         Top bar status pill -> localStorage override   │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Client Triage Service (src/services/adaptionTriage.ts)                  │
│  1. Probes GET /api/triage & dispatches POST /api/triage (60,000ms)     │
│  2. Detects HTML fallback if running in a client-only preview sandbox   │
│  3. Attempts direct fetch; falls back gracefully on browser CORS block  │
│     with "Preview Fallback (Live on Vercel)" or "Local Preview Mode"    │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Vercel Serverless Function (api/triage.ts)                              │
│  • Reads ADAPTION_API_KEY from process.env (or x-adaption-key header)   │
│  • Calls https://api.prod.adaptionlabs.ai/api/v1/responses              │
│  • Validates 5-key JSON schema & measures server round-trip latency_ms  │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Key Features

- **Animated Overview Landing View:** Live HTML5 `<canvas>` packet-stream visualization showing raw red/amber stack traces passing through the Kestrel Scanner Beam and snapping into structured emerald JSON cards, paired with a 3-step pipeline guide.
- **Zero-Horizontal-Scroll Triage Console:**
  - **Raw Log Ingestion (45%):** Wrapped monospace terminal editor (`whitespace-pre-wrap break-all`) with pixel-synchronized line numbers, 4 one-click incident presets (`HTTP 502 Gateway Timeout`, `Postgres Pool Exhausted`, `JWT Signature Mismatch`, `OOMKilled Container`), and `Cmd+Enter` / `Ctrl+Enter` execution.
  - **Structured Incident Diagnosis (55%):** Semantic severity badge (`CRITICAL` / `WARNING` / `RESOLVED`), affected service tag, confidence score, measured latency in `ms`, 2-sentence root-cause analysis, one-click copyable remediation command, and a collapsible Raw JSON Schema Inspector.
- **Model Eval & Benchmark Suite:** Side-by-side comparison matrix and live suite runner contrasting Adaption (`qwen3.5-397b`) against an unadapted Base LLM across latency, JSON schema pass rate, and conciseness.
- **Resilient Execution Modes:** Automatically indicates **Live Adaption API**, **Preview Fallback (Live on Vercel)**, or **Local Preview Mode** in the 48px utility bar alongside live session `Avg Latency` and `Schema Pass` telemetry.

---

## Local Setup

### Prerequisites
- Node.js 20+ (v22 recommended)
- npm (`.npmrc` includes `legacy-peer-deps=true` for clean installation across React 19 peer dependencies)

### Installation & Development
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (optional for Local Preview Mode):
   ```bash
   cp .env.example .env
   ```
   Set `VITE_ADAPTION_API_KEY` (for local Vite preview) or `ADAPTION_API_KEY` (for Vercel CLI / serverless execution). You can also click the status pill in the top bar at runtime to store a key in `localStorage`.
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. Verify TypeScript and production build:
   ```bash
   npm run lint
   npm run build
   ```

---

## Vercel Deployment

1. Import this repository into Vercel (framework preset: **Vite**).
2. Ensure `.npmrc` (`legacy-peer-deps=true`) is committed in the project root so Vercel installs dependencies without peer conflict errors.
3. Add the server-side secret in **Vercel Project Settings → Environment Variables**:
   - `ADAPTION_API_KEY` = your Adaption Labs Bearer API key
4. Build settings:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Deploy. Vercel automatically serves the static SPA from `dist/` and routes `/api/triage` to `api/triage.ts` server-to-server with zero browser CORS issues.
