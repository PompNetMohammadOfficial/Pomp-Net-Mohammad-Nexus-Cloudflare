import React, {useEffect, useState} from 'react';
import {
  Check,
  Cloud,
  Code2,
  Copy,
  Gauge,
  Plus,
  Power,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {Translations} from '../i18n/translations.ts';
import type {
  NodeTag,
  NodeTransport,
  PanelSettings,
  ProxyNode,
  ProxyProtocol,
  TlsFingerprint,
} from '../types/panel.ts';
import {copyText} from '../utils/format.ts';

interface NodesTabProps {
  nodes: ProxyNode[];
  settings: PanelSettings;
  authToken: string;
  t: Translations;
  onCreateNode: (payload: Partial<ProxyNode>) => Promise<void>;
  onBulkCloudflare: (payload: {
    ips: string;
    port: number;
    prefix: string;
    protocol: ProxyProtocol;
  }) => Promise<void>;
  onToggleNode: (id: string, enabled: boolean) => Promise<void>;
  onDeleteNode: (id: string) => Promise<void>;
}

interface ScanResult {
  host: string;
  latencyMs: number | null;
}

const CLEAN_CF_CANDIDATES = [
  '104.16.132.229',
  '104.17.24.18',
  '104.18.32.47',
  '104.21.48.91',
  '172.64.155.12',
  '172.67.188.45',
  '162.159.135.42',
  '188.114.97.7',
  '141.101.90.24',
  'speed.cloudflare.com',
  'cdn.xn--b6gac.eu.org',
  'workers.cloudflare.cyou',
];

export const NodesTab: React.FC<NodesTabProps> = ({
  nodes,
  settings,
  authToken,
  t,
  onCreateNode,
  onBulkCloudflare,
  onToggleNode,
  onDeleteNode,
}) => {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [port, setPort] = useState('443');
  const [transport, setTransport] = useState<NodeTransport>('ws');
  const [fingerprint, setFingerprint] = useState<TlsFingerprint>('chrome');
  const [protocol, setProtocol] = useState<ProxyProtocol>('vless');
  const [tag, setTag] = useState<NodeTag>('Cloudflare');
  const [tls, setTls] = useState(true);
  const [creatingSingle, setCreatingSingle] = useState(false);

  const [bulkIps, setBulkIps] = useState('104.16.132.229\n104.17.24.18\n172.64.155.12');
  const [bulkPort, setBulkPort] = useState('443');
  const [bulkPrefix, setBulkPrefix] = useState('💎 Pomp Net Mohammad ⚡ CF');
  const [bulkProto, setBulkProto] = useState<ProxyProtocol>('vless');
  const [generatingBulk, setGeneratingBulk] = useState(false);

  // Clean IP latency scanner (Pomp Net Radar)
  const [scanning, setScanning] = useState(false);
  const [scanResults, setScanResults] = useState<ScanResult[]>([]);
  const [customTestHost, setCustomTestHost] = useState('');
  const [addingTopThree, setAddingTopThree] = useState(false);

  // Live Core Config
  const [xrayConfig, setXrayConfig] = useState<string>('');
  const [loadingXray, setLoadingXray] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);

  const loadXrayConfig = async () => {
    setLoadingXray(true);
    try {
      const res = await fetch('/api/xray/config', {
        credentials: 'include',
        headers: {Authorization: `Bearer ${authToken}`},
      });
      if (res.ok) {
        const data = await res.json();
        setXrayConfig(JSON.stringify(data, null, 2));
      }
    } finally {
      setLoadingXray(false);
    }
  };

  useEffect(() => {
    loadXrayConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes.length, settings.inboundPort, settings.wsPath, settings.fragment.enabled]);

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !address.trim()) return;
    setCreatingSingle(true);
    try {
      await onCreateNode({
        name: name.trim(),
        address: address.trim(),
        port: Number(port) || 443,
        transport,
        fingerprint,
        protocol,
        tag,
        tls,
        sni: settings.serverHost,
        host: settings.serverHost,
        path: settings.wsPath,
      });
      setName('');
      setAddress('');
    } finally {
      setCreatingSingle(false);
    }
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkIps.trim()) return;
    setGeneratingBulk(true);
    try {
      await onBulkCloudflare({
        ips: bulkIps,
        port: Number(bulkPort) || 443,
        prefix: bulkPrefix.trim() || '💎 Pomp Net Mohammad ⚡ CF',
        protocol: bulkProto,
      });
    } finally {
      setGeneratingBulk(false);
    }
  };

  const probeHost = async (host: string): Promise<ScanResult> => {
    const start = performance.now();
    let latencyMs: number | null = null;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2400);
      await fetch(`https://${host}/cdn-cgi/trace`, {
        mode: 'no-cors',
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timer);
      latencyMs = Math.round(performance.now() - start);
    } catch {
      latencyMs = null;
    }
    return {host, latencyMs};
  };

  const runCleanIpScan = async () => {
    setScanning(true);
    setScanResults([]);
    const list = customTestHost.trim()
      ? [customTestHost.trim(), ...CLEAN_CF_CANDIDATES.filter((h) => h !== customTestHost.trim())]
      : CLEAN_CF_CANDIDATES;
    const results: ScanResult[] = [];
    for (const host of list) {
      const res = await probeHost(host);
      results.push(res);
      setScanResults(
        [...results].sort((a, b) => (a.latencyMs ?? 99999) - (b.latencyMs ?? 99999)),
      );
    }
    setScanning(false);
  };

  const handleAddTopThree = async () => {
    const fastest = scanResults.filter((r) => r.latencyMs !== null).slice(0, 3);
    if (fastest.length === 0) return;
    setAddingTopThree(true);
    try {
      await onBulkCloudflare({
        ips: fastest.map((f) => f.host).join('\n'),
        port: 443,
        prefix: '💎 Pomp Net Mohammad ⚡ Radar',
        protocol: 'vless',
      });
    } finally {
      setAddingTopThree(false);
    }
  };

  const handleCopyConfig = async () => {
    if (!xrayConfig) return;
    const ok = await copyText(xrayConfig);
    if (ok) {
      setCopiedConfig(true);
      setTimeout(() => setCopiedConfig(false), 1600);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Clean IP Scanner */}
      <div className="neon-panel-surface rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Gauge className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold text-white">{t.nodes.scannerTitle}</h2>
              <p className="text-xs text-sky-100">{t.nodes.scannerSub}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              dir="ltr"
              value={customTestHost}
              onChange={(e) => setCustomTestHost(e.target.value)}
              placeholder="Custom IP / Host"
              className="px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-xs font-mono text-white w-44"
            />
            {scanResults.some((r) => r.latencyMs !== null) && (
              <button
                type="button"
                disabled={addingTopThree}
                onClick={handleAddTopThree}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                + Top 3 Fastest
              </button>
            )}
            <button
              type="button"
              disabled={scanning}
              onClick={runCleanIpScan}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
              {scanning ? t.nodes.scanning : t.nodes.scanBtn}
            </button>
          </div>
        </div>

        {scanResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {scanResults.map((item) => {
              const qualityPct =
                item.latencyMs === null ? 0 : Math.max(12, Math.min(100, Math.round(100 - item.latencyMs / 8)));
              return (
                <div
                  key={item.host}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#030614]/44 border border-sky-400/25 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-white truncate" dir="ltr">
                      {item.host}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          item.latencyMs === null
                            ? 'text-sky-100'
                            : item.latencyMs < 250
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {item.latencyMs !== null ? `${item.latencyMs} ms` : 'Timeout'}
                      </span>
                      <div className="h-1 flex-1 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            item.latencyMs === null
                              ? 'bg-slate-700'
                              : item.latencyMs < 250
                                ? 'bg-emerald-400'
                                : 'bg-amber-400'
                          }`}
                          style={{width: `${qualityPct}%`}}
                        />
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onCreateNode({
                        name: `💎 Pomp Net Mohammad ⚡ CF-Fast-${item.host.split('.')[0]}`,
                        address: item.host,
                        port: 443,
                        transport: 'ws',
                        fingerprint: 'chrome',
                        protocol: 'vless',
                        tag: 'Cloudflare',
                        tls: true,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500 hover:text-white text-amber-200 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + {t.nodes.addFastest}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Node Generators Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleBulkSubmit}
          className="lg:col-span-6 neon-panel-surface rounded-2xl p-4 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
            <div className="flex items-center gap-2.5">
              <Cloud className="w-5 h-5 text-sky-400" />
              <div>
                <h2 className="text-base font-bold text-white">{t.nodes.bulkTitle}</h2>
                <p className="text-xs text-sky-100">{t.nodes.bulkSub}</p>
              </div>
            </div>
            <Sparkles className="w-4 h-4 text-amber-400" />
          </div>

          <div>
            <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
              {t.nodes.ipsLabel}
            </label>
            <textarea
              rows={4}
              dir="ltr"
              value={bulkIps}
              onChange={(e) => setBulkIps(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-xs font-mono text-sky-100 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.nodes.edgePort}
              </label>
              <select
                value={bulkPort}
                onChange={(e) => setBulkPort(e.target.value)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#030614]/44 border border-white/20 text-xs font-mono text-white"
              >
                {[443, 2053, 2083, 2087, 2096, 8443, 80, 8080, 8880].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.nodes.protocol}
              </label>
              <select
                value={bulkProto}
                onChange={(e) => setBulkProto(e.target.value as ProxyProtocol)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#030614]/44 border border-white/20 text-xs font-mono text-white"
              >
                <option value="vless">VLESS</option>
                <option value="trojan">Trojan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.nodes.prefix}
              </label>
              <input
                type="text"
                dir="ltr"
                value={bulkPrefix}
                onChange={(e) => setBulkPrefix(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-white/20 text-xs text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={generatingBulk}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer"
          >
            {t.nodes.bulkBtn}
          </button>
        </form>

        {/* Single Endpoint */}
        <form
          onSubmit={handleSingleSubmit}
          className="lg:col-span-6 neon-panel-surface rounded-2xl p-4 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
            <div className="flex items-center gap-2.5">
              <Plus className="w-5 h-5 text-amber-400" />
              <div>
                <h2 className="text-base font-bold text-white">{t.nodes.singleTitle}</h2>
                <p className="text-xs text-sky-100">{t.nodes.singleSub}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.nodes.remark}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="💎 Pomp Net Mohammad ⚡ Trojan DE"
                className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.nodes.address}
              </label>
              <input
                type="text"
                required
                dir="ltr"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="speed.cloudflare.com"
                className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.nodes.port}
              </label>
              <input
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-white/20 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.nodes.protocol}
              </label>
              <select
                value={protocol}
                onChange={(e) => setProtocol(e.target.value as ProxyProtocol)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#030614]/44 border border-white/20 text-xs text-white"
              >
                <option value="vless">VLESS</option>
                <option value="trojan">Trojan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.nodes.transport}
              </label>
              <select
                value={transport}
                onChange={(e) => setTransport(e.target.value as NodeTransport)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#030614]/44 border border-white/20 text-xs text-white"
              >
                <option value="ws">WS</option>
                <option value="grpc">gRPC</option>
                <option value="xhttp">xHTTP</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.nodes.fingerprint}
              </label>
              <select
                value={fingerprint}
                onChange={(e) => setFingerprint(e.target.value as TlsFingerprint)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#030614]/44 border border-white/20 text-xs text-white"
              >
                <option value="chrome">chrome</option>
                <option value="firefox">firefox</option>
                <option value="ios">ios</option>
                <option value="safari">safari</option>
                <option value="randomized">randomized</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tls}
                  onChange={(e) => setTls(e.target.checked)}
                  className="accent-amber-500"
                />
                {t.nodes.enableTls}
              </label>
              <select
                value={tag}
                onChange={(e) => setTag(e.target.value as NodeTag)}
                className="px-2.5 py-1.5 rounded-lg bg-[#030614]/44 border border-white/20 text-xs text-amber-100"
              >
                <option value="Cloudflare">Cloudflare</option>
                <option value="Worker">Worker</option>
                <option value="Direct">Direct</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creatingSingle}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {t.nodes.addBtn}
            </button>
          </div>
        </form>
      </div>

      {/* Nodes Table */}
      <div className="neon-panel-surface rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-amber-500/20 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">{t.nodes.tableTitle}</h2>
            <p className="text-xs text-sky-100">{t.nodes.tableSub}</p>
          </div>
          <span className="text-xs font-mono text-amber-200 tabular-nums" dir="ltr">
            {nodes.filter((n) => n.enabled).length} / {nodes.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-amber-500/20 text-[11px] font-semibold text-sky-100">
                <th className="py-3 px-5 text-start">{t.nodes.remark}</th>
                <th className="py-3 px-4 text-start">{t.nodes.address}</th>
                <th className="py-3 px-4 text-start">{t.nodes.protocol}</th>
                <th className="py-3 px-4 text-start">SNI &amp; Path</th>
                <th className="py-3 px-5 text-end">{t.clients.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-500/15 text-sm">
              {nodes.map((node) => (
                <tr key={node.id} className="hover:bg-amber-500/5 transition-colors">
                  <td className="py-3 px-5">
                    <div className="font-semibold text-white">{node.name}</div>
                    <div className="text-xs text-sky-300/75">{node.tag}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-amber-100 tabular-nums" dir="ltr">
                    {node.address}:{node.port}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-300 font-mono uppercase">
                    {(node.protocol || 'vless')} · {node.transport} · {node.fingerprint}
                  </td>
                  <td className="py-3 px-4 text-xs font-mono text-sky-100" dir="ltr">
                    {node.sni} · {node.path}
                  </td>
                  <td className="py-3 px-5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleNode(node.id, !node.enabled)}
                        className={`p-2 rounded-lg transition-colors cursor-pointer ${
                          node.enabled
                            ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300'
                            : 'bg-slate-700/35 hover:bg-slate-700/60 text-slate-300'
                        }`}
                      >
                        <Power className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNode(node.id)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Core JSON Inspector */}
      <div className="neon-panel-surface rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-amber-500/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Code2 className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-base font-bold text-white">{t.nodes.xrayTitle}</h2>
              <p className="text-xs text-sky-100">{t.nodes.xraySub}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadXrayConfig}
              disabled={loadingXray}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#030614]/44 hover:bg-white/15 border border-white/25 text-xs font-medium text-amber-100 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingXray ? 'animate-spin' : ''}`} />
              {t.nodes.refresh}
            </button>
            <button
              type="button"
              onClick={handleCopyConfig}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              {copiedConfig ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedConfig ? t.nodes.copied : t.nodes.copyJson}
            </button>
          </div>
        </div>
        <pre
          dir="ltr"
          className="p-5 bg-[#030614]/44 text-xs font-mono text-sky-100/95 overflow-x-auto max-h-80 leading-relaxed"
        >
          {xrayConfig || 'Loading config...'}
        </pre>
      </div>
    </div>
  );
};
