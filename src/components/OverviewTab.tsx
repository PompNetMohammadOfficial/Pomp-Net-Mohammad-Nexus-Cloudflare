import React, {useId, useState} from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  Check,
  Copy,
  Cpu,
  Flame,
  Gauge,
  Globe,
  HardDrive,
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
import type {
  ActivityLogEntry,
  PanelSettings,
  SystemMetrics,
  VpnClient,
} from '../types/panel.ts';
import {
  formatBytes,
  formatUptime,
  getClientStatus,
} from '../utils/format.ts';

interface OverviewTabProps {
  settings: PanelSettings;
  metrics: SystemMetrics;
  clients: VpnClient[];
  logs: ActivityLogEntry[];
  t: Translations;
  onToggleXray: () => Promise<void>;
  onNavigateTab: (
    tab: 'clients' | 'nodes' | 'tuning' | 'bot' | 'cloudflare' | 'settings' | 'announcements' | 'support' | 'readme',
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
    <div className="space-y-4">
      {settings.killSwitch && (
        <div className="rounded-xl bg-red-500/20 border border-red-400/60 px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-red-100">
            <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span>{t.overview.killSwitchActive}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('tuning')}
            className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.nav.tuning}
          </button>
        </div>
      )}

      {/* Signature Focal Anchor: Compact Crystal Edge Beacon Strip */}
      <section className="neon-panel-hero rounded-xl overflow-hidden">
        <div
          aria-hidden="true"
          className="h-[1.5px] w-full bg-gradient-to-r from-sky-400/30 via-amber-400 to-sky-400/30"
        />
        <div className="p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-sky-100">
              <Flame className="w-3.5 h-3.5 text-amber-400 animate-heartbeat shrink-0" />
              <span className="font-bold text-amber-200">{settings.brandName}</span>
              <span aria-hidden="true" className="text-amber-400/60">·</span>
              <span className="text-sky-200">
                {[settings.enableVless && 'VLESS', settings.enableTrojan && 'Trojan']
                  .filter(Boolean)
                  .join(' + ')}
              </span>
              {settings.fragment.enabled && (
                <>
                  <span aria-hidden="true" className="text-amber-400/60">·</span>
                  <span className="text-amber-200">TLS Fragment</span>
                </>
              )}
              {settings.routing.warpEnabled && (
                <>
                  <span aria-hidden="true" className="text-amber-400/60">·</span>
                  <span className="text-sky-200">WARP</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xs sm:text-sm font-bold tracking-tight text-white font-mono break-all" dir="ltr">
                {settings.serverHost}
              </h1>
              <button
                type="button"
                onClick={handleCopyEndpoint}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#030614]/44 hover:bg-white/15 border border-amber-400/50 text-[10.5px] font-mono text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                dir="ltr"
              >
                {copiedEndpoint ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-300" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-amber-400" />
                    <span>{settings.wsPath}</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-[11px] text-sky-50 max-w-xl leading-relaxed">
              {t.teamBanner.quote}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={pingingEdge}
              onClick={handleEdgePing}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#030614]/45 hover:bg-white/15 border border-sky-400/55 text-[11px] font-semibold text-white transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Gauge className={`w-3 h-3 text-sky-300 ${pingingEdge ? 'animate-spin' : ''}`} />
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
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                metrics.xrayRunning
                  ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/30'
                  : 'bg-red-500/20 border border-red-400/45 text-red-200 hover:bg-red-500/30'
              }`}
            >
              <Power className="w-3 h-3" />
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
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-[11px] font-semibold text-sky-200 transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="اتصال مستقیم پروکسی تلگرام"
            >
              <Send className="w-3 h-3" />
              <span>پروکسی تلگرام</span>
            </a>

            <button
              type="button"
              onClick={() => onNavigateTab('cloudflare')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white text-[11px] font-bold shadow-[0_6px_18px_rgba(245,158,11,0.34)] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Rocket className="w-3 h-3" />
              {t.nav.cloudflare}
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column Compact KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-xl p-3.5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-[11px] text-sky-200">
            <span>{t.overview.activeClients}</span>
            <span className="w-6 h-6 rounded-md bg-sky-500/20 border border-sky-400/35 flex items-center justify-center">
              <Users className="w-3 h-3 text-sky-300" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-lg font-extrabold text-white tabular-nums">{metrics.activeClients}</span>
            <span className="text-[11px] text-sky-100 tabular-nums">
              {t.overview.totalOf} {metrics.totalClients}
            </span>
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-400"
                style={{width: `${activeClientRatio}%`}}
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('clients')}
              className="text-[11px] font-medium text-sky-300 hover:text-amber-300 transition-colors cursor-pointer"
            >
              {t.overview.manageSubs}
            </button>
          </div>
        </motion.div>

        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-xl p-3.5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-[11px] text-amber-200">
            <span>{t.overview.totalBandwidth}</span>
            <span className="w-6 h-6 rounded-md bg-amber-500/20 border border-amber-400/35 flex items-center justify-center">
              <ArrowDownUp className="w-3 h-3 text-amber-300" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-lg font-extrabold text-white tabular-nums" dir="ltr">
              {formatBytes(metrics.totalTrafficBytes)}
            </span>
          </div>
          <p className="mt-2.5 text-[11px] text-sky-100 tabular-nums">
            {t.overview.allocated}{' '}
            <span dir="ltr" className="text-amber-200 font-mono">
              {metrics.totalQuotaBytes > 0 ? formatBytes(metrics.totalQuotaBytes) : 'Mixed'}
            </span>
          </p>
        </motion.div>

        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-xl p-3.5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-[11px] text-sky-200">
            <span>{t.overview.edgeNodes}</span>
            <span className="w-6 h-6 rounded-md bg-sky-500/20 border border-sky-400/35 flex items-center justify-center">
              <Globe className="w-3 h-3 text-sky-300" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-lg font-extrabold text-white tabular-nums">{metrics.enabledNodes}</span>
            <span className="text-[11px] text-sky-100">{t.overview.activeEndpoints}</span>
          </div>
          <div className="mt-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('nodes')}
              className="text-[11px] font-medium text-sky-300 hover:text-amber-300 transition-colors cursor-pointer"
            >
              {t.overview.openGenerator}
            </button>
          </div>
        </motion.div>

        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-xl p-3.5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-[11px] text-amber-200">
            <span>{t.overview.quotaTracker}</span>
            <span className="w-6 h-6 rounded-md bg-amber-500/20 border border-amber-400/35 flex items-center justify-center">
              <ShieldCheck className="w-3 h-3 text-amber-300" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5" dir="ltr">
            <span className="text-lg font-extrabold text-white tabular-nums">
              ${creditRemaining.toFixed(2)}
            </span>
            <span className="text-[11px] text-amber-100 tabular-nums">
              / ${settings.railwayMonthlyCreditUsd.toFixed(2)}
            </span>
          </div>
          <div className="mt-2 space-y-1">
            <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-500"
                style={{width: `${creditPercent}%`}}
              />
            </div>
            <div className="text-[10px] text-sky-100 tabular-nums" dir="ltr">
              {creditPercent}% allocated
            </div>
          </div>
        </motion.div>
      </div>

      {/* Main Split: Interactive SVG Telemetry Chart + Engine & Official Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 neon-panel-surface rounded-xl p-4 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <h2 className="text-sm font-bold text-white">{t.overview.trafficTitle}</h2>
              <p className="text-[11px] text-sky-100 mt-0.5">{t.overview.trafficSubtitle}</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-sky-100">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-sky-400" />
                {t.overview.download}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-amber-500" />
                {t.overview.upload}
              </span>
            </div>
          </div>

          {/* Interactive Dual-Series SVG Area Telemetry Chart */}
          <div className="relative rounded-lg bg-[#030614]/42 border border-white/30 p-2.5 sm:p-3">
            {inspectedPoint ? (
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-mono tabular-nums text-sky-100" dir="ltr">
                <span className="font-semibold text-amber-300">{inspectedPoint.day.label}</span>
                <span>
                  DL {inspectedPoint.day.downloadGb.toFixed(1)} GB · UL {inspectedPoint.day.uploadGb.toFixed(1)} GB · Total{' '}
                  {(inspectedPoint.day.downloadGb + inspectedPoint.day.uploadGb).toFixed(1)} GB
                </span>
              </div>
            ) : (
              <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-mono tabular-nums text-sky-100" dir="ltr">
                <span>7D Peak: {maxChartGb.toFixed(1)} GB</span>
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
                  <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.46" />
                  <stop offset="65%" stopColor="#0284c7" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#040710" stopOpacity="0" />
                </linearGradient>
                <linearGradient id={`stroke-dl-${svgUid}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="55%" stopColor="#0ea5e9" />
                  <stop offset="100%" stopColor="#f59e0b" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const gy = padY + usableH * (1 - ratio);
                return (
                  <line
                    key={ratio}
                    x1={padX}
                    y1={gy}
                    x2={chartW - padX}
                    y2={gy}
                    stroke="rgba(56, 189, 248, 0.14)"
                    strokeDasharray="3 4"
                  />
                );
              })}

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
                  stroke="#f59e0b"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  strokeLinecap="round"
                />
              )}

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
                        stroke="rgba(245, 158, 11, 0.45)"
                        strokeWidth="1.2"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.yTotal}
                      r={isHovered ? 5.5 : 3.5}
                      fill="#38bdf8"
                      stroke="#040710"
                      strokeWidth="2"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.yUpload}
                      r={isHovered ? 4.5 : 2.8}
                      fill="#f59e0b"
                      stroke="#040710"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}
            </svg>

            <div className="mt-1 grid grid-cols-7 text-center text-[10px] font-medium text-sky-100">
              {series.map((day, idx) => (
                <span
                  key={day.label}
                  className={hoveredDayIdx === idx ? 'text-amber-300 font-semibold' : ''}
                >
                  {day.label}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-100">
            <span>
              {t.overview.protocolsActive}:{' '}
              {[settings.enableVless && 'VLESS', settings.enableTrojan && 'Trojan']
                .filter(Boolean)
                .join(' + ')}{' '}
              {settings.fragment.enabled ? '· Fragment ON' : ''}
            </span>
            <span className="font-mono tabular-nums text-amber-200" dir="ltr">
              {settings.serverHost} · {settings.wsPath}
            </span>
          </div>
        </div>

        {/* Engine & Quick Menu Shortcuts */}
        <div className="lg:col-span-5 neon-panel-surface rounded-xl p-4 flex flex-col justify-between gap-3.5">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/15">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-400/35 flex items-center justify-center shrink-0">
                  <Server className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-white truncate">{t.overview.engineTitle}</h2>
                  <p className="text-[10.5px] text-sky-100 font-mono truncate" dir="ltr">
                    v{settings.xrayVersion} · ProxyIP: {settings.proxyIp}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('bot')}
                className="px-2.5 py-1 rounded-lg bg-[#030614]/45 hover:bg-white/15 border border-sky-400/55 text-[11px] font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.nav.bot}
              </button>
            </div>

            <dl className="mt-2.5 divide-y divide-white/15 text-xs">
              <div className="py-1.5 flex items-center justify-between">
                <dt className="text-[11px] text-sky-100 inline-flex items-center gap-1.5">
                  <Activity className="w-3 h-3 text-amber-300" />
                  {t.overview.uptime}
                </dt>
                <dd className="font-mono text-[11px] text-white tabular-nums" dir="ltr">
                  {formatUptime(metrics.uptimeSeconds)}
                </dd>
              </div>
              <div className="py-1.5 flex items-center justify-between">
                <dt className="text-[11px] text-sky-100 inline-flex items-center gap-1.5">
                  <Cpu className="w-3 h-3 text-sky-300" />
                  {t.overview.cpuLoad}
                </dt>
                <dd className="font-mono text-[11px] text-white tabular-nums">{metrics.cpuLoadPercent}%</dd>
              </div>
              <div className="py-1.5 flex items-center justify-between">
                <dt className="text-[11px] text-sky-100 inline-flex items-center gap-1.5">
                  <HardDrive className="w-3 h-3 text-sky-300" />
                  {t.overview.memory}
                </dt>
                <dd className="font-mono text-[11px] text-white tabular-nums" dir="ltr">
                  {metrics.memoryUsedMb} MB / {metrics.memoryTotalMb} MB
                </dd>
              </div>
              <div className="py-1.5 flex items-center justify-between">
                <dt className="text-[11px] text-sky-100">{t.overview.runtime}</dt>
                <dd className="font-mono text-[11px] text-amber-200 tabular-nums" dir="ltr">
                  {metrics.nodeVersion}
                </dd>
              </div>
            </dl>
          </div>

          <div className="pt-3 border-t border-white/20 grid grid-cols-2 gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => onNavigateTab('announcements')}
              className="px-3 py-2 rounded-lg bg-[#030614]/45 hover:bg-white/15 border border-amber-400/50 text-amber-200 font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.nav.announcements}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('support')}
              className="px-3 py-2 rounded-lg bg-[#030614]/45 hover:bg-white/15 border border-sky-400/50 text-sky-100 font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.nav.support}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Split: Top Clients + Live Activity Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 neon-panel-surface rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/15 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white">{t.overview.topClients}</h2>
              <p className="text-[11px] text-sky-100">{t.overview.topClientsSub}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('clients')}
              className="px-2.5 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/45 text-[11px] font-semibold text-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.overview.viewAll}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-[10.5px] font-semibold text-amber-200">
                  <th className="py-2 px-4 text-start">{t.clients.colClient}</th>
                  <th className="py-2 px-3 text-start">{t.clients.colState}</th>
                  <th className="py-2 px-3 text-end">{t.clients.colTraffic}</th>
                  <th className="py-2 px-4 text-end">{t.clients.colIps}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-xs">
                {clients.slice(0, 4).map((client) => {
                  const st = getClientStatus(client);
                  return (
                    <tr key={client.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-2 px-4">
                        <div className="font-semibold text-white text-xs">{client.name}</div>
                        <div className="text-[10.5px] font-mono text-sky-100" dir="ltr">
                          {client.uuid}
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`text-[11px] font-semibold ${
                            st.key === 'active'
                              ? 'text-emerald-300'
                              : st.key === 'disabled'
                                ? 'text-sky-200/70'
                                : 'text-red-300'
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
                      <td className="py-2 px-3 text-end font-mono text-[11px] text-sky-100 tabular-nums" dir="ltr">
                        {formatBytes(client.usedBytes)}
                      </td>
                      <td className="py-2 px-4 text-end font-mono text-[11px] text-amber-200 tabular-nums">
                        {client.maxConnections}
                      </td>
                    </tr>
                  );
                })}
                {clients.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[11px] text-sky-100">
                      {t.overview.noClients}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Activity Log */}
        <div className="lg:col-span-5 neon-panel-surface rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/15 flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-white">{t.overview.activityLog}</h2>
              <p className="text-[11px] text-sky-100">{t.overview.activitySub}</p>
            </div>
          </div>
          <div className="divide-y divide-white/10 max-h-60 overflow-y-auto">
            {logs.slice(0, 8).map((entry) => (
              <div key={entry.id} className="px-4 py-2 flex items-start justify-between gap-2 text-[11px]">
                <span className="text-sky-100 leading-relaxed">{entry.message}</span>
                <span className="font-mono text-[10px] text-amber-100 shrink-0 tabular-nums" dir="ltr">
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
