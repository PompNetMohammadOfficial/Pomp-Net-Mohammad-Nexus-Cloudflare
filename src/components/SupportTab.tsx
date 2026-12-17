import React, {useState} from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Github,
  Globe,
  HeartHandshake,
  LifeBuoy,
  Send,
  ShieldCheck,
  Sliders,
  Users,
  Wrench,
} from 'lucide-react';
import type {PanelLang, Translations} from '../i18n/translations.ts';
import type {PanelSettings} from '../types/panel.ts';
import {copyText, telegramUrl} from '../utils/format.ts';

interface SupportTabProps {
  settings: PanelSettings;
  lang: PanelLang;
  t: Translations;
  onNavigateTab: (tab: 'nodes' | 'tuning' | 'clients' | 'cloudflare') => void;
}

export const SupportTab: React.FC<SupportTabProps> = ({
  settings,
  lang,
  t,
  onNavigateTab,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const isFa = lang === 'fa';

  const handleCopy = async (id: string, value: string) => {
    const ok = await copyText(value);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const githubHandle = settings.githubUrl
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\/+$/, '');

  const channels = [
    {
      id: 'support',
      title: t.dock.supportTitle,
      desc: t.dock.supportDesc,
      handle: settings.telegramSupport,
      href: telegramUrl(settings.telegramSupport),
      icon: HeartHandshake,
      accent: 'border-amber-400/60 hover:border-amber-300',
      badge: isFa ? 'پاسخگویی اولویت‌دار' : 'Priority Desk',
    },
    {
      id: 'channel',
      title: t.dock.channelTitle,
      desc: t.dock.channelDesc,
      handle: settings.telegramChannel,
      href: telegramUrl(settings.telegramChannel),
      icon: Send,
      accent: 'border-sky-400/55 hover:border-sky-300',
      badge: isFa ? 'آپدیت و IP تمیز' : 'Official Updates',
    },
    {
      id: 'group',
      title: t.dock.groupTitle,
      desc: t.dock.groupDesc,
      handle: settings.telegramGroup,
      href: telegramUrl(settings.telegramGroup),
      icon: Users,
      accent: 'border-cyan-400/55 hover:border-cyan-300',
      badge: isFa ? 'انجمن کاربران' : 'Community Chat',
    },
    {
      id: 'github',
      title: t.dock.githubTitle,
      desc: t.dock.githubDesc,
      handle: githubHandle || 'PompNetMohammadOfficial',
      href: settings.githubUrl,
      icon: Github,
      accent: 'border-orange-400/55 hover:border-orange-300',
      badge: 'Open Source',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Hero Header */}
      <section className="neon-panel-hero rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/25 border border-amber-400/65 flex items-center justify-center shrink-0">
            <LifeBuoy className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-white">{t.dock.title}</h2>
            <p className="text-xs text-sky-50/95 mt-1 leading-relaxed">{t.dock.subtitle}</p>
          </div>
        </div>

        <a
          href={`https://t.me/proxy?server=${encodeURIComponent(settings.serverHost)}&port=443&secret=ee${'0'.repeat(30)}1`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:brightness-110 text-white text-xs font-bold shadow-[0_6px_18px_rgba(14,165,233,0.35)] border border-sky-300/50 transition-all whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{isFa ? 'اتصال سریع پروکسی تلگرام' : 'Connect Telegram Proxy'}</span>
        </a>
      </section>

      {/* Official Channels & Support Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {channels.map((item) => {
          const Icon = item.icon;
          const isCopied = copiedId === item.id;
          return (
            <div
              key={item.id}
              className={`neon-panel-surface rounded-2xl p-4 flex flex-col justify-between gap-3.5 border ${item.accent} transition-colors`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#030614]/50 border border-white/35 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white">{item.title}</h3>
                    <p className="text-xs text-sky-50/90 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-amber-200 whitespace-nowrap shrink-0">
                  {item.badge}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/20">
                <code dir="ltr" className="text-xs font-mono text-sky-100 truncate">
                  {item.handle}
                </code>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.handle)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#030614]/50 hover:bg-white/15 border border-white/35 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-300" />
                        <span className="text-emerald-300">{isFa ? 'کپی شد' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-amber-300" />
                        <span>{isFa ? 'کپی' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-[11px] font-bold transition-all whitespace-nowrap"
                  >
                    <span>{t.dock.openAction}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Troubleshooting & Quick Tools */}
      <section className="neon-panel-surface rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <Wrench className="w-4 h-4 text-amber-300 shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-white">
              {isFa ? 'راهنمای سریع رفع اختلال و بهینه‌سازی اتصال' : 'Quick Diagnostics & Optimization Guide'}
            </h3>
            <p className="text-xs text-sky-50/90">
              {isFa
                ? 'چند اقدام فوری برای زمانی که روی اپراتور خاصی افت سرعت یا قطع اتصال مشاهده می‌کنید'
                : 'Fast actions whenever a carrier throttles TLS or edge endpoints'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[#030614]/45 border border-white/25 p-3.5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-200">
              <Globe className="w-4 h-4 text-sky-300 shrink-0" />
              <span>{isFa ? '۱. اسکن آی‌پی تمیز' : '1. Scan Clean Cloudflare IPs'}</span>
            </div>
            <p className="text-sky-50/90 leading-relaxed">
              {isFa
                ? 'از اسکنر زنده پنل استفاده کنید تا کم‌تأخیرترین IP کلودفلر برای اینترنت فعلی شما شناسایی و به همه اشتراک‌ها اضافه شود.'
                : 'Run the built-in latency radar to test live Cloudflare edge IPs on your ISP and add the fastest nodes.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('nodes')}
              className="text-[11px] font-bold text-amber-300 hover:text-white transition-colors cursor-pointer"
            >
              {isFa ? 'ورود به اسکنر نودها ←' : 'Open Node Scanner →'}
            </button>
          </div>

          <div className="rounded-xl bg-[#030614]/45 border border-white/25 p-3.5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-200">
              <Sliders className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{isFa ? '۲. تنظیم TLS Fragment و 0-RTT' : '2. Tune Fragment & 0-RTT'}</span>
            </div>
            <p className="text-sky-50/90 leading-relaxed">
              {isFa
                ? 'برای شبکه‌های دارای DPI شدید، پروفایل «ضد فیلتر و ضد بن پیشرفته» را در بخش فرگمنت فعال کرده و فینگرپرینت را روی Chrome یا Randomized بگذارید.'
                : 'Enable TLS Fragment packets and 0-RTT WebSocket early data or switch to the Anti-Ban Pro preset.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('tuning')}
              className="text-[11px] font-bold text-sky-300 hover:text-white transition-colors cursor-pointer"
            >
              {isFa ? 'تنظیمات فرگمنت و مسیریابی ←' : 'Open Fragment Tuning →'}
            </button>
          </div>

          <div className="rounded-xl bg-[#030614]/45 border border-white/25 p-3.5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-200">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{isFa ? '۳. همگام‌سازی و آپدیت اشتراک' : '3. Refresh Client Subscription'}</span>
            </div>
            <p className="text-sky-50/90 leading-relaxed">
              {isFa
                ? 'در اپلیکیشن‌های v2rayNG، Hiddify، Clash Meta یا sing-box گزینه Update Subscription را بزنید تا نودهای تازه با نام پمپ نت محمد دریافت شوند.'
                : 'Refresh subscriptions in v2rayNG, Hiddify, Clash Meta, or sing-box to sync updated endpoints immediately.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('clients')}
              className="text-[11px] font-bold text-emerald-300 hover:text-white transition-colors cursor-pointer"
            >
              {isFa ? 'مدیریت اشتراک کاربران ←' : 'Manage Subscriptions →'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
