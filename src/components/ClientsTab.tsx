import React, {useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Edit3,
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
import type {ProxyProtocol, VpnClient} from '../types/panel.ts';
import {
  buildSubscriptionUrl,
  copyText,
  formatBytes,
  getClientStatus,
  getRemainingDaysLabel,
} from '../utils/format.ts';

interface ClientsTabProps {
  clients: VpnClient[];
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
      enabled?: boolean;
      quotaGb?: number;
      extendDays?: number;
      maxConnections?: number;
      protocol?: 'both' | ProxyProtocol;
      note?: string;
      resetTraffic?: boolean;
      regenerateToken?: boolean;
    },
  ) => Promise<void>;
  onDeleteClient: (id: string) => Promise<void>;
  onOpenQr: (client: VpnClient) => void;
}

export const ClientsTab: React.FC<ClientsTabProps> = ({
  clients,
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
    setEditQuotaGb(client.quotaBytes > 0 ? String(Math.round(client.quotaBytes / 1024 ** 3)) : '0');
    setEditExtendDays('0');
    setEditMaxIps(String(client.maxConnections));
    setEditProtocol(client.protocol || 'both');
    setEditNote(client.note);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    setSavingEdit(true);
    try {
      const extend = Number(editExtendDays) || 0;
      await onUpdateClient(editingClient.id, {
        name: editName.trim() || editingClient.name,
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
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-purple-400/75 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.clients.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#120b22] border border-purple-500/25 text-sm text-white placeholder:text-purple-300/45 focus:outline-none focus:border-purple-400"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#120b22] border border-purple-500/20">
            {[
              {key: 'all' as const, label: t.clients.all},
              {key: 'active' as const, label: t.clients.active},
              {key: 'inactive' as const, label: t.clients.inactive},
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.key
                    ? 'bg-purple-600 text-white'
                    : 'text-purple-200/70 hover:text-white'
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
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-[#ff234b] hover:brightness-110 text-white text-xs font-semibold shadow-[0_6px_22px_rgba(168,85,247,0.35)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t.clients.addClient}
        </button>
      </div>

      {/* Clients Table */}
      <div className="neon-panel-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-purple-500/20 text-[11px] font-semibold text-purple-300/75">
                <th className="py-3.5 px-5 text-start">{t.clients.colClient}</th>
                <th className="py-3.5 px-4 text-start">{t.clients.colState}</th>
                <th className="py-3.5 px-4 text-start">{t.clients.colTraffic}</th>
                <th className="py-3.5 px-4 text-start">{t.clients.colExpiry}</th>
                <th className="py-3.5 px-4 text-end">{t.clients.colIps}</th>
                <th className="py-3.5 px-5 text-end">{t.clients.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-500/15 text-sm">
              {filteredClients.map((client) => {
                const status = getClientStatus(client);
                const pct =
                  client.quotaBytes > 0
                    ? Math.min(100, Math.round((client.usedBytes / client.quotaBytes) * 100))
                    : 0;
                const isBusy = busyId === client.id;
                const protoLabel = (client.protocol || 'both').toUpperCase();

                return (
                  <tr key={client.id} className="hover:bg-purple-500/5 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{client.name}</span>
                        <span className="text-[10px] font-mono text-purple-300/75">
                          · {protoLabel}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-purple-300/60 mt-0.5" dir="ltr">
                        {client.uuid}
                      </div>
                      {client.note && (
                        <div className="text-xs text-purple-200/55 mt-0.5">{client.note}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          status.key === 'active'
                            ? 'text-emerald-400'
                            : status.key === 'disabled'
                              ? 'text-slate-400'
                              : 'text-[#ff4d6d]'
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
                    <td className="py-3.5 px-4 min-w-[170px]">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums mb-1.5" dir="ltr">
                        <span className="text-white">{formatBytes(client.usedBytes)}</span>
                        <span className="text-purple-300/70">
                          {client.quotaBytes > 0 ? formatBytes(client.quotaBytes) : t.clients.unlimited}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-purple-950 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 90 ? 'bg-[#ff234b]' : 'bg-purple-500'
                          }`}
                          style={{width: client.quotaBytes > 0 ? `${pct}%` : '18%'}}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono text-purple-100/85 tabular-nums">
                      {getRemainingDaysLabel(client.expiresAt, lang)}
                    </td>
                    <td className="py-3.5 px-4 text-end font-mono text-xs text-purple-200 tabular-nums">
                      {client.maxConnections}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenQr(client)}
                          title="QR & Subscription"
                          className="p-2 rounded-lg bg-purple-500/15 hover:bg-purple-500/30 text-purple-200 transition-colors"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopySub(client)}
                          title="Copy Universal Sub URL"
                          className="p-2 rounded-lg bg-purple-500/15 hover:bg-purple-500/30 text-purple-200 transition-colors"
                        >
                          {copiedId === client.id ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4" />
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
                          className={`p-2 rounded-lg transition-colors ${
                            client.enabled
                              ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300'
                              : 'bg-slate-700/35 hover:bg-slate-700/60 text-slate-300'
                          }`}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runRowAction(client.id, () =>
                              onUpdateClient(client.id, {resetTraffic: true}),
                            )
                          }
                          className="p-2 rounded-lg bg-purple-950/60 hover:bg-purple-900/60 text-purple-300 transition-colors"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(client)}
                          className="p-2 rounded-lg bg-purple-950/60 hover:bg-purple-900/60 text-purple-300 transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runRowAction(client.id, () => onDeleteClient(client.id))
                          }
                          className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-300 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredClients.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <p className="text-sm text-purple-200/75 font-medium">{t.clients.noMatch}</p>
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-lg neon-panel-surface neon-panel-glow rounded-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-purple-500/20">
              <h3 className="text-base font-bold text-white">{t.clients.createTitle}</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-purple-500/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-purple-200/85 mb-1.5">
                    {t.clients.remark}
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Mohammad-VIP"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white focus:outline-none focus:border-purple-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-purple-200/85 mb-1.5">
                    {t.clients.protocol}
                  </label>
                  <select
                    value={newProtocol}
                    onChange={(e) => setNewProtocol(e.target.value as 'both' | ProxyProtocol)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white"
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
                    <label className="text-xs font-medium text-purple-200/85">
                      {t.clients.quotaGb}
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-purple-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newUnlimitedQuota}
                        onChange={(e) => setNewUnlimitedQuota(e.target.checked)}
                        className="accent-purple-500"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white font-mono disabled:opacity-45"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-purple-200/85">
                      {t.clients.durationDays}
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-purple-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newNeverExpire}
                        onChange={(e) => setNewNeverExpire(e.target.checked)}
                        className="accent-purple-500"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white font-mono disabled:opacity-45"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-purple-200/85 mb-1.5">
                    {t.clients.maxIps}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={newMaxIps}
                    onChange={(e) => setNewMaxIps(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-purple-200/85 mb-1.5">
                    {t.clients.note}
                  </label>
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-purple-500/20 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl bg-purple-950/70 hover:bg-purple-900/70 text-xs font-semibold text-purple-200"
              >
                {t.clients.cancel}
              </button>
              <button
                type="submit"
                disabled={savingNew}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-[#ff234b] text-white text-xs font-semibold hover:brightness-110"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-lg neon-panel-surface neon-panel-glow rounded-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-purple-500/20">
              <h3 className="text-base font-bold text-white">
                {t.clients.editTitle} · {editingClient.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-purple-500/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-purple-200/85 mb-1.5">
                    {t.clients.remark}
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-purple-200/85 mb-1.5">
                    {t.clients.protocol}
                  </label>
                  <select
                    value={editProtocol}
                    onChange={(e) => setEditProtocol(e.target.value as 'both' | ProxyProtocol)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white"
                  >
                    <option value="both">VLESS + Trojan</option>
                    <option value="vless">VLESS Only</option>
                    <option value="trojan">Trojan Only</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-purple-200/85 mb-1.5">
                    {t.clients.quotaGb}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editQuotaGb}
                    onChange={(e) => setEditQuotaGb(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-purple-200/85 mb-1.5">
                    +{t.clients.durationDays}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editExtendDays}
                    onChange={(e) => setEditExtendDays(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-purple-200/85 mb-1.5">
                    {t.clients.maxIps}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={editMaxIps}
                    onChange={(e) => setEditMaxIps(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-purple-200/85 mb-1.5">
                  {t.clients.note}
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-sm text-white"
                />
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateClient(editingClient.id, {regenerateToken: true});
                    setEditingClient(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t.clients.rotateToken}
                </button>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-purple-500/20 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="px-4 py-2 rounded-xl bg-purple-950/70 hover:bg-purple-900/70 text-xs font-semibold text-purple-200"
              >
                {t.clients.cancel}
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold"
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
