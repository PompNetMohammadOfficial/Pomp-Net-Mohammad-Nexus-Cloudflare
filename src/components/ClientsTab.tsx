import React, {useMemo, useState} from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Link2,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {PanelLang, Translations} from '../i18n/translations.ts';
import type {ProxyNode, ProxyProtocol, VpnClient} from '../types/panel.ts';
import {
  buildSubscriptionUrl,
  buildTrojanLink,
  buildVlessLink,
  copyText,
  formatBytes,
  getClientStatus,
  getRemainingDaysLabel,
} from '../utils/format.ts';

interface ClientsTabProps {
  clients: VpnClient[];
  nodes?: ProxyNode[];
  serverHost?: string;
  wsEarlyData?: boolean;
  t: Translations;
  lang: PanelLang;
  onCreateClient: (payload: {
    name: string;
    quotaGb: number;
    expiryDays: number | null;
    maxConnections: number;
    protocol: 'both' | ProxyProtocol;
    note: string;
  }) => Promise<void>;
  onUpdateClient: (
    id: string,
    payload: {
      name?: string;
      uuid?: string;
      enabled?: boolean;
      quotaGb?: number;
      extendDays?: number;
      maxConnections?: number;
      protocol?: 'both' | ProxyProtocol;
      note?: string;
      resetTraffic?: boolean;
      regenerateToken?: boolean;
      regenerateUuid?: boolean;
    },
  ) => Promise<void>;
  onDeleteClient: (id: string) => Promise<void>;
  onOpenQr: (client: VpnClient) => void;
}

export const ClientsTab: React.FC<ClientsTabProps> = ({
  clients,
  nodes = [],
  serverHost = '',
  wsEarlyData = true,
  t,
  lang,
  onCreateClient,
  onUpdateClient,
  onDeleteClient,
  onOpenQr,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingClient, setEditingClient] = useState<VpnClient | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedFmtKey, setCopiedFmtKey] = useState<string | null>(null);
  const [expandedExportId, setExpandedExportId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newQuotaGb, setNewQuotaGb] = useState('100');
  const [newUnlimitedQuota, setNewUnlimitedQuota] = useState(false);
  const [newExpiryDays, setNewExpiryDays] = useState('30');
  const [newNeverExpire, setNewNeverExpire] = useState(false);
  const [newMaxIps, setNewMaxIps] = useState('2');
  const [newProtocol, setNewProtocol] = useState<'both' | ProxyProtocol>('both');
  const [newNote, setNewNote] = useState('');
  const [savingNew, setSavingNew] = useState(false);

  const [editName, setEditName] = useState('');
  const [editUuid, setEditUuid] = useState('');
  const [editQuotaGb, setEditQuotaGb] = useState('50');
  const [editExtendDays, setEditExtendDays] = useState('0');
  const [editMaxIps, setEditMaxIps] = useState('2');
  const [editProtocol, setEditProtocol] = useState<'both' | ProxyProtocol>('both');
  const [editNote, setEditNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      const st = getClientStatus(c);
      if (filter === 'active' && st.key !== 'active') return false;
      if (filter === 'inactive' && st.key === 'active') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.uuid.toLowerCase().includes(q) ||
        c.note.toLowerCase().includes(q)
      );
    });
  }, [clients, filter, search]);

  const handleCopySub = async (client: VpnClient) => {
    const ok = await copyText(buildSubscriptionUrl(client.subToken));
    if (ok) {
      setCopiedId(client.id);
      setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSavingNew(true);
    try {
      await onCreateClient({
        name: newName.trim(),
        quotaGb: newUnlimitedQuota ? 0 : Math.max(1, Number(newQuotaGb) || 50),
        expiryDays: newNeverExpire ? null : Math.max(1, Number(newExpiryDays) || 30),
        maxConnections: Math.max(1, Number(newMaxIps) || 2),
        protocol: newProtocol,
        note: newNote.trim(),
      });
      setNewName('');
      setNewNote('');
      setShowAddModal(false);
    } finally {
      setSavingNew(false);
    }
  };

  const openEdit = (client: VpnClient) => {
    setEditingClient(client);
    setEditName(client.name);
    setEditUuid(client.uuid);
    setEditQuotaGb(client.quotaBytes > 0 ? String(Math.round(client.quotaBytes / 1024 ** 3)) : '0');
    setEditExtendDays('0');
    setEditMaxIps(String(client.maxConnections));
    setEditProtocol(client.protocol || 'both');
    setEditNote(client.note);
  };

  const handleCopyFormat = async (key: string, value: string) => {
    const ok = await copyText(value);
    if (ok) {
      setCopiedFmtKey(key);
      setTimeout(() => setCopiedFmtKey(null), 1600);
    }
  };

  const fallbackNode: ProxyNode = useMemo(() => {
    const enabled = nodes.find((n) => n.enabled);
    if (enabled) return enabled;
    const h = serverHost || (typeof window !== 'undefined' ? window.location.hostname : 'edge.workers.dev');
    return {
      id: 'fallback',
      name: 'Pomp Net Edge',
      address: '104.16.132.229',
      port: 443,
      tls: true,
      sni: h,
      host: h,
      path: '/pompnet-ws',
      transport: 'ws',
      fingerprint: 'chrome',
      alpn: 'h2,http/1.1',
      enabled: true,
      tag: 'Cloudflare',
      protocol: 'vless',
    };
  }, [nodes, serverHost]);

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    setSavingEdit(true);
    try {
      const extend = Number(editExtendDays) || 0;
      const trimmedUuid = editUuid.trim().toLowerCase();
      await onUpdateClient(editingClient.id, {
        name: editName.trim() || editingClient.name,
        uuid:
          trimmedUuid && trimmedUuid !== editingClient.uuid.toLowerCase()
            ? trimmedUuid
            : undefined,
        quotaGb: Math.max(0, Number(editQuotaGb) || 0),
        extendDays: extend > 0 ? extend : undefined,
        maxConnections: Math.max(1, Number(editMaxIps) || 2),
        protocol: editProtocol,
        note: editNote.trim(),
      });
      setEditingClient(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const runRowAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.clients.searchPlaceholder}
              className="w-full pl-8.5 pr-3 py-1.5 rounded-lg bg-[#030614]/44 border border-white/25 text-xs text-sky-50 placeholder:text-sky-200/65 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#030614]/44 border border-white/20">
            {[
              {key: 'all' as const, label: t.clients.all},
              {key: 'active' as const, label: t.clients.active},
              {key: 'inactive' as const, label: t.clients.inactive},
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.key
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm'
                    : 'text-sky-100 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-[11.5px] font-semibold shadow-[0_6px_18px_rgba(245,158,11,0.34)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {t.clients.addClient}
        </button>
      </div>

      {/* Clients Table */}
      <div className="neon-panel-surface rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-white/15 text-[10.5px] font-semibold text-amber-200">
                <th className="py-2.5 px-4 text-start">{t.clients.colClient}</th>
                <th className="py-2.5 px-3 text-start">{t.clients.colState}</th>
                <th className="py-2.5 px-3 text-start">{t.clients.colTraffic}</th>
                <th className="py-2.5 px-3 text-start">{t.clients.colExpiry}</th>
                <th className="py-2.5 px-3 text-end">{t.clients.colIps}</th>
                <th className="py-2.5 px-4 text-end">{t.clients.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-xs">
              {filteredClients.map((client) => {
                const status = getClientStatus(client);
                const pct =
                  client.quotaBytes > 0
                    ? Math.min(100, Math.round((client.usedBytes / client.quotaBytes) * 100))
                    : 0;
                const isBusy = busyId === client.id;
                const protoLabel = (client.protocol || 'both').toUpperCase();

                const isExpanded = expandedExportId === client.id;
                const subUrl = buildSubscriptionUrl(client.subToken);
                const hostName = serverHost || (typeof window !== 'undefined' ? window.location.hostname : 'edge.workers.dev');
                const vlessNode = nodes.find((n) => n.enabled && (n.protocol || 'vless') === 'vless') || fallbackNode;
                const trojanNode = nodes.find((n) => n.enabled && n.protocol === 'trojan') || fallbackNode;

                return (
                  <React.Fragment key={client.id}>
                    <tr className="hover:bg-white/5 transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-white text-xs">{client.name}</span>
                          <span className="text-[10px] font-mono text-amber-300">
                            · {protoLabel}
                          </span>
                        </div>
                        <div className="text-[10.5px] font-mono text-sky-100 mt-0.5" dir="ltr">
                          {client.uuid}
                        </div>
                        {client.note && (
                          <div className="text-[10.5px] text-sky-100/75 mt-0.5">{client.note}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`text-[11px] font-semibold ${
                            status.key === 'active'
                              ? 'text-emerald-300'
                              : status.key === 'disabled'
                                ? 'text-sky-200/70'
                                : 'text-red-300'
                          }`}
                        >
                          {status.key === 'active'
                            ? t.clients.activeLabel
                            : status.key === 'disabled'
                              ? t.clients.disabledLabel
                              : status.key === 'over_quota'
                                ? t.clients.overQuotaLabel
                                : t.clients.expiredLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 min-w-[140px]">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1" dir="ltr">
                          <span className="text-white">{formatBytes(client.usedBytes)}</span>
                          <span className="text-sky-100">
                            {client.quotaBytes > 0 ? formatBytes(client.quotaBytes) : t.clients.unlimited}
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 90 ? 'bg-red-500' : 'bg-gradient-to-r from-sky-400 to-amber-500'
                            }`}
                            style={{width: client.quotaBytes > 0 ? `${pct}%` : '18%'}}
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] font-mono text-sky-100 tabular-nums">
                        {getRemainingDaysLabel(client.expiresAt, lang)}
                      </td>
                      <td className="py-2.5 px-3 text-end font-mono text-[11px] text-amber-200 tabular-nums">
                        {client.maxConnections}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setExpandedExportId(isExpanded ? null : client.id)}
                            title={lang === 'fa' ? 'فرمت‌های اشتراک و کانفیگ' : 'Formats & Configs'}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                              isExpanded
                                ? 'bg-sky-500 text-white'
                                : 'bg-sky-500/20 hover:bg-sky-500/35 text-sky-200'
                            }`}
                          >
                            <Link2 className="w-3 h-3" />
                            <span>{lang === 'fa' ? 'لینک‌ها' : 'Links'}</span>
                            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenQr(client)}
                            title="QR & Subscription"
                            className="p-1.5 rounded-md bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 transition-colors cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopySub(client)}
                            title="Copy Universal Sub URL"
                            className="p-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 transition-colors cursor-pointer"
                          >
                            {copiedId === client.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-300" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runRowAction(client.id, () =>
                                onUpdateClient(client.id, {enabled: !client.enabled}),
                              )
                            }
                            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                              client.enabled
                                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300'
                                : 'bg-white/10 hover:bg-white/20 text-sky-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runRowAction(client.id, () =>
                                onUpdateClient(client.id, {resetTraffic: true}),
                              )
                            }
                            className="p-1.5 rounded-md bg-[#030614]/44 hover:bg-white/15 border border-white/20 text-sky-200 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(client)}
                            className="p-1.5 rounded-md bg-[#030614]/44 hover:bg-white/15 border border-white/20 text-sky-200 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            title={lang === 'fa' ? 'تغییر آیدی (UUID + لینک اشتراک ضد بلاک)' : 'Anti-Block: Rotate UUID & Sub'}
                            onClick={() =>
                              runRowAction(client.id, () =>
                                onUpdateClient(client.id, {regenerateUuid: true, regenerateToken: true}),
                              )
                            }
                            className="p-1.5 rounded-md bg-violet-500/20 hover:bg-violet-500/35 border border-violet-400/40 text-violet-200 transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runRowAction(client.id, () => onDeleteClient(client.id))
                            }
                            className="p-1.5 rounded-md bg-red-500/15 hover:bg-red-500/30 text-red-200 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-[#030614]/65">
                        <td colSpan={6} className="px-4 py-3 border-t border-white/10">
                          <div className="flex flex-wrap items-center gap-2">
                            {[
                              {id: 'sub', label: 'Universal Sub', val: subUrl},
                              {id: 'v2rayng', label: 'v2rayNG (Base64)', val: `${subUrl}?format=v2rayng`},
                              {id: 'clash', label: 'Clash Meta YAML', val: `${subUrl}?format=clash`},
                              {id: 'singbox', label: 'Sing-box JSON', val: `${subUrl}?format=singbox`},
                              {id: 'xray', label: 'Xray Core JSON', val: `${subUrl}?format=xray`},
                              ...(client.protocol !== 'trojan'
                                ? [{id: 'vless', label: 'VLESS URI', val: buildVlessLink(client, vlessNode, hostName, wsEarlyData)}]
                                : []),
                              ...(client.protocol !== 'vless'
                                ? [{id: 'trojan', label: 'Trojan URI', val: buildTrojanLink(client, trojanNode, hostName, wsEarlyData)}]
                                : []),
                            ].map((item) => {
                              const key = `${client.id}:${item.id}`;
                              const done = copiedFmtKey === key;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleCopyFormat(key, item.val)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#030614]/75 hover:bg-sky-500/25 border border-white/25 text-[11px] font-mono text-sky-100 transition-colors cursor-pointer"
                                >
                                  {done ? (
                                    <Check className="w-3 h-3 text-emerald-300" />
                                  ) : (
                                    <Copy className="w-3 h-3 text-amber-300" />
                                  )}
                                  <span>{done ? (lang === 'fa' ? 'کپی شد!' : 'Copied!') : item.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {filteredClients.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center">
                    <p className="text-xs text-sky-100 font-medium">{t.clients.noMatch}</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Client Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-lg neon-panel-surface neon-panel-glow rounded-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-amber-500/20">
              <h3 className="text-base font-bold text-white">{t.clients.createTitle}</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-sky-100 hover:text-white hover:bg-amber-500/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                    {t.clients.remark}
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="🔥 PompNet-VIP"
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                    {t.clients.protocol}
                  </label>
                  <select
                    value={newProtocol}
                    onChange={(e) => setNewProtocol(e.target.value as 'both' | ProxyProtocol)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white"
                  >
                    <option value="both">VLESS + Trojan</option>
                    <option value="vless">VLESS Only</option>
                    <option value="trojan">Trojan Only</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-amber-100/85">
                      {t.clients.quotaGb}
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newUnlimitedQuota}
                        onChange={(e) => setNewUnlimitedQuota(e.target.checked)}
                        className="accent-amber-500"
                      />
                      {t.clients.unlimited}
                    </label>
                  </div>
                  <input
                    type="number"
                    min={1}
                    disabled={newUnlimitedQuota}
                    value={newQuotaGb}
                    onChange={(e) => setNewQuotaGb(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white font-mono disabled:opacity-45"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-amber-100/85">
                      {t.clients.durationDays}
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newNeverExpire}
                        onChange={(e) => setNewNeverExpire(e.target.checked)}
                        className="accent-amber-500"
                      />
                      {t.clients.never}
                    </label>
                  </div>
                  <input
                    type="number"
                    min={1}
                    disabled={newNeverExpire}
                    value={newExpiryDays}
                    onChange={(e) => setNewExpiryDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white font-mono disabled:opacity-45"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                    {t.clients.maxIps}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={newMaxIps}
                    onChange={(e) => setNewMaxIps(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                    {t.clients.note}
                  </label>
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white"
                  />
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-amber-500/20 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl bg-[#030614]/44 hover:bg-white/15 border border-white/25 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {t.clients.cancel}
              </button>
              <button
                type="submit"
                disabled={savingNew}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
              >
                {t.clients.createBtn}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Client Modal */}
      {editingClient && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-lg neon-panel-surface neon-panel-glow rounded-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-amber-500/20">
              <h3 className="text-base font-bold text-white">
                {t.clients.editTitle} · {editingClient.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="p-1.5 rounded-lg text-sky-100 hover:text-white hover:bg-amber-500/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                    {t.clients.remark}
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                    {t.clients.protocol}
                  </label>
                  <select
                    value={editProtocol}
                    onChange={(e) => setEditProtocol(e.target.value as 'both' | ProxyProtocol)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white"
                  >
                    <option value="both">VLESS + Trojan</option>
                    <option value="vless">VLESS Only</option>
                    <option value="trojan">Trojan Only</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                    {t.clients.quotaGb}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editQuotaGb}
                    onChange={(e) => setEditQuotaGb(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                    +{t.clients.durationDays}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editExtendDays}
                    onChange={(e) => setEditExtendDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                    {t.clients.maxIps}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={editMaxIps}
                    onChange={(e) => setEditMaxIps(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-amber-100/85">
                    {lang === 'fa' ? 'آیدی کاربر (UUID)' : 'Client UUID'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditUuid(crypto.randomUUID())}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 hover:text-sky-200 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    {lang === 'fa' ? 'تولید UUID جدید' : 'Generate UUID'}
                  </button>
                </div>
                <input
                  type="text"
                  dir="ltr"
                  value={editUuid}
                  onChange={(e) => setEditUuid(e.target.value)}
                  pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
                  className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-xs font-mono text-sky-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                  {t.clients.note}
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-white/20 text-sm text-white"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateClient(editingClient.id, {regenerateUuid: true, regenerateToken: true});
                    setEditingClient(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {lang === 'fa' ? 'ضد بلاک: تغییر فوری UUID + لینک اشتراک' : 'Anti-Block: Rotate UUID & Sub Link'}
                </button>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-amber-500/20 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="px-4 py-2 rounded-xl bg-[#030614]/44 hover:bg-white/15 border border-white/25 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {t.clients.cancel}
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
              >
                {t.clients.saveBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
