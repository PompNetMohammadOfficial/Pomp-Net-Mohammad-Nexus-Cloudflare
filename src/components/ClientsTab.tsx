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
    if (pgNewExpiry && !pgNewNeverExpire) {
      const parsed = new Date(`${pgNewExpiry}T23:59:59.000Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(pgNewExpiry) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== pgNewExpiry) {
        setPasarGuardActionMessage('تاریخ انقضا معتبر نیست.');
        return;
      }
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
      <div className="rounded-xl border border-amber-400/20 bg-amber-500/5 px-4 py-3 text-xs text-amber-100/90">
        بخش پایین این صفحه هنوز حساب‌های محلی قدیمی Worker را مدیریت می‌کند و به کاربران یا Xray در PasarGuard وصل نیست. برای کانفیگ‌های واقعی، از فهرست سبزرنگ PasarGuard در بالای صفحه و لینک اشتراک آن استفاده کن.
      </div>
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400/75 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.clients.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#120b22] border border-slate-500/25 text-sm text-white placeholder:text-slate-300/45 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#120b22] border border-slate-500/20">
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
                    ? 'bg-slate-600 text-white'
                    : 'text-slate-200/70 hover:text-white'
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
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-slate-600 to-[#ff234b] hover:brightness-110 text-white text-xs font-semibold shadow-[0_6px_22px_rgba(168,85,247,0.35)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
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
              <tr className="border-b border-slate-500/20 text-[11px] font-semibold text-slate-300/75">
                <th className="py-3.5 px-5 text-start">{t.clients.colClient}</th>
                <th className="py-3.5 px-4 text-start">{t.clients.colState}</th>
                <th className="py-3.5 px-4 text-start">{t.clients.colTraffic}</th>
                <th className="py-3.5 px-4 text-start">{t.clients.colExpiry}</th>
                <th className="py-3.5 px-4 text-end">{t.clients.colIps}</th>
                <th className="py-3.5 px-5 text-end">{t.clients.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/15 text-sm">
              {filteredClients.map((client) => {
                const status = getClientStatus(client);
                const pct =
                  client.quotaBytes > 0
                    ? Math.min(100, Math.round((client.usedBytes / client.quotaBytes) * 100))
                    : 0;
                const isBusy = busyId === client.id;
                const protoLabel = (client.protocol || 'both').toUpperCase();

                return (
                  <tr key={client.id} className="hover:bg-slate-500/5 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{client.name}</span>
                        <span className="text-[10px] font-mono text-slate-300/75">
                          · {protoLabel}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-300/60 mt-0.5" dir="ltr">
                        {client.uuid}
                      </div>
                      {client.note && (
                        <div className="text-xs text-slate-200/55 mt-0.5">{client.note}</div>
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
                        <span className="text-slate-300/70">
                          {client.quotaBytes > 0 ? formatBytes(client.quotaBytes) : t.clients.unlimited}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-950 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 90 ? 'bg-[#ff234b]' : 'bg-slate-500'
                          }`}
                          style={{width: client.quotaBytes > 0 ? `${pct}%` : '18%'}}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono text-slate-100/85 tabular-nums">
                      {getRemainingDaysLabel(client.expiresAt, lang)}
                    </td>
                    <td className="py-3.5 px-4 text-end font-mono text-xs text-slate-200 tabular-nums">
                      {client.maxConnections}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenQr(client)}
                          title="QR & Subscription"
                          className="p-2 rounded-lg bg-slate-500/15 hover:bg-slate-500/30 text-slate-200 transition-colors"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopySub(client)}
                          title="Copy Universal Sub URL"
                          className="p-2 rounded-lg bg-slate-500/15 hover:bg-slate-500/30 text-slate-200 transition-colors"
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
                          className="p-2 rounded-lg bg-slate-950/60 hover:bg-slate-900/60 text-slate-300 transition-colors"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(client)}
                          className="p-2 rounded-lg bg-slate-950/60 hover:bg-slate-900/60 text-slate-300 transition-colors"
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
                    <p className="text-sm text-slate-200/75 font-medium">{t.clients.noMatch}</p>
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
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-500/20">
              <h3 className="text-base font-bold text-white">{t.clients.createTitle}</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-500/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                    {t.clients.remark}
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Mohammad-VIP"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white focus:outline-none focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                    {t.clients.protocol}
                  </label>
                  <select
                    value={newProtocol}
                    onChange={(e) => setNewProtocol(e.target.value as 'both' | ProxyProtocol)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white"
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
                    <label className="text-xs font-medium text-slate-200/85">
                      {t.clients.quotaGb}
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newUnlimitedQuota}
                        onChange={(e) => setNewUnlimitedQuota(e.target.checked)}
                        className="accent-slate-500"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white font-mono disabled:opacity-45"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-200/85">
                      {t.clients.durationDays}
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newNeverExpire}
                        onChange={(e) => setNewNeverExpire(e.target.checked)}
                        className="accent-slate-500"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white font-mono disabled:opacity-45"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                    {t.clients.maxIps}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={newMaxIps}
                    onChange={(e) => setNewMaxIps(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                    {t.clients.note}
                  </label>
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-500/20 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-950/70 hover:bg-slate-900/70 text-xs font-semibold text-slate-200"
              >
                {t.clients.cancel}
              </button>
              <button
                type="submit"
                disabled={savingNew}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-slate-600 to-[#ff234b] text-white text-xs font-semibold hover:brightness-110"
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
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-500/20">
              <h3 className="text-base font-bold text-white">
                {t.clients.editTitle} · {editingClient.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-500/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                    {t.clients.remark}
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                    {t.clients.protocol}
                  </label>
                  <select
                    value={editProtocol}
                    onChange={(e) => setEditProtocol(e.target.value as 'both' | ProxyProtocol)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white"
                  >
                    <option value="both">VLESS + Trojan</option>
                    <option value="vless">VLESS Only</option>
                    <option value="trojan">Trojan Only</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                    {t.clients.quotaGb}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editQuotaGb}
                    onChange={(e) => setEditQuotaGb(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                    +{t.clients.durationDays}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editExtendDays}
                    onChange={(e) => setEditExtendDays(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                    {t.clients.maxIps}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={editMaxIps}
                    onChange={(e) => setEditMaxIps(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                  {t.clients.note}
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-sm text-white"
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

            <div className="px-6 py-4 border-t border-slate-500/20 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="px-4 py-2 rounded-xl bg-slate-950/70 hover:bg-slate-900/70 text-xs font-semibold text-slate-200"
              >
                {t.clients.cancel}
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 rounded-xl bg-slate-600 hover:bg-slate-500 text-white text-xs font-semibold"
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
