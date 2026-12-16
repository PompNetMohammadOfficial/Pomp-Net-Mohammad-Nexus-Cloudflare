import React, {useId, useState} from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  Check,
  Copy,
  Cpu,
  ExternalLink,
  Gauge,
  Github,
  Globe,
  HardDrive,
  HeartPulse,
  Power,
  Rocket,
  Send,
  Server,
  ShieldCheck,
  Terminal,
  Users,
} from 'lucide-react';
import {motion} from 'motion/react';
import type {Translations} from '../i18n/translations.ts';
import type {ActivityLogEntry, PanelSettings, SystemMetrics, VpnClient} from '../types/panel.ts';
import {formatBytes, formatUptime, getClientStatus, telegramUrl} from '../utils/format.ts';

interface OverviewTabProps {
  settings: PanelSettings;
  metrics: SystemMetrics;
  clients: VpnClient[];
  logs: ActivityLogEntry[];
  t: Translations;
  onToggleXray: () => Promise<void>;
  onNavigateTab: (
    tab: 'clients' | 'nodes' | 'tuning' | 'bot' | 'cloudflare' | 'settings' | 'readme',
  ) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  settings,
  metrics,
  clients,
  logs,
  t,
  onToggleXray,
  onNavigateTab,
}) => {
  const [togglingXray, setTogglingXray] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const [edgePingMs, setEdgePingMs] = useState<number | null>(null);
  const [pingingEdge, setPingingEdge] = useState(false);
  const svgUid = useId().replace(/:/g, '');

  const creditRemaining = Math.max(0, settings.railwayMonthlyCreditUsd - settings.railwayUsedCreditUsd);
  const creditPercent =
    settings.railwayMonthlyCreditUsd > 0
      ? Math.min(100, Math.round((settings.railwayUsedCreditUsd / settings.railwayMonthlyCreditUsd) * 100))
      : 0;

  const activeClientRatio =
    metrics.totalClients > 0 ? Math.min(100, Math.round((metrics.activeClients / metrics.totalClients) * 100)) : 0;

  const series = metrics.trafficSeries;
  const maxChartGb = Math.max(1, ...series.map((d) => d.downloadGb + d.uploadGb));

  // Build smooth SVG Bezier path for Download + Upload telemetry lines
  const chartW = 560;
  const chartH = 160;
  const padX = 24;
  const padY = 16;
  const usableW = chartW - padX * 2;
  const usableH = chartH - padY * 2;

  const points = series.map((day, idx) => {
    const x = series.length > 1 ? padX + (idx / (series.length - 1)) * usableW : chartW / 2;
    const totalGb = day.downloadGb + day.uploadGb;
    const yTotal = padY + usableH - (totalGb / maxChartGb) * usableH;
    const yUpload = padY + usableH - (day.uploadGb / maxChartGb) * usableH;
    return {x, yTotal, yUpload, day, idx};
  });

  const buildSmoothPath = (pts: Array<{x: number; y: number}>) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mx = (p0.x + p1.x) / 2;
      d += ` C ${mx} ${p0.y}, ${mx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const totalLinePath = buildSmoothPath(points.map((p) => ({x: p.x, y: p.yTotal})));
  const totalAreaPath =
    points.length > 0
      ? `${totalLinePath} L ${points[points.length - 1].x} ${chartH - padY} L ${points[0].x} ${chartH - padY} Z`
      : '';
  const uploadLinePath = buildSmoothPath(points.map((p) => ({x: p.x, y: p.yUpload})));

  const handleToggle = async () => {
    setTogglingXray(true);
    try {
      await onToggleXray();
    } finally {
      setTogglingXray(false);
    }
  };

  const handleCopyEndpoint = async () => {
    const endpoint = `https://${settings.serverHost}${settings.wsPath}`;
    try {
      await navigator.clipboard.writeText(endpoint);
      setCopiedEndpoint(true);
      setTimeout(() => setCopiedEndpoint(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleEdgePing = async () => {
    setPingingEdge(true);
    const start = performance.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      await fetch('https://speed.cloudflare.com/cdn-cgi/trace', {
        mode: 'no-cors',
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timer);
      setEdgePingMs(Math.round(performance.now() - start));
    } catch {
      setEdgePingMs(null);
    } finally {
      setPingingEdge(false);
    }
  };

  const inspectedPoint = hoveredDayIdx !== null ? points[hoveredDayIdx] : null;

  return (
    <div className="space-y-6">
      {settings.killSwitch && (
        <div className="rounded-2xl bg-red-500/15 border border-[#ff234b] px-5 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-red-100">
            <AlertTriangle className="w-4 h-4 text-[#ff234b] shrink-0" />
            <span>{t.overview.killSwitchActive}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('tuning')}
            className="px-3.5 py-1.5 rounded-xl bg-[#ff234b] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.nav.tuning}
          </button>
        </div>
      )}

      {/* Signature Focal Anchor: Edge Heartbeat Command Strip */}
      <section className="neon-panel-hero rounded-2xl overflow-hidden">
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-purple-500/15 via-[#ff234b] to-purple-500/15"
        />
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-purple-200/80">
              <HeartPulse className="w-4 h-4 text-[#ff234b] animate-heartbeat shrink-0" />
              <span className="font-semibold text-white">{settings.brandName}</span>
              <span aria-hidden="true" className="text-purple-400/50">·</span>
              <span>
                {[settings.enableVless && 'VLESS', settings.enableTrojan && 'Trojan']
                  .filter(Boolean)
                  .join(' + ')}
              </span>
              {settings.fragment.enabled && (
                <>
                  <span aria-hidden="true" className="text-purple-400/50">·</span>
                  <span>TLS Fragment</span>
                </>
              )}
              {settings.routing.warpEnabled && (
                <>
                  <span aria-hidden="true" className="text-purple-400/50">·</span>
                  <span>WARP</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white font-mono truncate" dir="ltr">
                {settings.serverHost}
              </h1>
              <button
                type="button"
                onClick={handleCopyEndpoint}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#140a28]/90 hover:bg-[#1e103b] border border-purple-500/30 text-[11px] font-mono text-purple-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                dir="ltr"
              >
                {copiedEndpoint ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-purple-400" />
                    <span>{settings.wsPath}</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-xs text-purple-300/75 max-w-2xl leading-relaxed">
              {t.teamBanner.quote}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={pingingEdge}
              onClick={handleEdgePing}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#140a28]/90 hover:bg-[#1e103b] border border-purple-500/30 text-xs font-semibold text-purple-100 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Gauge className={`w-3.5 h-3.5 text-purple-300 ${pingingEdge ? 'animate-spin' : ''}`} />
              <span>
                {pingingEdge
                  ? t.overview.pinging
                  : edgePingMs !== null
                    ? `${edgePingMs} ms`
                    : t.overview.pingEdge}
              </span>
            </button>

            <button
              type="button"
              disabled={togglingXray}
              onClick={handleToggle}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                metrics.xrayRunning
                  ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-red-500/15 border border-red-400/35 text-red-300 hover:bg-red-500/25'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              {togglingXray
                ? t.overview.updating
                : metrics.xrayRunning
                  ? t.overview.running
                  : t.overview.stopped}
            </button>

            <a
              href={`https://t.me/proxy?server=${encodeURIComponent(settings.serverHost)}&port=443&secret=ee${'0'.repeat(30)}1`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#229ed9]/15 hover:bg-[#229ed9]/30 border border-[#229ed9]/35 text-xs font-semibold text-[#54c4ff] transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="اتصال مستقیم پروکسی تلگرام"
            >
              <Send className="w-3.5 h-3.5" />
              <span>پروکسی تلگرام</span>
            </a>

            <button
              type="button"
              onClick={() => onNavigateTab('cloudflare')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-[#ff234b] hover:brightness-110 text-white text-xs font-bold shadow-[0_8px_24px_rgba(168,85,247,0.38)] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Rocket className="w-3.5 h-3.5" />
              {t.nav.cloudflare}
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-2xl p-5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-purple-200/75">
            <span>{t.overview.activeClients}</span>
            <span className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-400/25 flex items-center justify-center">
              <Users className="w-3.5 h-3.5 text-purple-300" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-white tabular-nums">{metrics.activeClients}</span>
            <span className="text-xs text-purple-300/70 tabular-nums">
              {t.overview.totalOf} {metrics.totalClients}
            </span>
          </div>
          <div className="mt-3 space-y-2">
            <div className="h-1 w-full rounded-full bg-purple-950/90 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-purple-500 to-fuchsia-400"
                style={{width: `${activeClientRatio}%`}}
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('clients')}
              className="text-xs font-medium text-purple-300 hover:text-white transition-colors cursor-pointer"
            >
              {t.overview.manageSubs}
            </button>
          </div>
        </motion.div>

        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-2xl p-5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-purple-200/75">
            <span>{t.overview.totalBandwidth}</span>
            <span className="w-7 h-7 rounded-lg bg-[#ff234b]/15 border border-[#ff234b]/30 flex items-center justify-center">
              <ArrowDownUp className="w-3.5 h-3.5 text-[#ff4769]" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-white tabular-nums" dir="ltr">
              {formatBytes(metrics.totalTrafficBytes)}
            </span>
          </div>
          <p className="mt-4 text-xs text-purple-300/70 tabular-nums">
            {t.overview.allocated}{' '}
            <span dir="ltr" className="text-purple-100/90 font-mono">
              {metrics.totalQuotaBytes > 0 ? formatBytes(metrics.totalQuotaBytes) : 'Mixed'}
            </span>
          </p>
        </motion.div>

        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-2xl p-5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-purple-200/75">
            <span>{t.overview.edgeNodes}</span>
            <span className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-400/25 flex items-center justify-center">
              <Globe className="w-3.5 h-3.5 text-purple-300" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-white tabular-nums">{metrics.enabledNodes}</span>
            <span className="text-xs text-purple-300/70">{t.overview.activeEndpoints}</span>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => onNavigateTab('nodes')}
              className="text-xs font-medium text-purple-300 hover:text-white transition-colors cursor-pointer"
            >
              {t.overview.openGenerator}
            </button>
          </div>
        </motion.div>

        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-2xl p-5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-purple-200/75">
            <span>{t.overview.quotaTracker}</span>
            <span className="w-7 h-7 rounded-lg bg-[#ff234b]/15 border border-[#ff234b]/30 flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-[#ff4769]" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2" dir="ltr">
            <span className="text-2xl font-extrabold text-white tabular-nums">
              ${creditRemaining.toFixed(2)}
            </span>
            <span className="text-xs text-purple-300/70 tabular-nums">
              / ${settings.railwayMonthlyCreditUsd.toFixed(2)}
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="h-1.5 w-full rounded-full bg-purple-950/90 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-purple-500 to-[#ff234b]"
                style={{width: `${creditPercent}%`}}
              />
            </div>
            <div className="text-[11px] text-purple-300/65 tabular-nums" dir="ltr">
              {creditPercent}% allocated
            </div>
          </div>
        </motion.div>
      </div>

      {/* Main Split: Interactive SVG Telemetry Chart + Core & Official Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 neon-panel-surface rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-bold text-white">{t.overview.trafficTitle}</h2>
              <p className="text-xs text-purple-300/70 mt-0.5">{t.overview.trafficSubtitle}</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-purple-200/85">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-purple-400" />
                {t.overview.download}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#ff234b]" />
                {t.overview.upload}
              </span>
            </div>
          </div>

          {/* Interactive Dual-Series SVG Area Telemetry Chart */}
          <div className="relative rounded-xl bg-[#070311]/75 border border-purple-500/15 p-3 sm:p-4">
            {inspectedPoint ? (
              <div className="mb-2 flex items-center justify-between text-xs font-mono tabular-nums text-purple-100" dir="ltr">
                <span className="font-semibold text-white">{inspectedPoint.day.label}</span>
                <span>
                  DL {inspectedPoint.day.downloadGb.toFixed(1)} GB · UL {inspectedPoint.day.uploadGb.toFixed(1)} GB · Total{' '}
                  {(inspectedPoint.day.downloadGb + inspectedPoint.day.uploadGb).toFixed(1)} GB
                </span>
              </div>
            ) : (
              <div className="mb-2 flex items-center justify-between text-xs font-mono tabular-nums text-purple-300/70" dir="ltr">
                <span>{metrics.telemetryAvailable ? `7D Peak: ${maxChartGb.toFixed(1)} GB` : 'تاریخچهٔ هفتگی هنوز ثبت نشده'}</span>
                <span>Hover day for breakdown</span>
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-44 overflow-visible"
              role="img"
              aria-label={t.overview.trafficTitle}
            >
              <defs>
                <linearGradient id={`area-dl-${svgUid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a855f7" stopOpacity="0.48" />
                  <stop offset="65%" stopColor="#7e22ce" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#070311" stopOpacity="0" />
                </linearGradient>
                <linearGradient id={`stroke-dl-${svgUid}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#c084fc" />
                  <stop offset="50%" stopColor="#a855f7" />
                  <stop offset="100%" stopColor="#f43f5e" />
                </linearGradient>
              </defs>

              {/* Subtle Horizontal Hairline Grid */}
              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const gy = padY + usableH * (1 - ratio);
                return (
                  <line
                    key={ratio}
                    x1={padX}
                    y1={gy}
                    x2={chartW - padX}
                    y2={gy}
                    stroke="rgba(168, 85, 247, 0.14)"
                    strokeDasharray="3 4"
                  />
                );
              })}

              {/* Area + Curves */}
              {totalAreaPath && <path d={totalAreaPath} fill={`url(#area-dl-${svgUid})`} />}
              {totalLinePath && (
                <path
                  d={totalLinePath}
                  fill="none"
                  stroke={`url(#stroke-dl-${svgUid})`}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}
              {uploadLinePath && (
                <path
                  d={uploadLinePath}
                  fill="none"
                  stroke="#ff234b"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  strokeLinecap="round"
                />
              )}

              {/* Interactive Hover Guide & Data Points */}
              {points.map((pt) => {
                const isHovered = hoveredDayIdx === pt.idx;
                return (
                  <g
                    key={pt.day.label}
                    onMouseEnter={() => setHoveredDayIdx(pt.idx)}
                    onMouseLeave={() => setHoveredDayIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - usableW / Math.max(2, points.length * 2)}
                      y={0}
                      width={usableW / Math.max(1, points.length)}
                      height={chartH}
                      fill="transparent"
                    />
                    {isHovered && (
                      <line
                        x1={pt.x}
                        y1={padY}
                        x2={pt.x}
                        y2={chartH - padY}
                        stroke="rgba(255, 35, 75, 0.45)"
                        strokeWidth="1.2"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.yTotal}
                      r={isHovered ? 5.5 : 3.5}
                      fill="#c084fc"
                      stroke="#070311"
                      strokeWidth="2"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.yUpload}
                      r={isHovered ? 4.5 : 2.8}
                      fill="#ff234b"
                      stroke="#070311"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}
            </svg>

            <div className="mt-1 grid grid-cols-7 text-center text-[11px] font-medium text-purple-300/75">
              {series.map((day, idx) => (
                <span
                  key={day.label}
                  className={hoveredDayIdx === idx ? 'text-white font-semibold' : ''}
                >
                  {day.label}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-purple-300/75">
            <span>
              {t.overview.protocolsActive}:{' '}
              {[settings.enableVless && 'VLESS', settings.enableTrojan && 'Trojan']
                .filter(Boolean)
                .join(' + ')}{' '}
              {settings.fragment.enabled ? '· Fragment ON' : ''}
            </span>
            <span className="font-mono tabular-nums" dir="ltr">
              {settings.serverHost} · {settings.wsPath}
            </span>
          </div>
        </div>

        {/* Engine & Official Links Card */}
        <div className="lg:col-span-5 neon-panel-surface rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-purple-500/20">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-400/25 flex items-center justify-center shrink-0">
                  <Server className="w-4 h-4 text-purple-300" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-white truncate">{t.overview.engineTitle}</h2>
                  <p className="text-xs text-purple-300/70 font-mono truncate" dir="ltr">
                    v{settings.xrayVersion} · {settings.wsPath}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('bot')}
                className="px-3 py-1.5 rounded-xl bg-[#160d2b] hover:bg-[#20133c] border border-purple-500/25 text-xs font-semibold text-purple-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.nav.bot}
              </button>
            </div>

            <dl className="mt-4 divide-y divide-purple-500/15 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-xs text-purple-300/75 inline-flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-[#ff234b]" />
                  {t.overview.uptime}
                </dt>
                <dd className="font-mono text-xs text-white tabular-nums" dir="ltr">
                  {metrics.uptimeSeconds === null ? '—' : formatUptime(metrics.uptimeSeconds)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-xs text-purple-300/75 inline-flex items-center gap-2">
                  <Cpu className="w-3.5 h-3.5 text-purple-400" />
                  {t.overview.cpuLoad}
                </dt>
                <dd className="font-mono text-xs text-white tabular-nums">{metrics.cpuLoadPercent === null ? '—' : `${metrics.cpuLoadPercent}%`}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-xs text-purple-300/75 inline-flex items-center gap-2">
                  <HardDrive className="w-3.5 h-3.5 text-purple-400" />
                  {t.overview.memory}
                </dt>
                <dd className="font-mono text-xs text-white tabular-nums" dir="ltr">
                  {metrics.memoryUsedMb === null || metrics.memoryTotalMb === null ? '—' : `${metrics.memoryUsedMb} MB / ${metrics.memoryTotalMb} MB`}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-xs text-purple-300/75">{t.overview.runtime}</dt>
                <dd className="font-mono text-xs text-purple-200 tabular-nums" dir="ltr">
                  {metrics.nodeVersion}
                </dd>
              </div>
            </dl>
          </div>

          <div className="pt-4 border-t border-purple-500/20 space-y-3">
            <h3 className="text-xs font-semibold text-purple-200/85">
              {t.overview.officialLinks}
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <a
                href={telegramUrl(settings.telegramChannel)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0f0720] hover:bg-[#190d32] border border-purple-500/20 text-purple-100 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 truncate" dir="ltr">
                  <Send className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  {settings.telegramChannel}
                </span>
                <ExternalLink className="w-3 h-3 text-purple-300/60 shrink-0" />
              </a>

              <a
                href={telegramUrl(settings.telegramGroup)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0f0720] hover:bg-[#190d32] border border-purple-500/20 text-purple-100 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 truncate" dir="ltr">
                  <Send className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  {settings.telegramGroup}
                </span>
                <ExternalLink className="w-3 h-3 text-purple-300/60 shrink-0" />
              </a>

              <a
                href={telegramUrl(settings.telegramSupport)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0f0720] hover:bg-[#190d32] border border-[#ff234b]/25 text-purple-100 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 truncate" dir="ltr">
                  <Send className="w-3.5 h-3.5 text-[#ff234b] shrink-0" />
                  {settings.telegramSupport}
                </span>
                <ExternalLink className="w-3 h-3 text-purple-300/60 shrink-0" />
              </a>

              <a
                href={settings.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0f0720] hover:bg-[#190d32] border border-purple-500/20 text-purple-100 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Github className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                  {t.login.github}
                </span>
                <ExternalLink className="w-3 h-3 text-purple-300/60 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Top Clients + Live Activity Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 neon-panel-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-purple-500/20 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">{t.overview.topClients}</h2>
              <p className="text-xs text-purple-300/70">{t.overview.topClientsSub}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('clients')}
              className="px-3.5 py-1.5 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/35 text-xs font-semibold text-purple-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.overview.viewAll}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-purple-500/15 text-[11px] font-semibold text-purple-300/70">
                  <th className="py-3 px-6 text-start">{t.clients.colClient}</th>
                  <th className="py-3 px-4 text-start">{t.clients.colState}</th>
                  <th className="py-3 px-4 text-end">{t.clients.colTraffic}</th>
                  <th className="py-3 px-6 text-end">{t.clients.colIps}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-500/10 text-sm">
                {clients.slice(0, 4).map((client) => {
                  const st = getClientStatus(client);
                  return (
                    <tr key={client.id} className="hover:bg-purple-500/5 transition-colors">
                      <td className="py-3 px-6">
                        <div className="font-semibold text-white">{client.name}</div>
                        <div className="text-xs font-mono text-purple-300/60" dir="ltr">
                          {client.uuid}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-medium ${
                            st.key === 'active'
                              ? 'text-emerald-400'
                              : st.key === 'disabled'
                                ? 'text-slate-400'
                                : 'text-[#ff4d6d]'
                          }`}
                        >
                          {st.key === 'active'
                            ? t.clients.activeLabel
                            : st.key === 'disabled'
                              ? t.clients.disabledLabel
                              : st.key === 'over_quota'
                                ? t.clients.overQuotaLabel
                                : t.clients.expiredLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-end font-mono text-xs text-slate-200 tabular-nums" dir="ltr">
                        {formatBytes(client.usedBytes)}
                      </td>
                      <td className="py-3 px-6 text-end font-mono text-xs text-slate-300 tabular-nums">
                        {client.maxConnections}
                      </td>
                    </tr>
                  );
                })}
                {clients.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-purple-300/60">
                      {t.overview.noClients}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Activity Log */}
        <div className="lg:col-span-5 neon-panel-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-purple-500/20 flex items-center gap-2.5">
            <Terminal className="w-4 h-4 text-[#ff234b]" />
            <div>
              <h2 className="text-base font-bold text-white">{t.overview.activityLog}</h2>
              <p className="text-xs text-purple-300/70">{t.overview.activitySub}</p>
            </div>
          </div>
          <div className="divide-y divide-purple-500/10 max-h-72 overflow-y-auto">
            {logs.slice(0, 8).map((entry) => (
              <div key={entry.id} className="px-5 py-3 flex items-start justify-between gap-3 text-xs">
                <span className="text-purple-100/90 leading-relaxed">{entry.message}</span>
                <span className="font-mono text-[11px] text-purple-300/60 shrink-0 tabular-nums" dir="ltr">
                  {new Date(entry.timestamp).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
