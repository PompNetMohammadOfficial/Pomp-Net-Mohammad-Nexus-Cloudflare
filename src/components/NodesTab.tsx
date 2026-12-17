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
  const [bulkPrefix, setBulkPrefix] = useState('💠 POMP NET MOHAMMAD');
  const [bulkProto, setBulkProto] = useState<ProxyProtocol>('vless');
  const [generatingBulk, setGeneratingBulk] = useState(false);

  // Clean IP latency scanner (Pomp Net Radar)
  const [scanning, setScanning] = useState(false);
  const [scanResults, setScanResults] = useState<ScanResult[]>([]);
  const [customTestHost, setCustomTestHost] = useState('');

  const [pgNodesData, setPgNodesData] = useState<unknown>(null);
  const [pgInboundsData, setPgInboundsData] = useState<unknown>(null);
  const [pgGroupsData, setPgGroupsData] = useState<unknown>(null);
  const [pgLiveLoading, setPgLiveLoading] = useState(false);
  const [pgLiveError, setPgLiveError] = useState('');
  const loadPasarGuardTopology = async () => {
    setPgLiveLoading(true);
    setPgLiveError('');
    try {
      const headers = {Authorization: `Bearer ${authToken}`};
      const [nodesResponse, inboundsResponse, groupsResponse] = await Promise.all([
        fetch('/api/integration/pasarguard/nodes', {headers, cache: 'no-store'}),
        fetch('/api/integration/pasarguard/inbounds', {headers, cache: 'no-store'}),
        fetch('/api/integration/pasarguard/groups', {headers, cache: 'no-store'}),
      ]);
      const [nodesPayload, inboundsPayload, groupsPayload] = await Promise.all([
        nodesResponse.json().catch(() => ({})) as Promise<{data?: unknown; reason?: string; error?: string}>,
        inboundsResponse.json().catch(() => ({})) as Promise<{data?: unknown; reason?: string; error?: string}>,
        groupsResponse.json().catch(() => ({})) as Promise<{data?: unknown; reason?: string; error?: string}>,
      ]);
      if (!nodesResponse.ok || !inboundsResponse.ok || !groupsResponse.ok) {
        const failed = !nodesResponse.ok ? nodesResponse : !inboundsResponse.ok ? inboundsResponse : groupsResponse;
        throw new Error(nodesPayload.reason || nodesPayload.error || inboundsPayload.reason || inboundsPayload.error || groupsPayload.reason || groupsPayload.error || `HTTP ${failed.status}`);
      }
      setPgNodesData(nodesPayload.data ?? null);
      setPgInboundsData(inboundsPayload.data ?? null);
      setPgGroupsData(groupsPayload.data ?? null);
    } catch (error) {
      setPgLiveError(error instanceof Error ? error.message : 'دریافت اطلاعات واقعی PasarGuard ناموفق بود.');
    } finally {
      setPgLiveLoading(false);
    }
  };

  useEffect(() => {
    if (authToken) void loadPasarGuardTopology();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken]);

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
        prefix: bulkPrefix.trim() || '💠 POMP NET MOHAMMAD',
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

  return (
    <div className="space-y-6">
      <section className="neon-panel-surface rounded-2xl border border-emerald-400/20 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">نودها و Inboundهای واقعی PasarGuard</h2>
            <p className="mt-1 text-xs text-slate-300/70">اطلاعات زیر مستقیماً از API سرور خوانده می‌شود؛ این بخش فقط مشاهده و بررسی است و هنوز عملیات ویرایش/حذف نود یا Inbound در رابط کاربری فعال نیست.</p>
          </div>
          <button type="button" onClick={() => void loadPasarGuardTopology()} disabled={pgLiveLoading} className="rounded-xl bg-emerald-600/80 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{pgLiveLoading ? 'در حال دریافت…' : 'تازه‌سازی اطلاعات زنده'}</button>
        </div>
        {pgLiveError && <p role="alert" className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-3 text-xs text-amber-200">دریافت ناموفق: {pgLiveError}</p>}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-white/10 bg-black/20 p-3">
            <h3 className="mb-2 text-xs font-semibold text-emerald-200">پاسخ واقعی API نودها</h3>
            <pre dir="ltr" className="max-h-72 overflow-auto whitespace-pre-wrap break-all text-[10px] leading-5 text-slate-200">{pgNodesData === null ? 'هنوز داده‌ای دریافت نشده است.' : JSON.stringify(pgNodesData, null, 2)}</pre>
          </div>
          <div className="min-w-0 rounded-xl border border-white/10 bg-black/20 p-3">
            <h3 className="mb-2 text-xs font-semibold text-emerald-200">پاسخ واقعی API Inboundها</h3>
            <pre dir="ltr" className="max-h-72 overflow-auto whitespace-pre-wrap break-all text-[10px] leading-5 text-slate-200">{pgInboundsData === null ? 'هنوز داده‌ای دریافت نشده است.' : JSON.stringify(pgInboundsData, null, 2)}</pre>
          </div>
          <div className="min-w-0 rounded-xl border border-white/10 bg-black/20 p-3 lg:col-span-2">
            <h3 className="mb-2 text-xs font-semibold text-emerald-200">پاسخ واقعی API گروه‌ها</h3>
            <pre dir="ltr" className="max-h-72 overflow-auto whitespace-pre-wrap break-all text-[10px] leading-5 text-slate-200">{pgGroupsData === null ? 'هنوز داده‌ای دریافت نشده است.' : JSON.stringify(pgGroupsData, null, 2)}</pre>
          </div>
        </div>
      </section>
    </div>
  );
};
