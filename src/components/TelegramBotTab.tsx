import React, {useCallback, useEffect, useState} from 'react';
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Palette,
  RefreshCw,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import {CF_EDGE_LOCATIONS, findCloudflareLocation} from '../data/cloudflareLocations.ts';
import type {Translations} from '../i18n/translations.ts';
import type {LiveDeployResult, PanelSettings} from '../types/panel.ts';
import {copyText} from '../utils/format.ts';

interface TelegramBotTabProps {
  settings: PanelSettings;
  authToken: string;
  t: Translations;
  onBotUpdated: (settings: PanelSettings) => void;
  onRefreshPanel?: () => Promise<void>;
}

export const TelegramBotTab: React.FC<TelegramBotTabProps> = ({
  settings,
  authToken,
  t,
  onBotUpdated,
  onRefreshPanel,
}) => {
  const bot = settings.telegramBot;
  const [enabled, setEnabled] = useState(Boolean(bot?.enabled));
  const [botToken, setBotToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [adminChatId, setAdminChatId] = useState(bot?.adminChatId || '');
  const [allowPublicConfigCreation, setAllowPublicConfigCreation] = useState(
    Boolean(bot?.allowPublicConfigCreation),
  );
  const [trialQuotaGb, setTrialQuotaGb] = useState(String(bot?.trialQuotaGb ?? 10));
  const [trialDays, setTrialDays] = useState(String(bot?.trialDays ?? 7));
  const [notifyLogins, setNotifyLogins] = useState(bot?.notifyLogins !== false);
  const [notifyNewClients, setNotifyNewClients] = useState(bot?.notifyNewClients !== false);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sendingMenu, setSendingMenu] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Interactive Colorful Glass Location + Token Auto-Deployer
  const [selectedLocCode, setSelectedLocCode] = useState<string>('FRA');
  const [cfTokenInput, setCfTokenInput] = useState('');
  const [workerSlug, setWorkerSlug] = useState('pompnet-mohammad');
  const [showCfToken, setShowCfToken] = useState(false);
  const [deployingLoc, setDeployingLoc] = useState(false);
  const [applyingLoc, setApplyingLoc] = useState(false);
  const [locDeployError, setLocDeployError] = useState('');
  const [locApplyMsg, setLocApplyMsg] = useState('');
  const [locDeployResult, setLocDeployResult] = useState<LiveDeployResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [botStatus, setBotStatus] = useState<{
    configured: boolean;
    enabled: boolean;
    pollingActive: boolean;
    webhookRegistered: boolean;
    botUsername: string;
    firstName: string;
    webhookUrl: string;
    pendingUpdateCount: number;
    error?: string;
  } | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const fetchBotStatus = useCallback(async () => {
    setCheckingStatus(true);
    try {
      const res = await fetch('/api/telegram/status', {
        credentials: 'include',
        headers: {Authorization: `Bearer ${authToken}`},
      });
      if (res.ok) {
        const data = (await res.json()) as {
          configured: boolean;
          enabled: boolean;
          pollingActive: boolean;
          webhookRegistered: boolean;
          botUsername: string;
          firstName: string;
          webhookUrl: string;
          pendingUpdateCount: number;
          error?: string;
        };
        setBotStatus(data);
      }
    } catch {
      // Fail-safe: panel remains responsive even if Telegram API is unreachable
    } finally {
      setCheckingStatus(false);
    }
  }, [authToken]);

  useEffect(() => {
    void fetchBotStatus();
  }, [fetchBotStatus]);

  const activeLoc = findCloudflareLocation(selectedLocCode);

  const webhookPath = bot?.webhookSecret
    ? `${window.location.origin}/api/telegram/webhook/${bot.webhookSecret}`
    : `${window.location.origin}/api/telegram/webhook/<generated-on-save>`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/telegram/setup', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          enabled,
          botToken: botToken.trim(),
          adminChatId: adminChatId.trim(),
          allowPublicConfigCreation,
          trialQuotaGb: Math.max(1, Math.min(500, Number(trialQuotaGb) || 10)),
          trialDays: Math.max(1, Math.min(365, Number(trialDays) || 7)),
          notifyLogins,
          notifyNewClients,
          webhookBaseUrl: window.location.origin,
        }),
      });
      const data = (await res.json()) as {
        settings?: PanelSettings;
        webhookRegistered?: boolean;
        error?: string;
      };
      if (!res.ok || !data.settings) {
        setErrorMsg(data.error || 'Failed to save Telegram Bot configuration.');
        return;
      }
      onBotUpdated(data.settings);
      setBotToken('');
      void fetchBotStatus();
      setStatusMsg(
        data.webhookRegistered
          ? `${t.bot.savedOk} · Webhook فعال شد!`
          : `${t.bot.savedOk} · ربات در حالت شنود زنده (Polling) و Webhook آماده شد.`,
      );
    } catch {
      setErrorMsg('Network error saving Telegram Bot configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/telegram/test', {
        method: 'POST',
        credentials: 'include',
        headers: {Authorization: `Bearer ${authToken}`},
      });
      const data = (await res.json()) as {sent?: boolean; error?: string};
      if (!res.ok) {
        setErrorMsg(data.error || 'Telegram API rejected message.');
        return;
      }
      setStatusMsg(t.bot.testOk);
    } catch {
      setErrorMsg('Unable to contact Telegram API right now. Panel stays active.');
    } finally {
      setTesting(false);
    }
  };

  const handleSendColorfulMenu = async () => {
    setSendingMenu(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/telegram/send-menu', {
        method: 'POST',
        credentials: 'include',
        headers: {Authorization: `Bearer ${authToken}`},
      });
      const data = (await res.json()) as {sent?: boolean; error?: string};
      if (!res.ok) {
        setErrorMsg(data.error || 'Configure Bot Token and Admin Chat ID first.');
        return;
      }
      setStatusMsg('منوی شیشه‌ای رنگی با موفقیت به تلگرام ارسال شد!');
    } catch {
      setErrorMsg('خطا در ارسال منو. پنل همیشه آنلاین باقی می‌ماند.');
    } finally {
      setSendingMenu(false);
    }
  };

  const handleApplyLocationToPanel = async () => {
    setApplyingLoc(true);
    setLocDeployError('');
    setLocApplyMsg('');
    try {
      const res = await fetch('/api/cloudflare/apply-location', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({locationCode: activeLoc.code}),
      });
      const data = (await res.json()) as {settings?: PanelSettings; error?: string};
      if (!res.ok || !data.settings) {
        setLocDeployError(data.error || 'Failed to apply location');
        return;
      }
      onBotUpdated(data.settings);
      if (onRefreshPanel) await onRefreshPanel();
      setLocApplyMsg(
        `لوکیشن ${activeLoc.flag} ${activeLoc.cityFa} (${activeLoc.cleanIp}) با موفقیت روی پنل و نودها اعمال شد!`,
      );
    } catch {
      setLocDeployError('Network error applying Cloudflare location');
    } finally {
      setApplyingLoc(false);
    }
  };

  const handleDeployWithTokenAndLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeployingLoc(true);
    setLocDeployError('');
    setLocApplyMsg('');
    setLocDeployResult(null);
    try {
      const res = await fetch('/api/deploy/cloudflare', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          cfApiToken: cfTokenInput.trim(),
          workerName: workerSlug.trim() || `pompnet-${activeLoc.code.toLowerCase()}`,
          locationCode: activeLoc.code,
          proxyIp: activeLoc.proxyIp,
          wsPath: settings.wsPath,
          adminUser: 'ADMIN_tanel9990',
          adminPass: 'ADMIN_tanel9990',
        }),
      });
      const data = (await res.json()) as LiveDeployResult & {error?: string};
      if (!res.ok || !data.ok) {
        setLocDeployError(data.error || 'Deployment failed');
        return;
      }
      setLocDeployResult(data);
    } catch {
      setLocDeployError('Network error during Cloudflare deployment.');
    } finally {
      setDeployingLoc(false);
    }
  };

  const handleCopyWebhook = async () => {
    const ok = await copyText(webhookPath);
    if (ok) {
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 1600);
    }
  };

  const handleCopyValue = async (key: string, val: string) => {
    const ok = await copyText(val);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    }
  };

  const botCommands = [
    {cmd: '/start', desc: 'باز کردن منوی شیشه‌ای رنگی (ساخت کانفیگ، دیپلوی کلودفلر، تغییر لوکیشن)'},
    {cmd: '/deploy', desc: 'دیپلوی پنل جدید پمپ نت محمد با توکن روی لوکیشن‌های واقعی کلودفلر'},
    {cmd: '/locations', desc: 'تغییر لوکیشن واقعی کلودفلر و Clean IP نودها'},
    {cmd: '/antiblock [name]', desc: 'ضد بلاک فوری: تغییر UUID، لینک اشتراک و Clean IP + ProxyIP'},
    {cmd: '/new <name> <gb> <days>', desc: 'ساخت کاربر جدید و دریافت فوری VLESS + Trojan + Sub'},
    {cmd: '/config <name>', desc: 'دریافت لینک‌های اتصال آماده برای v2rayNG و Hiddify'},
    {cmd: '/sub <name>', desc: 'ارسال لینک اشتراک همه‌کاره (/sub)'},
    {cmd: '/status', desc: 'وضعیت لحظه‌ای ترافیک، کاربران فعال و Kill Switch'},
    {cmd: '/toggle <name>', desc: 'فعال یا غیرفعال کردن آنی هر کاربر'},
  ];

  return (
    <div className="space-y-6">
      {/* Always-On Zero-Lock Fail-Safe + Live Telegram Bot Verification Banner */}
      <div className="neon-panel-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-emerald-400/40">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-white">
              <span>{enabled && bot?.botTokenSet ? t.bot.statusActive : t.bot.statusStandby}</span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[10px]">
                همیشه آنلاین · بدون خاموشی و قطعی
              </span>
              {botStatus?.configured && (
                <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/45 text-sky-200 text-[10px]">
                  {botStatus.webhookRegistered
                    ? '⚡ Webhook زنده فعال'
                    : botStatus.pollingActive
                      ? '📡 شنود زنده (Polling) فعال'
                      : '⏸️ آماده دریافت دستور'}
                </span>
              )}
              {botStatus?.botUsername && (
                <span dir="ltr" className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-amber-200 font-mono text-[10px]">
                  @{botStatus.botUsername}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">
              حتی اگر از ربات تلگرام استفاده نکنید یا توکن ندهید، پنل پمپ نت محمد، تونل VLESS/Trojan و لینک‌های اشتراک هیچ‌وقت قطع یا خاموش نمی‌شوند. ربات به صورت Webhook بدون خواب (و Polling زنده در لوکال) اجرا می‌شود.
            </p>
            {botStatus?.error && (
              <p className="text-[11px] text-amber-300">⚠️ {botStatus.error}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {botStatus?.botUsername && (
            <a
              href={`https://t.me/${botStatus.botUsername}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/40 border border-sky-300/55 text-xs font-bold text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-sky-300" />
              <span>باز کردن @{botStatus.botUsername}</span>
            </a>
          )}
          <button
            type="button"
            disabled={checkingStatus}
            onClick={() => void fetchBotStatus()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/35 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-300 ${checkingStatus ? 'animate-spin' : ''}`} />
            <span>بررسی وضعیت ربات</span>
          </button>
        </div>
      </div>

      {/* Interactive Colorful Glass Location + Token Auto-Deployer (Works in Panel & Inside Telegram Bot) */}
      <div className="neon-panel-surface neon-panel-glow rounded-2xl p-5 space-y-5 border border-white/35">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/15 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/30 via-fuchsia-500/20 to-sky-500/30 border border-white/40 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(56,189,248,0.3)]">
              <Palette className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">
                دکمه‌های شیشه‌ای رنگی · دیپلوی روی لوکیشن‌های واقعی کلودفلر
              </h2>
              <p className="text-xs text-sky-100/90 mt-0.5 leading-relaxed">
                کاربران هم داخل ربات تلگرام و هم از اینجا می‌توانند با انتخاب لوکیشن واقعی کلودفلر و دادن توکن، پنل اختصاصی بسازند.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono px-3 py-1.5 rounded-xl bg-[#030614]/55 border border-sky-400/40 text-sky-200 shrink-0" dir="ltr">
            Selected: {activeLoc.flag} {activeLoc.code} ({activeLoc.cleanIp})
          </span>
        </div>

        {/* 8 Vibrant Colorful Glass Buttons for Real Cloudflare Locations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CF_EDGE_LOCATIONS.map((loc) => {
            const isSelected = selectedLocCode === loc.code;
            return (
              <button
                key={loc.code}
                type="button"
                onClick={() => {
                  setSelectedLocCode(loc.code);
                  setWorkerSlug(`pompnet-${loc.code.toLowerCase()}`);
                }}
                className={`group text-start rounded-2xl p-3.5 bg-gradient-to-br border transition-all cursor-pointer ${
                  loc.glassClass
                } ${
                  isSelected
                    ? 'ring-2 ring-white/95 scale-[1.01] brightness-110'
                    : 'opacity-90 hover:opacity-100 hover:scale-[1.01]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-white">
                    {loc.flag} {loc.cityFa}
                  </span>
                  <span
                    dir="ltr"
                    className="px-2 py-0.5 rounded-md bg-black/35 border border-white/30 text-[10px] font-mono font-bold text-white"
                  >
                    {loc.code}
                  </span>
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-white/90">{loc.ispHintFa}</div>
                <div dir="ltr" className="mt-1 text-[10px] font-mono text-white/80 truncate">
                  IP: {loc.cleanIp} · {loc.proxyIp}
                </div>
              </button>
            );
          })}
        </div>

        {/* Token Input + Colorful Glass Action Buttons */}
        <form onSubmit={handleDeployWithTokenAndLocation} className="space-y-4 pt-1">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-amber-100">
                  Cloudflare API Token (برای دیپلوی واقعی روی {activeLoc.flag} {activeLoc.cityFa})
                </label>
                <a
                  href="https://dash.cloudflare.com/profile/api-tokens"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-sky-300 hover:underline inline-flex items-center gap-1"
                >
                  دریافت توکن کلودفلر <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="relative">
                <input
                  type={showCfToken ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="off"
                  value={cfTokenInput}
                  onChange={(e) => setCfTokenInput(e.target.value)}
                  placeholder="Paste Cloudflare API Token (Edit Workers + KV)..."
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#030614]/50 border border-white/40 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setShowCfToken((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sky-100 hover:text-white cursor-pointer"
                  aria-label="Toggle Cloudflare Token"
                >
                  {showCfToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-amber-100 mb-1.5">
                نام ورکر (Worker Name)
              </label>
              <input
                type="text"
                dir="ltr"
                value={workerSlug}
                onChange={(e) => setWorkerSlug(e.target.value)}
                placeholder="pompnet-fra"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#030614]/50 border border-white/40 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {locDeployError && (
            <div className="rounded-xl bg-red-500/20 border border-red-400/55 px-4 py-2.5 text-xs text-red-100">
              {locDeployError}
            </div>
          )}
          {locApplyMsg && (
            <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/55 px-4 py-2.5 text-xs text-emerald-100">
              {locApplyMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={applyingLoc}
              onClick={handleApplyLocationToPanel}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500/35 to-cyan-500/35 hover:from-sky-500/55 hover:to-cyan-500/55 border border-sky-300/60 text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-60"
            >
              {applyingLoc ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4 text-sky-300" />}
              <span>اعمال {activeLoc.flag} {activeLoc.code} روی همین پنل</span>
            </button>

            <button
              type="submit"
              disabled={deployingLoc || cfTokenInput.trim().length < 16}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-pink-500 to-violet-600 hover:brightness-110 border border-white/45 text-xs font-extrabold text-white shadow-[0_8px_24px_rgba(236,72,153,0.35)] transition-all cursor-pointer disabled:opacity-50"
            >
              {deployingLoc ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
              <span>دیپلوی واقعی پنل جدید روی {activeLoc.flag} {activeLoc.code}</span>
            </button>
          </div>
        </form>

        {locDeployResult && (
          <div className="rounded-2xl bg-[#030614]/60 border border-emerald-400/50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-emerald-300 font-bold text-xs">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                پنل جدید روی لوکیشن {activeLoc.flag} {activeLoc.cityFa} با موفقیت دیپلوی شد!
              </span>
              <a
                href={locDeployResult.panelUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 hover:bg-emerald-500/40"
              >
                باز کردن پنل <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/35 border border-white/15">
                <code dir="ltr" className="text-emerald-300 truncate">{locDeployResult.panelUrl}</code>
                <button
                  type="button"
                  onClick={() => handleCopyValue('loc-url', locDeployResult.panelUrl)}
                  className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
                >
                  {copiedKey === 'loc-url' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/35 border border-white/15">
                <code dir="ltr" className="text-sky-200 truncate">{locDeployResult.subExampleUrl}</code>
                <button
                  type="button"
                  onClick={() => handleCopyValue('loc-sub', locDeployResult.subExampleUrl)}
                  className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
                >
                  {copiedKey === 'loc-sub' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Per-Panel Bot Configuration Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 neon-panel-surface rounded-2xl p-4 space-y-5"
        >
          <div className="flex items-start gap-3 border-b border-amber-500/20 pb-4">
            <Bot className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-white">{t.bot.title}</h2>
              <p className="text-xs text-sky-100 mt-0.5">{t.bot.sub}</p>
            </div>
          </div>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#030614]/44 border border-amber-500/25 cursor-pointer">
            <span className="text-xs font-semibold text-slate-100">{t.bot.enableLabel}</span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 accent-amber-500"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.bot.tokenLabel}
              </label>
              <div className="relative">
                <input
                  type={showToken ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="off"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder={bot?.botTokenSet ? `Saved (${bot.botTokenPreview})` : '123456:ABC-DEF...'}
                  className="w-full px-3 py-2 pr-10 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sky-100 hover:text-white cursor-pointer"
                  aria-label="Toggle bot token visibility"
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-sky-100 mt-1">{t.bot.tokenHint}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                {t.bot.adminIdsLabel}
              </label>
              <input
                type="text"
                dir="ltr"
                value={adminChatId}
                onChange={(e) => setAdminChatId(e.target.value)}
                placeholder="123456789, 987654321"
                className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
              />
              <p className="text-[11px] text-sky-100 mt-1">{t.bot.adminIdsHint}</p>
            </div>
          </div>

          {/* Self-Service Config Builder & Bot Deploy Toggle */}
          <div className="rounded-xl bg-[#030614]/44 border border-sky-400/20 p-4 space-y-4">
            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  {t.bot.publicModeLabel}
                </div>
                <p className="text-[11px] text-sky-100 mt-0.5 leading-relaxed">
                  {t.bot.publicModeDesc}
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowPublicConfigCreation}
                onChange={(e) => setAllowPublicConfigCreation(e.target.checked)}
                className="mt-1 w-4 h-4 accent-amber-500 shrink-0"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-amber-500/15">
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {t.bot.trialQuotaLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  dir="ltr"
                  value={trialQuotaGb}
                  onChange={(e) => setTrialQuotaGb(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {t.bot.trialDaysLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  dir="ltr"
                  value={trialDays}
                  onChange={(e) => setTrialDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#030614]/44 border border-amber-500/20 cursor-pointer">
              <span className="text-xs text-slate-100">{t.bot.notifyLogins}</span>
              <input
                type="checkbox"
                checked={notifyLogins}
                onChange={(e) => setNotifyLogins(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#030614]/44 border border-amber-500/20 cursor-pointer">
              <span className="text-xs text-slate-100">{t.bot.notifyNewClients}</span>
              <input
                type="checkbox"
                checked={notifyNewClients}
                onChange={(e) => setNotifyNewClients(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
            </label>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/40 px-4 py-2.5 text-xs text-red-200">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-4 py-2.5 text-xs text-emerald-200">
              {statusMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={sendingMenu}
              onClick={handleSendColorfulMenu}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-violet-500/35 via-fuchsia-500/30 to-sky-500/35 hover:brightness-115 border border-fuchsia-300/50 text-xs font-semibold text-white transition-all cursor-pointer whitespace-nowrap"
            >
              {sendingMenu ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Palette className="w-3.5 h-3.5 text-fuchsia-300" />}
              <span>ارسال منوی شیشه‌ای به ربات</span>
            </button>

            <button
              type="button"
              disabled={testing}
              onClick={handleTest}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#030614]/44 hover:bg-sky-500/15 border border-sky-400/30 text-xs font-semibold text-sky-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              {testing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5 text-sky-400" />
              )}
              {t.bot.testBtn}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
              {t.bot.saveBtn}
            </button>
          </div>
        </form>

        {/* Webhook Info & Interactive Config Generator Commands */}
        <div className="lg:col-span-5 space-y-6">
          <div className="neon-panel-surface rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">{t.bot.webhookTitle}</span>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500 text-xs font-semibold text-sky-100 transition-colors cursor-pointer"
              >
                {copiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedWebhook ? t.nodes.copied : 'Copy URL'}
              </button>
            </div>
            <pre
              dir="ltr"
              className="p-3.5 rounded-xl bg-[#030614]/44 border border-amber-500/20 text-[11px] font-mono text-sky-200 overflow-x-auto"
            >
              {webhookPath}
            </pre>
          </div>

          <div className="neon-panel-surface rounded-2xl p-4 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-amber-500/20 pb-3">
              <Terminal className="w-4 h-4 text-amber-400" />
              <div>
                <h3 className="text-sm font-bold text-white">{t.bot.commandsTitle}</h3>
                <p className="text-xs text-sky-100">{t.bot.commandsSub}</p>
              </div>
            </div>

            <div className="divide-y divide-amber-500/15">
              {botCommands.map((item) => (
                <div key={item.cmd} className="py-2.5 space-y-0.5">
                  <code dir="ltr" className="block text-xs font-mono font-bold text-amber-400">
                    {item.cmd}
                  </code>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
