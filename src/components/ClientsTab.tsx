import React, {useEffect, useMemo, useState} from 'react';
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

interface PasarGuardUser {
  id: number;
  username: string;
  status: string;
  used_traffic: number;
  data_limit: number;
  expire: string | null;
  subscription_url?: string;
}

interface ClientsTabProps {
  clients: VpnClient[];
  authToken: string;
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
  authToken,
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

  const [pasarGuardUsers, setPasarGuardUsers] = useState<PasarGuardUser[]>([]);
  const [pasarGuardTotal, setPasarGuardTotal] = useState<number | null>(null);
  const [pasarGuardLoading, setPasarGuardLoading] = useState(false);
  const [pasarGuardError, setPasarGuardError] = useState('');
  const [pasarGuardActionMessage, setPasarGuardActionMessage] = useState('');
  const [showPasarGuardCreate, setShowPasarGuardCreate] = useState(false);
  const [pgNewUsername, setPgNewUsername] = useState('');
  const [pgNewQuotaGb, setPgNewQuotaGb] = useState('50');
  const [pgNewUnlimited, setPgNewUnlimited] = useState(false);
  const [pgNewExpiry, setPgNewExpiry] = useState('');
  const [pgNewNeverExpire, setPgNewNeverExpire] = useState(false);
  const [pgNewGroups, setPgNewGroups] = useState('');
  const [pgNewNote, setPgNewNote] = useState('');
  const [pgCreating, setPgCreating] = useState(false);

  const loadPasarGuardUsers = async () => {
    setPasarGuardLoading(true);
    setPasarGuardError('');
    try {
      const response = await fetch('/api/integration/pasarguard/users?offset=0&limit=100&load_sub=true', {
        headers: {Authorization: 'Bearer ' + authToken},
        cache: 'no-store',
      });
      const payload = await response.json().catch(() => ({})) as {
        ok?: boolean;
        data?: {users?: PasarGuardUser[]; total?: number};
        reason?: string;
        error?: string;
      };
      if (!response.ok || !Array.isArray(payload.data?.users)) {
        setPasarGuardUsers([]);
        setPasarGuardTotal(null);
        setPasarGuardError(payload.reason || payload.error || ('دریافت کاربران PasarGuard ناموفق بود · ' + response.status));
        return;
      }
      setPasarGuardUsers(payload.data.users);
      setPasarGuardTotal(typeof payload.data.total === 'number' ? payload.data.total : payload.data.users.length);
    } catch {
      setPasarGuardError('ارتباط با فهرست کاربران PasarGuard برقرار نشد.');
    } finally {
      setPasarGuardLoading(false);
    }
  };

  useEffect(() => {
    if (authToken) void loadPasarGuardUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken]);

  const createPasarGuardUser = async (event: React.FormEvent) => {
    event.preventDefault();
    const username = pgNewUsername.trim();
    if (!/^[a-zA-Z0-9_]{3,32}$/.test(username)) {
      setPasarGuardActionMessage('نام کاربری باید ۳ تا ۳۲ نویسه و فقط شامل حروف انگلیسی، عدد و زیرخط باشد.');
      return;
    }
    const groupIds = pgNewGroups.trim()
      ? pgNewGroups.split(',').map((part) => Number(part.trim()))
      : [];
    if (groupIds.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
      setPasarGuardActionMessage('شناسهٔ گروه‌ها باید عدد صحیح مثبت و با کاما جدا شده باشد.');
      return;
    }
    if (pgNewExpiry && !pgNewNeverExpire) {
      const parsed = new Date(`${pgNewExpiry}T23:59:59.000Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(pgNewExpiry) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== pgNewExpiry) {
        setPasarGuardActionMessage('تاریخ انقضا معتبر نیست.');
        return;
      }
    }
    const body: Record<string, unknown> = {
      username,
      status: 'active',
      proxy_settings: {},
      data_limit: pgNewUnlimited ? 0 : Math.round(Math.max(0, Number(pgNewQuotaGb) || 0) * (1024 ** 3)),
      data_limit_reset_strategy: 'no_reset',
      expire: pgNewNeverExpire || !pgNewExpiry ? 0 : new Date(`${pgNewExpiry}T23:59:59.000Z`).toISOString(),
      note: pgNewNote.trim() || null,
    };
    if (groupIds.length) body.group_ids = groupIds;
    if (!pgNewUnlimited && (!Number.isFinite(Number(pgNewQuotaGb)) || Number(pgNewQuotaGb) <= 0)) {
      setPasarGuardActionMessage('حجم باید عددی بزرگ‌تر از صفر باشد یا گزینهٔ نامحدود را فعال کن.');
      return;
    }
    if (!window.confirm(`کاربر واقعی «${username}» در PasarGuard ساخته شود؟`)) return;
    setPgCreating(true);
    setPasarGuardActionMessage('');
    try {
      const response = await fetch('/api/integration/pasarguard/user', {
        method: 'POST',
        headers: {Authorization: 'Bearer ' + authToken, 'Content-Type': 'application/json'},
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => ({})) as {error?: string; reason?: string; data?: {username?: string}};
      if (!response.ok) throw new Error(payload.error || payload.reason || `HTTP ${response.status}`);
      setPasarGuardActionMessage(`پاسخ موفق PasarGuard: کاربر ${payload.data?.username || username} ساخته شد.`);
      setPgNewUsername('');
      setPgNewNote('');
      setShowPasarGuardCreate(false);
      await loadPasarGuardUsers();
    } catch (error) {
      setPasarGuardActionMessage(`ساخت کاربر ناموفق بود: ${error instanceof Error ? error.message : 'خطای نامشخص'}`);
    } finally {
      setPgCreating(false);
    }
  };

  const editPasarGuardLimits = async (user: PasarGuardUser) => {
    const currentGb = user.data_limit ? (user.data_limit / (1024 ** 3)).toFixed(2) : '0';
    const quotaInput = window.prompt('سقف حجم به گیگابایت (۰ = نامحدود، خالی = بدون تغییر):', currentGb);
    if (quotaInput === null) return;
    const quotaText = quotaInput.trim();
    const update: Record<string, unknown> = {};
    if (quotaText !== '') {
      const quotaGb = Number(quotaText);
      if (!Number.isFinite(quotaGb) || quotaGb < 0 || quotaGb > 9000000) {
        setPasarGuardActionMessage('حجم واردشده معتبر نیست.');
        return;
      }
      update.data_limit = Math.round(quotaGb * (1024 ** 3));
    }
    const currentDate = user.expire ? new Date(user.expire).toISOString().slice(0, 10) : '0';
    const expiryInput = window.prompt('تاریخ انقضا با قالب YYYY-MM-DD (۰ = بدون انقضا، خالی = بدون تغییر):', currentDate);
    if (expiryInput === null) return;
    const expiryText = expiryInput.trim();
    if (expiryText !== '') {
      if (expiryText === '0') update.expire = 0;
      else {
        const date = new Date(`${expiryText}T23:59:59.000Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryText) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== expiryText) {
          setPasarGuardActionMessage('تاریخ باید دقیقاً با قالب YYYY-MM-DD وارد شود.');
          return;
        }
        update.expire = date.toISOString();
      }
    }
    if (Object.keys(update).length === 0) {
      setPasarGuardActionMessage('هیچ تغییری وارد نشد.');
      return;
    }
    if (!window.confirm(`تغییر سقف حجم/انقضای کاربر واقعی «${user.username}» در PasarGuard ثبت شود؟`)) return;
    setBusyId(`pg:${user.username}`);
    setPasarGuardActionMessage('');
    try {
      const response = await fetch(`/api/integration/pasarguard/user/${encodeURIComponent(user.username)}`, {
        method: 'PUT',
        headers: {Authorization: 'Bearer ' + authToken, 'Content-Type': 'application/json'},
        body: JSON.stringify(update),
      });
      const payload = await response.json().catch(() => ({})) as {error?: string; reason?: string};
      if (!response.ok) throw new Error(payload.error || payload.reason || `HTTP ${response.status}`);
      setPasarGuardActionMessage(`تغییرات حجم/انقضا برای ${user.username} با پاسخ موفق PasarGuard ثبت شد.`);
      await loadPasarGuardUsers();
    } catch (error) {
      setPasarGuardActionMessage(`تغییر ثبت نشد: ${error instanceof Error ? error.message : 'خطای نامشخص'}`);
    } finally {
      setBusyId(null);
    }
  };

  const runPasarGuardAction = async (username: string, action: 'enable' | 'disable' | 'reset' | 'delete') => {
    const labels = {enable: 'فعال‌سازی', disable: 'غیرفعال‌سازی', reset: 'صفرکردن مصرف', delete: 'حذف'};
    if (action === 'delete' && !window.confirm(`کاربر واقعی «${username}» از PasarGuard حذف شود؟ این کار برگشت‌پذیر نیست.`)) return;
    if (action === 'reset' && !window.confirm(`مصرف ثبت‌شدهٔ «${username}» در PasarGuard صفر شود؟`)) return;
    setBusyId(`pg:${username}`);
    setPasarGuardActionMessage('');
    try {
      const response = action === 'reset'
        ? await fetch(`/api/integration/pasarguard/user/${encodeURIComponent(username)}/reset`, {
            method: 'POST', headers: {Authorization: 'Bearer ' + authToken},
          })
        : action === 'delete'
          ? await fetch(`/api/integration/pasarguard/user/${encodeURIComponent(username)}`, {
              method: 'DELETE', headers: {Authorization: 'Bearer ' + authToken},
            })
          : await fetch(`/api/integration/pasarguard/user/${encodeURIComponent(username)}`, {
              method: 'PUT',
              headers: {Authorization: 'Bearer ' + authToken, 'Content-Type': 'application/json'},
              body: JSON.stringify({status: action === 'disable' ? 'disabled' : 'active'}),
            });
      const payload = await response.json().catch(() => ({})) as {error?: string; reason?: string};
      if (!response.ok) throw new Error(payload.error || payload.reason || `HTTP ${response.status}`);
      setPasarGuardActionMessage(`عملیات «${labels[action]}» برای ${username} با پاسخ موفق PasarGuard تأیید شد.`);
      await loadPasarGuardUsers();
    } catch (error) {
      setPasarGuardActionMessage(`عملیات انجام نشد: ${error instanceof Error ? error.message : 'خطای نامشخص'}`);
    } finally {
      setBusyId(null);
    }
  };

  const getPasarGuardSubLink = (raw?: string) => {
    if (!raw) return '';
    try {
      const parsed = new URL(raw, window.location.origin);
      const match = parsed.pathname.match(/\/sub\/([^/]+)\/?$/);
      if (!match) return raw;
      return window.location.origin + '/pg-sub/' + encodeURIComponent(decodeURIComponent(match[1]));
    } catch {
      return '';
    }
  };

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
      <section className="neon-panel-surface rounded-2xl border border-emerald-400/20 p-4 md:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">کاربران و اشتراک‌های واقعی PasarGuard</h2>
            <p className="mt-1 text-xs text-slate-300/70">این فهرست از API واقعی PasarGuard خوانده می‌شود؛ حساب محلی Worker جایگزین آن نیست.</p>
          </div>
          <div className="flex items-center gap-2">
            {pasarGuardTotal !== null && <span className="text-xs text-emerald-300">کل کاربران: {pasarGuardTotal}</span>}
            <button type="button" onClick={() => void loadPasarGuardUsers()} disabled={pasarGuardLoading} className="inline-flex items-center gap-2 rounded-xl bg-slate-700/80 px-3 py-2 text-xs text-white disabled:opacity-50">
              <RefreshCw className={pasarGuardLoading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} /> تازه‌سازی
            </button>
          </div>
        </div>
        {pasarGuardError && <p className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-3 text-xs text-amber-200">{pasarGuardError}</p>}
        {pasarGuardActionMessage && <p role="status" className="rounded-xl border border-sky-400/20 bg-sky-500/10 p-3 text-xs text-sky-200">{pasarGuardActionMessage}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/15 bg-emerald-500/5 p-3">
          <div className="text-xs text-slate-200/80">ساخت مستقیم حساب در PasarGuard؛ تنظیمات پروتکل از پیش‌فرض‌های خود PasarGuard گرفته می‌شود، نه از کانفیگ ساختگی پنل.</div>
          <button type="button" onClick={() => setShowPasarGuardCreate((value) => !value)} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600/80 px-3 py-2 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" />{showPasarGuardCreate ? 'بستن فرم ساخت' : 'ساخت کاربر واقعی'}
          </button>
        </div>
        {showPasarGuardCreate && (
          <form onSubmit={createPasarGuardUser} className="grid gap-3 rounded-xl border border-emerald-400/20 bg-black/20 p-4 md:grid-cols-2">
            <label className="grid gap-1 text-xs text-slate-200">نام کاربری
              <input required minLength={3} maxLength={32} pattern="[A-Za-z0-9_]{3,32}" value={pgNewUsername} onChange={(e) => setPgNewUsername(e.target.value)} dir="ltr" placeholder="pomp_user01" className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white" />
            </label>
            <label className="grid gap-1 text-xs text-slate-200">سقف حجم (GB)
              <input type="number" min="0.01" step="0.01" disabled={pgNewUnlimited} value={pgNewQuotaGb} onChange={(e) => setPgNewQuotaGb(e.target.value)} className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white disabled:opacity-50" />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-200"><input type="checkbox" checked={pgNewUnlimited} onChange={(e) => setPgNewUnlimited(e.target.checked)} />حجم نامحدود</label>
            <label className="flex items-center gap-2 text-xs text-slate-200"><input type="checkbox" checked={pgNewNeverExpire} onChange={(e) => setPgNewNeverExpire(e.target.checked)} />بدون تاریخ انقضا</label>
            <label className="grid gap-1 text-xs text-slate-200">تاریخ انقضا
              <input type="date" disabled={pgNewNeverExpire} value={pgNewExpiry} onChange={(e) => setPgNewExpiry(e.target.value)} className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white disabled:opacity-50" />
            </label>
            <label className="grid gap-1 text-xs text-slate-200">شناسهٔ گروه‌ها (اختیاری، با کاما)
              <input value={pgNewGroups} onChange={(e) => setPgNewGroups(e.target.value)} dir="ltr" placeholder="1,2" className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white" />
            </label>
            <label className="grid gap-1 text-xs text-slate-200 md:col-span-2">یادداشت (اختیاری)
              <input value={pgNewNote} onChange={(e) => setPgNewNote(e.target.value)} maxLength={500} className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white" />
            </label>
            <p className="md:col-span-2 text-[11px] leading-6 text-amber-200/90">پیکربندی پروتکل با proxy_settings خالی به API ارسال می‌شود تا PasarGuard تنظیمات و شناسه‌های واقعی را طبق نسخه و گروه‌های سرور تولید کند. اگر گروهی مشخص نشود، کاربر به گروهی نسبت داده نمی‌شود.</p>
            <button type="submit" disabled={pgCreating} className="md:col-span-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{pgCreating ? 'در حال ثبت در PasarGuard…' : 'ثبت کاربر در PasarGuard'}</button>
          </form>
        )}
        {pasarGuardLoading && pasarGuardUsers.length === 0 && <p className="text-xs text-slate-300/70">در حال دریافت فهرست واقعی از PasarGuard…</p>}
        {!pasarGuardLoading && !pasarGuardError && pasarGuardUsers.length === 0 && <p className="text-xs text-slate-300/70">هنوز کاربری از PasarGuard دریافت نشده است.</p>}
        {pasarGuardUsers.length > 0 && (
          <div className="grid gap-3">
            {pasarGuardUsers.map((user) => {
              const subLink = getPasarGuardSubLink(user.subscription_url);
              const active = user.status === 'active';
              return (
                <div key={user.id} className="flex flex-col gap-3 rounded-xl border border-white/10 bg-black/20 p-3 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white">{user.username}</span>
                      <span className={active ? 'rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300' : 'rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-200'}>{user.status}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300/70">
                      مصرف: {formatBytes(user.used_traffic || 0)} / {user.data_limit ? formatBytes(user.data_limit) : 'نامحدود'}
                      {' · '}
                      انقضا: {user.expire ? new Date(user.expire).toLocaleDateString('fa-IR') : 'بدون انقضا'}
                    </p>
                  </div>
                  {subLink ? (
                    <button type="button" onClick={() => void copyText(subLink)} className="shrink-0 rounded-xl bg-emerald-600/80 px-3 py-2 text-xs font-semibold text-white">
                      کپی اشتراک واقعی برای V2RayNG
                    </button>
                  ) : (
                    <span className="text-[11px] text-amber-200">لینک اشتراک در پاسخ API موجود نیست</span>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busyId === `pg:${user.username}`} onClick={() => void editPasarGuardLimits(user)} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-100 disabled:opacity-50">
                      <Edit3 className="mr-1 inline h-3.5 w-3.5" />ویرایش حجم و انقضا
                    </button>
                    <button type="button" disabled={busyId === `pg:${user.username}`} onClick={() => void runPasarGuardAction(user.username, active ? 'disable' : 'enable')} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-100 disabled:opacity-50">
                      <Power className="mr-1 inline h-3.5 w-3.5" />{active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                    </button>
                    <button type="button" disabled={busyId === `pg:${user.username}`} onClick={() => void runPasarGuardAction(user.username, 'reset')} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-100 disabled:opacity-50">
                      <RotateCcw className="mr-1 inline h-3.5 w-3.5" />صفرکردن مصرف
                    </button>
                    <button type="button" disabled={busyId === `pg:${user.username}`} onClick={() => void runPasarGuardAction(user.username, 'delete')} className="rounded-lg border border-rose-400/20 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200 disabled:opacity-50">
                      <Trash2 className="mr-1 inline h-3.5 w-3.5" />حذف کاربر
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
