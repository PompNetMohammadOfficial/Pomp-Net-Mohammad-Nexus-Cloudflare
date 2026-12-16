import React, {useState} from 'react';
import {
  Bot,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import type {Translations} from '../i18n/translations.ts';
import type {PanelSettings} from '../types/panel.ts';
import {copyText} from '../utils/format.ts';

interface TelegramBotTabProps {
  settings: PanelSettings;
  authToken: string;
  t: Translations;
  onBotUpdated: (settings: PanelSettings) => void;
}

export const TelegramBotTab: React.FC<TelegramBotTabProps> = ({
  settings,
  authToken,
  t,
  onBotUpdated,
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
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);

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
      setStatusMsg(
        data.webhookRegistered
          ? t.bot.savedOk
          : `${t.bot.savedOk} (HTTPS URL required for live Telegram webhook)`,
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

  const handleCopyWebhook = async () => {
    const ok = await copyText(webhookPath);
    if (ok) {
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 1600);
    }
  };

  const botCommands = [
    {cmd: '/start', desc: 'نمایش منوی رسمی پمپ نت محمد و ساخت کانفیگ'},
    {cmd: '/new <name> <gb> <days>', desc: 'ساخت کاربر و تولید لینک‌های VLESS، Trojan و اشتراک'},
    {cmd: '/config <name>', desc: 'ارسال کانفیگ‌های آمادهٔ ورود به برنامه‌های سازگار'},
    {cmd: '/sub <name>', desc: 'ارسال لینک اشتراک برای v2rayNG، Hiddify و Clash'},
    {cmd: '/status', desc: 'نمایش آمار واقعی ثبت‌شده، کاربران و وضعیت Kill Switch'},
    {cmd: '/users', desc: 'نمایش کاربران و حجم مصرف ثبت‌شده'},
    {cmd: '/toggle <name>', desc: 'فعال یا غیرفعال‌کردن کاربر از راه دور'},
  ];

  return (
    <div className="space-y-6">
      {/* Fail-Safe Non-Locking Banner */}
      <div className="neon-panel-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-500/30">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="text-xs font-bold text-white">
              {enabled && bot?.botTokenSet ? t.bot.statusActive : t.bot.statusStandby}
            </div>
            <p className="text-xs text-slate-200/80 leading-relaxed">{t.bot.failSafeBanner}</p>
          </div>
        </div>
        <span className="text-xs font-mono text-slate-200 shrink-0" dir="ltr">
          {bot?.botTokenSet ? `Token: ${bot.botTokenPreview}` : 'ربات هنوز به توکن واقعی متصل نشده'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Per-Panel Bot Configuration Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 neon-panel-surface rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-start gap-3 border-b border-slate-500/20 pb-4">
            <Bot className="w-5 h-5 text-[#ff234b] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-white">🤖 ربات رسمی POMP NET MOHAMMAD</h2>
              <p className="text-xs text-slate-300/75 mt-0.5">مدیریت ربات اختصاصی مجموعه؛ ساخت کانفیگ، ارسال اشتراک و اعلان‌های پنل از طریق وب‌هوک امن تلگرام.</p>
            </div>
          </div>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#0a0614] border border-slate-500/25 cursor-pointer">
            <span className="text-xs font-semibold text-slate-100">{t.bot.enableLabel}</span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#ff234b]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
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
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#090512] border border-slate-500/30 text-xs font-mono text-white focus:outline-none focus:border-slate-400"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300/70 hover:text-white"
                  aria-label="Toggle bot token visibility"
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-300/65 mt-1">{t.bot.tokenHint}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-200/85 mb-1.5">
                {t.bot.adminIdsLabel}
              </label>
              <input
                type="text"
                dir="ltr"
                value={adminChatId}
                onChange={(e) => setAdminChatId(e.target.value)}
                placeholder="123456789, 987654321"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-slate-500/30 text-xs font-mono text-white focus:outline-none focus:border-slate-400"
              />
              <p className="text-[11px] text-slate-300/65 mt-1">{t.bot.adminIdsHint}</p>
            </div>
          </div>

          {/* Self-Service Config Builder Toggle */}
          <div className="rounded-xl bg-[#0a0614] border border-slate-500/20 p-4 space-y-4">
            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                  {t.bot.publicModeLabel}
                </div>
                <p className="text-[11px] text-slate-300/70 mt-0.5 leading-relaxed">
                  {t.bot.publicModeDesc}
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowPublicConfigCreation}
                onChange={(e) => setAllowPublicConfigCreation(e.target.checked)}
                className="mt-1 w-4 h-4 accent-slate-500 shrink-0"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-500/15">
              <div>
                <label className="block text-xs text-slate-200/80 mb-1">
                  {t.bot.trialQuotaLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  dir="ltr"
                  value={trialQuotaGb}
                  onChange={(e) => setTrialQuotaGb(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#090512] border border-slate-500/30 text-xs font-mono text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-200/80 mb-1">
                  {t.bot.trialDaysLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  dir="ltr"
                  value={trialDays}
                  onChange={(e) => setTrialDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#090512] border border-slate-500/30 text-xs font-mono text-white tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#0a0614] border border-slate-500/20 cursor-pointer">
              <span className="text-xs text-slate-100">{t.bot.notifyLogins}</span>
              <input
                type="checkbox"
                checked={notifyLogins}
                onChange={(e) => setNotifyLogins(e.target.checked)}
                className="w-4 h-4 accent-slate-500"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#0a0614] border border-slate-500/20 cursor-pointer">
              <span className="text-xs text-slate-100">{t.bot.notifyNewClients}</span>
              <input
                type="checkbox"
                checked={notifyNewClients}
                onChange={(e) => setNotifyNewClients(e.target.checked)}
                className="w-4 h-4 accent-slate-500"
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

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={testing}
              onClick={handleTest}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0a0614] hover:bg-slate-900/40 border border-slate-500/30 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              {testing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5 text-[#ff234b]" />
              )}
              {t.bot.testBtn}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-slate-600 to-[#ff234b] hover:brightness-110 text-white text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
              {t.bot.saveBtn}
            </button>
          </div>
        </form>

        {/* Webhook Info & Interactive Config Generator Commands */}
        <div className="lg:col-span-5 space-y-6">
          <div className="neon-panel-surface rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">{t.bot.webhookTitle}</span>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-600/30 hover:bg-slate-600 text-xs font-semibold text-slate-100 transition-colors cursor-pointer"
              >
                {copiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedWebhook ? t.nodes.copied : 'Copy URL'}
              </button>
            </div>
            <pre
              dir="ltr"
              className="p-3.5 rounded-xl bg-[#07040e] border border-slate-500/20 text-[11px] font-mono text-slate-200 overflow-x-auto"
            >
              {webhookPath}
            </pre>
          </div>

          <div className="neon-panel-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-500/20 pb-3">
              <Terminal className="w-4 h-4 text-[#ff234b]" />
              <div>
                <h3 className="text-sm font-bold text-white">{t.bot.commandsTitle}</h3>
                <p className="text-xs text-slate-300/70">{t.bot.commandsSub}</p>
              </div>
            </div>

            <div className="divide-y divide-slate-500/15">
              {botCommands.map((item) => (
                <div key={item.cmd} className="py-2.5 space-y-0.5">
                  <code dir="ltr" className="block text-xs font-mono font-bold text-[#ff4d6d]">
                    {item.cmd}
                  </code>
                  <p className="text-[11px] text-slate-200/75 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
