import React, {useState} from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  Cpu,
  ExternalLink,
  Github,
  Globe,
  HardDrive,
  HeartPulse,
  Power,
  Send,
  Server,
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
  onNavigateTab: (tab: 'clients' | 'nodes' | 'tuning' | 'cloudflare' | 'settings' | 'readme') => void;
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

  const creditRemaining = Math.max(0, settings.railwayMonthlyCreditUsd - settings.railwayUsedCreditUsd);
  const creditPercent =
    settings.railwayMonthlyCreditUsd > 0
      ? Math.min(100, Math.round((settings.railwayUsedCreditUsd / settings.railwayMonthlyCreditUsd) * 100))
      : 0;

  const maxChartGb = Math.max(1, ...metrics.trafficSeries.map((d) => d.downloadGb + d.uploadGb));

  const handleToggle = async () => {
    setTogglingXray(true);
    try {
      await onToggleXray();
    } finally {
      setTogglingXray(false);
    }
  };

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
            className="px-3 py-1.5 rounded-lg bg-[#ff234b] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {t.nav.tuning}
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-2xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-purple-200/70">
            <span>{t.overview.activeClients}</span>
            <Users className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white tabular-nums">{metrics.activeClients}</span>
            <span className="text-xs text-purple-300/70 tabular-nums">
              {t.overview.totalOf} {metrics.totalClients}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('clients')}
            className="mt-3 text-xs font-medium text-purple-300 hover:text-white transition-colors"
          >
            {t.overview.manageSubs}
          </button>
        </motion.div>

        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-2xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-purple-200/70">
            <span>{t.overview.totalBandwidth}</span>
            <ArrowDownUp className="w-4 h-4 text-[#ff234b]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white tabular-nums" dir="ltr">
              {formatBytes(metrics.totalTrafficBytes)}
            </span>
          </div>
          <p className="mt-3 text-xs text-purple-300/70 tabular-nums">
            {t.overview.allocated}{' '}
            <span dir="ltr">
              {metrics.totalQuotaBytes > 0 ? formatBytes(metrics.totalQuotaBytes) : 'Mixed'}
            </span>
          </p>
        </motion.div>

        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-2xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-purple-200/70">
            <span>{t.overview.edgeNodes}</span>
            <Globe className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white tabular-nums">{metrics.enabledNodes}</span>
            <span className="text-xs text-purple-300/70">{t.overview.activeEndpoints}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('nodes')}
            className="mt-3 text-xs font-medium text-purple-300 hover:text-white transition-colors"
          >
            {t.overview.openGenerator}
          </button>
        </motion.div>

        <motion.div
          whileHover={{y: -2}}
          transition={{duration: 0.16}}
          className="neon-panel-surface rounded-2xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-purple-200/70">
            <span>{t.overview.quotaTracker}</span>
            <HeartPulse className="w-4 h-4 text-[#ff234b] animate-heartbeat" />
          </div>
          <div className="mt-3 flex items-baseline gap-2" dir="ltr">
            <span className="text-2xl font-bold text-white tabular-nums">
              ${creditRemaining.toFixed(2)}
            </span>
            <span className="text-xs text-purple-300/70 tabular-nums">
              / ${settings.railwayMonthlyCreditUsd.toFixed(2)}
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-purple-950 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-500 to-[#ff234b]"
              style={{width: `${creditPercent}%`}}
            />
          </div>
        </motion.div>
      </div>

      {/* Main Split: Traffic Graph + Core & Community Links */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 neon-panel-surface rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-bold text-white">{t.overview.trafficTitle}</h2>
              <p className="text-xs text-purple-300/70 mt-0.5">{t.overview.trafficSubtitle}</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-purple-200/80">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-purple-500" />
                {t.overview.download}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#ff234b]" />
                {t.overview.upload}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-52 pt-4 border-b border-purple-500/15 pb-3">
            {metrics.trafficSeries.map((day, idx) => {
              const dlHeight = Math.max(8, Math.round((day.downloadGb / maxChartGb) * 100));
              const ulHeight = Math.max(4, Math.round((day.uploadGb / maxChartGb) * 100));
              return (
                <div key={day.label} className="flex flex-col items-center gap-2 h-full justify-end group">
                  <div className="text-[11px] font-mono tabular-nums text-purple-300/80 group-hover:text-white transition-colors">
                    {(day.downloadGb + day.uploadGb).toFixed(1)}G
                  </div>
                  <motion.div
                    initial={{scaleY: 0.3, opacity: 0.4}}
                    animate={{scaleY: 1, opacity: 1}}
                    transition={{duration: 0.25, delay: idx * 0.03}}
                    style={{transformOrigin: 'bottom'}}
                    className="w-full max-w-[36px] flex flex-col justify-end gap-0.5 h-36"
                  >
                    <div
                      className="w-full rounded-t-md bg-[#ff234b]/85 transition-all"
                      style={{height: `${ulHeight}%`}}
                    />
                    <div
                      className="w-full rounded-b-md bg-gradient-to-t from-purple-700 to-purple-400 transition-all"
                      style={{height: `${dlHeight}%`}}
                    />
                  </motion.div>
                  <span className="text-xs text-purple-300/75 font-medium">{day.label}</span>
                </div>
              );
            })}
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

        {/* Engine & Community Card */}
        <div className="lg:col-span-5 neon-panel-surface rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-purple-500/20">
              <div className="flex items-center gap-2.5">
                <Server className="w-5 h-5 text-purple-400" />
                <div>
                  <h2 className="text-base font-bold text-white">{t.overview.engineTitle}</h2>
                  <p className="text-xs text-purple-300/70 font-mono" dir="ltr">
                    v{settings.xrayVersion} · {settings.wsPath}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={togglingXray}
                onClick={handleToggle}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
            </div>

            <dl className="mt-4 divide-y divide-purple-500/15 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-xs text-purple-300/75 inline-flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-[#ff234b]" />
                  {t.overview.uptime}
                </dt>
                <dd className="font-mono text-xs text-white tabular-nums" dir="ltr">
                  {formatUptime(metrics.uptimeSeconds)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-xs text-purple-300/75 inline-flex items-center gap-2">
                  <Cpu className="w-3.5 h-3.5 text-purple-400" />
                  {t.overview.cpuLoad}
                </dt>
                <dd className="font-mono text-xs text-white tabular-nums">{metrics.cpuLoadPercent}%</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-xs text-purple-300/75 inline-flex items-center gap-2">
                  <HardDrive className="w-3.5 h-3.5 text-purple-400" />
                  {t.overview.memory}
                </dt>
                <dd className="font-mono text-xs text-white tabular-nums" dir="ltr">
                  {metrics.memoryUsedMb} MB / {metrics.memoryTotalMb} MB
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
            <button
              type="button"
              onClick={() => onNavigateTab('cloudflare')}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-purple-600/80 via-fuchsia-600/75 to-[#ff234b]/80 hover:brightness-110 text-white text-xs font-bold shadow-[0_6px_22px_rgba(147,51,234,0.3)] transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {t.cloudflare.liveTitle}
            </button>
            <h3 className="text-xs font-semibold text-purple-200/85">
              {t.overview.officialLinks}
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <a
                href={telegramUrl(settings.telegramChannel)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#160d29] hover:bg-[#1f1338] border border-purple-500/20 text-purple-100 transition-colors"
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
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#160d29] hover:bg-[#1f1338] border border-purple-500/20 text-purple-100 transition-colors"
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
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#160d29] hover:bg-[#1f1338] border border-[#ff234b]/25 text-purple-100 transition-colors"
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
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#160d29] hover:bg-[#1f1338] border border-purple-500/20 text-purple-100 transition-colors"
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
              className="px-3.5 py-1.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/35 text-xs font-semibold text-purple-100 transition-colors whitespace-nowrap shrink-0"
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
