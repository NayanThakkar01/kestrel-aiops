import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, BarChart3, CheckCircle2, Cpu, Terminal } from 'lucide-react';
import type { ApiMode } from '../types/triage';

interface OverviewPageProps {
  onLaunchConsole: () => void;
  onOpenBenchmark: () => void;
  apiMode: ApiMode;
  onOpenApiKeyModal: () => void;
}

interface LogPacket {
  id: number;
  lane: number;
  x: number;
  speed: number;
  rawText: string;
  rawSeverity: 'CRITICAL' | 'WARNING';
  jsonLine1: string;
  jsonLine2: string;
  widthRaw: number;
  widthJson: number;
  transformed: boolean;
  flashAlpha: number;
}

const PACKET_TEMPLATES: Array<{
  rawText: string;
  rawSeverity: 'CRITICAL' | 'WARNING';
  jsonLine1: string;
  jsonLine2: string;
}> = [
  {
    rawText: '[err] 502 upstream timed out (60001ms)',
    rawSeverity: 'CRITICAL',
    jsonLine1: '{"severity":"CRITICAL","svc":"checkout"}',
    jsonLine2: '"cmd":"kubectl rollout restart..."',
  },
  {
    rawText: '[fatal] pgbouncer max_client_conn=100',
    rawSeverity: 'CRITICAL',
    jsonLine1: '{"severity":"CRITICAL","svc":"pgbouncer"}',
    jsonLine2: '"cmd":"psql -c pg_terminate_backend"',
  },
  {
    rawText: '[warn] jwt invalid signature kid=12b',
    rawSeverity: 'WARNING',
    jsonLine1: '{"severity":"WARNING","svc":"auth-jwks"}',
    jsonLine2: '"cmd":"kubectl rollout restart api-gw"',
  },
  {
    rawText: '[crit] Exit Code 137 OOMKilled pid=1',
    rawSeverity: 'CRITICAL',
    jsonLine1: '{"severity":"CRITICAL","svc":"ledger-pod"}',
    jsonLine2: '"cmd":"kubectl patch deploy --limits=2Gi"',
  },
  {
    rawText: '[warn] envoy active_conns=512 saturated',
    rawSeverity: 'WARNING',
    jsonLine1: '{"severity":"WARNING","svc":"edge-envoy"}',
    jsonLine2: '"cmd":"kubectl scale deploy --replicas=8"',
  },
  {
    rawText: '[err] sqlalchemy QueuePool timeout 5.0s',
    rawSeverity: 'CRITICAL',
    jsonLine1: '{"severity":"CRITICAL","svc":"billing-db"}',
    jsonLine2: '"cmd":"SELECT pg_terminate_backend(pid)"',
  },
];

export const OverviewPage: React.FC<OverviewPageProps> = ({
  onLaunchConsole,
  onOpenBenchmark,
  apiMode,
  onOpenApiKeyModal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = container.clientWidth || 960;
    const height = 276;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      width = container.clientWidth || 960;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resizeCanvas();

    const resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
    });
    resizeObserver.observe(container);

    const laneCount = 4;
    const laneYs = [58, 114, 170, 226];

    const createPacket = (id: number, lane: number, startX: number): LogPacket => {
      const tpl = PACKET_TEMPLATES[id % PACKET_TEMPLATES.length];
      return {
        id,
        lane,
        x: startX,
        speed: 1.05 + (lane % 2) * 0.22,
        rawText: tpl.rawText,
        rawSeverity: tpl.rawSeverity,
        jsonLine1: tpl.jsonLine1,
        jsonLine2: tpl.jsonLine2,
        widthRaw: 248,
        widthJson: 266,
        transformed: startX > width * 0.5,
        flashAlpha: 0,
      };
    };

    const packets: LogPacket[] = [
      createPacket(0, 0, 24),
      createPacket(1, 1, 190),
      createPacket(2, 2, -120),
      createPacket(3, 3, 95),
      createPacket(4, 0, -290),
      createPacket(5, 2, width * 0.58),
      createPacket(1, 1, width * 0.66),
      createPacket(3, 3, width * 0.72),
    ];
    let nextPacketId = 6;
    let scanPulse = 0;
    let animFrameId = 0;

    const drawRoundedRect = (
      x: number,
      y: number,
      w: number,
      h: number,
      r: number,
    ) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    const renderFrame = (advance: boolean) => {
      ctx.save();
      ctx.scale(dpr, dpr);

      // Matte obsidian canvas background
      ctx.fillStyle = '#09090B';
      ctx.fillRect(0, 0, width, height);

      const beamX = width * 0.5;

      // Subtle vertical grid lines
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1;
      for (let gx = 48; gx < width; gx += 64) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }

      // Horizontal pipeline lanes
      for (let i = 0; i < laneCount; i++) {
        const y = laneYs[i];
        ctx.strokeStyle = '#27272A';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      if (advance) {
        scanPulse = (scanPulse + 0.035) % (Math.PI * 2);
      }

      // Central Kestrel Scanner Beam glow strip (crisp monochrome/emerald, zero purple)
      const beamGlow = ctx.createLinearGradient(beamX - 28, 0, beamX + 28, 0);
      beamGlow.addColorStop(0, 'rgba(16, 185, 129, 0)');
      beamGlow.addColorStop(0.5, 'rgba(16, 185, 129, 0.12)');
      beamGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = beamGlow;
      ctx.fillRect(beamX - 28, 0, 56, height);

      // Update & draw packets
      for (let i = 0; i < packets.length; i++) {
        const p = packets[i];
        if (advance) {
          p.x += p.speed;
          if (!p.transformed && p.x + p.widthRaw * 0.5 >= beamX) {
            p.transformed = true;
            p.flashAlpha = 1;
          }
          if (p.flashAlpha > 0) {
            p.flashAlpha = Math.max(0, p.flashAlpha - 0.045);
          }
          if (p.x > width + 40) {
            const replacement = createPacket(nextPacketId++, p.lane, -280 - (i % 3) * 70);
            packets[i] = replacement;
            continue;
          }
        }

        const y = laneYs[p.lane];

        if (!p.transformed) {
          // Raw noisy error packet (Red / Amber)
          const isCrit = p.rawSeverity === 'CRITICAL';
          const accent = isCrit ? '#EF4444' : '#F59E0B';
          const bgFill = isCrit ? 'rgba(239, 68, 68, 0.08)' : 'rgba(245, 158, 11, 0.08)';
          const borderStroke = isCrit ? 'rgba(239, 68, 68, 0.45)' : 'rgba(245, 158, 11, 0.45)';
          const cardW = Math.min(p.widthRaw, Math.max(170, width * 0.36));
          const cardH = 34;

          drawRoundedRect(p.x, y - cardH / 2, cardW, cardH, 4);
          ctx.fillStyle = '#111113';
          ctx.fill();
          ctx.fillStyle = bgFill;
          ctx.fill();
          ctx.strokeStyle = borderStroke;
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.fillStyle = accent;
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillText(isCrit ? 'ERR' : 'WRN', p.x + 10, y + 3.5);

          ctx.fillStyle = '#E4E4E7';
          ctx.font = '400 10.5px "JetBrains Mono", monospace';
          ctx.save();
          ctx.beginPath();
          ctx.rect(p.x + 38, y - cardH / 2, cardW - 46, cardH);
          ctx.clip();
          ctx.fillText(p.rawText, p.x + 38, y + 3.5);
          ctx.restore();
        } else {
          // Transformed crisp emerald JSON diagnosis card
          const cardW = Math.min(p.widthJson, Math.max(190, width * 0.38));
          const cardH = 42;

          drawRoundedRect(p.x, y - cardH / 2, cardW, cardH, 4);
          ctx.fillStyle = '#111113';
          ctx.fill();
          ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
          ctx.fill();
          ctx.strokeStyle =
            p.flashAlpha > 0.1
              ? `rgba(16, 185, 129, ${0.45 + p.flashAlpha * 0.55})`
              : 'rgba(16, 185, 129, 0.42)';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.save();
          ctx.beginPath();
          ctx.rect(p.x + 8, y - cardH / 2, cardW - 16, cardH);
          ctx.clip();

          ctx.fillStyle = '#10B981';
          ctx.font = '500 10px "JetBrains Mono", monospace';
          ctx.fillText(p.jsonLine1, p.x + 10, y - 4);

          ctx.fillStyle = '#A1A1AA';
          ctx.font = '400 10px "JetBrains Mono", monospace';
          ctx.fillText(p.jsonLine2, p.x + 10, y + 11);
          ctx.restore();
        }

        // Flash impact node on scanner beam
        if (p.flashAlpha > 0) {
          ctx.beginPath();
          ctx.arc(beamX, y, 4 + (1 - p.flashAlpha) * 10, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(16, 185, 129, ${p.flashAlpha * 0.9})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Central Kestrel Scanner Beam hairline
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(beamX, 12);
      ctx.lineTo(beamX, height - 12);
      ctx.stroke();

      // Scanning laser pulse traveling vertically along beam
      const scannerY = 24 + ((Math.sin(scanPulse) + 1) / 2) * (height - 48);
      ctx.fillStyle = '#FAFAFA';
      ctx.fillRect(beamX - 2, scannerY - 8, 4, 16);

      // Scanner Beam Header Pill (drawn crisp on canvas)
      const badgeW = 198;
      const badgeH = 22;
      drawRoundedRect(beamX - badgeW / 2, 8, badgeW, badgeH, 3);
      ctx.fillStyle = '#111113';
      ctx.fill();
      ctx.strokeStyle = '#27272A';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#FAFAFA';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('KESTREL SCANNER · qwen3.5-397b', beamX, 22.5);
      ctx.textAlign = 'left';

      ctx.restore();
    };

    if (prefersReducedMotion) {
      renderFrame(false);
    } else {
      const tick = () => {
        renderFrame(true);
        animFrameId = window.requestAnimationFrame(tick);
      };
      animFrameId = window.requestAnimationFrame(tick);
    }

    return () => {
      resizeObserver.disconnect();
      if (animFrameId) window.cancelAnimationFrame(animFrameId);
    };
  }, []);

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden bg-[#09090B]">
      <div className="max-w-[1280px] mx-auto px-6 py-8 lg:py-10 space-y-8">
        {/* Kinetic Typography & CTA Header */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-[11.5px] font-mono text-[#A1A1AA]">
              <span className="text-[#10B981]">ACTIVE PIPELINE</span>
              <span className="text-[#3F3F46]" aria-hidden="true">
                ·
              </span>
              <span>Model: qwen3.5-397b</span>
              <span className="text-[#3F3F46]" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={onOpenApiKeyModal}
                className={`underline-offset-4 hover:underline cursor-pointer ${
                  apiMode === 'live' ? 'text-[#10B981]' : 'text-[#F59E0B]'
                }`}
              >
                {apiMode === 'live'
                  ? 'Live Adaption API'
                  : apiMode === 'cors_fallback'
                    ? 'Preview Fallback (Live on Vercel)'
                    : 'Local Preview Mode'}
              </button>
            </div>
          </div>

          <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-tight text-[#FAFAFA] leading-[1.15] max-w-4xl [text-wrap:balance]">
            <span className="font-mono tracking-tight">KESTREL //</span>{' '}
            <span>Deterministic AIOps Incident Triage</span>
          </h1>

          <p className="text-[14.5px] text-[#A1A1AA] max-w-2xl leading-[1.6]">
            Convert chaotic production stack traces, Kubernetes OOM events, and gateway timeouts
            into strict 5-key JSON root-cause diagnoses and single-command remediations in
            milliseconds.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onLaunchConsole}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
            >
              <span>Launch Triage Console</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenBenchmark}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded border border-[#27272A] bg-[#111113] hover:border-[#3F3F46] text-[#FAFAFA] text-[13px] font-medium transition-colors cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-[#A1A1AA]" aria-hidden="true" />
              <span>Model Eval &amp; Benchmark</span>
            </button>
          </div>
        </motion.section>

        {/* Live-Streaming Log Packet Canvas Panel */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Live Log Packet Transformation Stream"
          className="rounded-md border border-[#27272A] bg-[#111113] overflow-hidden"
        >
          <div className="px-4 py-2.5 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono">
            <div className="flex items-center gap-4">
              <span className="text-[#EF4444]">Raw Stack Traces</span>
              <span className="text-[#52525B]" aria-hidden="true">
                →
              </span>
              <span className="text-[#FAFAFA]">Kestrel Scanner Beam</span>
              <span className="text-[#52525B]" aria-hidden="true">
                →
              </span>
              <span className="text-[#10B981]">Strict 5-Key JSON</span>
            </div>
            <span className="text-[#71717A]">100% Schema-Constrained Output</span>
          </div>

          <div ref={containerRef} className="w-full bg-[#09090B] overflow-hidden">
            <canvas
              ref={canvasRef}
              className="block w-full h-[276px]"
              aria-label="Animated pipeline showing raw error logs snapping into structured JSON diagnosis cards"
            />
          </div>
        </motion.section>

        {/* 3-Step Pipeline Guide */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          aria-label="3-Step Triage Pipeline"
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div className="p-5 rounded-md border border-[#27272A] bg-[#111113] flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
                <span>01. INGEST TELEMETRY</span>
                <Terminal className="w-3.5 h-3.5 text-[#71717A]" aria-hidden="true" />
              </div>
              <h2 className="text-[14px] font-semibold text-[#FAFAFA]">
                Paste Stack Traces or Load Presets
              </h2>
              <p className="text-[12.5px] text-[#A1A1AA] leading-[1.6]">
                Drop raw Kubernetes pod crashes, Nginx 502 timeouts, PgBouncer pool exhaustion, or
                JWT signature errors into the wrapped terminal buffer.
              </p>
            </div>
          </div>

          <div className="p-5 rounded-md border border-[#27272A] bg-[#111113] flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
                <span>02. SPECIALIST INFERENCE</span>
                <Cpu className="w-3.5 h-3.5 text-[#71717A]" aria-hidden="true" />
              </div>
              <h2 className="text-[14px] font-semibold text-[#FAFAFA]">
                Enforce Strict JSON Diagnosis
              </h2>
              <p className="text-[12.5px] text-[#A1A1AA] leading-[1.6]">
                Dispatches directly to Adaption&apos;s <code className="font-mono text-[#FAFAFA]">qwen3.5-397b</code>{' '}
                endpoint with zero conversational fluff and 5 required schema keys.
              </p>
            </div>
          </div>

          <div className="p-5 rounded-md border border-[#27272A] bg-[#111113] flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
                <span>03. REMEDIATE FASTER</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
              </div>
              <h2 className="text-[14px] font-semibold text-[#FAFAFA]">
                Verify &amp; Execute CLI Fix
              </h2>
              <p className="text-[12.5px] text-[#A1A1AA] leading-[1.6]">
                Review the 2-sentence root cause, inspect validated JSON keys, and copy the
                single-line <code className="font-mono text-[#FAFAFA]">kubectl</code> or SQL command.
              </p>
            </div>
          </div>
        </motion.section>
      </div>
    </div>
  );
};
