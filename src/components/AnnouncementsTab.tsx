import React, {useState} from 'react';
import {
  Check,
  CloudLightning,
  Edit3,
  Flame,
  Globe,
  Layers,
  Megaphone,
  Rocket,
  Save,
  Shield,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import type {PanelLang} from '../i18n/translations.ts';
import type {PanelSettings} from '../types/panel.ts';

interface AnnouncementsTabProps {
  settings: PanelSettings;
  lang: PanelLang;
  onSaveAnnouncement: (payload: Partial<PanelSettings>) => Promise<void>;
  onNavigateTab: (tab: 'clients' | 'nodes' | 'tuning' | 'cloudflare' | 'support') => void;
}

export const AnnouncementsTab: React.FC<AnnouncementsTabProps> = ({
  settings,
  lang,
  onSaveAnnouncement,
  onNavigateTab,
}) => {
  const isFa = lang === 'fa';
  const defaultTitle = isFa
    ? 'اطلاعیه رسمی تیم پمپ نت محمد · نسل جدید تونل لبه کلودفلر فعال شد'
    : 'Official Pomp Net Mohammad Notice · Crystal Edge VLESS + Trojan Core Live';
  const defaultBody = isFa
    ? 'نسخه جدید پنل اختصاصی پمپ نت محمد با هسته دوگانه VLESS + Trojan، شتاب‌دهنده 0-RTT WebSocket، اسکنر زنده آی‌پی تمیز کلودفلر، لینک اشتراک پیشرفته (/sub) و پشتیبانی کامل از ربات تلگرام و دیپلوی مستقیم روی کلودفلر اکنون آماده بهره‌برداری است. برای بهترین پایداری، اشتراک کاربران را در v2rayNG یا Hiddify بروزرسانی کنید.'
    : 'The upgraded Pomp Net Mohammad Edge Panel is now live with dual VLESS + Trojan tunneling, 0-RTT WebSocket early data, real-time clean IP scanning, crystal subscription portals (/sub), Telegram Bot automation, and 1-click Cloudflare Workers deployment.';

  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(settings.announcementTitle || defaultTitle);
  const [draftBody, setDraftBody] = useState(settings.announcementBody || defaultBody);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const activeTitle = settings.announcementTitle?.trim() || defaultTitle;
  const activeBody = settings.announcementBody?.trim() || defaultBody;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveAnnouncement({
        announcementTitle: draftTitle.trim() || defaultTitle,
        announcementBody: draftBody.trim() || defaultBody,
        announcementUpdatedAt: new Date().toISOString(),
      });
      setEditing(false);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const pillars = isFa
    ? [
        {
          icon: CloudLightning,
          title: 'هسته تمام‌لبه‌ای بدون نیاز به سرور مجازی (Zero-VPS)',
          text: 'اجرای کامل پنل و تونل‌ها روی شبکه جهانی Cloudflare Workers با سوکت‌های بومی و ذخیره‌سازی ابری KV / D1؛ بدون هزینه سنگین سرور و بدون نگرانی از سوختن آی‌پی دیتاسنتر.',
        },
        {
          icon: Shield,
          title: 'دو پروتکل هم‌زمان VLESS + Trojan با سپر TLS Fragment',
          text: 'پشتیبانی یکپارچه از WebSocket، gRPC و xHTTP به همراه تزریق خودکار Fragment و فینگرپرینت uTLS کروم و سافاری برای عبور پایدار از محدودیت‌های شدید و فیلترینگ هوشمند.',
        },
        {
          icon: Zap,
          title: 'شتاب‌دهنده 0-RTT و چرخش هوشمند ProxyIP',
          text: 'استفاده از Early Data (ed=2560) برای حذف تأخیر دست‌تکان اولیه، انتخاب ناحیه خروجی دلخواه و استخر چرخش خودکار ProxyIP جهت پایداری در اوج ترافیک.',
        },
        {
          icon: Sparkles,
          title: 'اشتراک پیشرفته و یکپارچه برای همه کلاینت‌ها',
          text: 'خروجی هوشمند /sub با تشخیص خودکار v2rayNG، Hiddify، Clash Meta، sing-box و Xray JSON به‌همراه برچسب اختصاصی 💎 Pomp Net Mohammad ⚡ و QR کد فوری.',
        },
      ]
    : [
        {
          icon: CloudLightning,
          title: '100% Zero-VPS Cloudflare Edge Architecture',
          text: 'Runs the entire control plane and proxy transport directly inside Cloudflare Workers with native sockets and KV/D1 persistence—eliminating expensive VPS overhead.',
        },
        {
          icon: Shield,
          title: 'Dual VLESS + Trojan Core with TLS Fragment Shield',
          text: 'Supports WebSocket, gRPC, and xHTTP transports paired with automatic TLS Fragment injection and uTLS browser fingerprints to bypass aggressive DPI throttling.',
        },
        {
          icon: Zap,
          title: '0-RTT Early Data & Auto-Failover ProxyIP Pool',
          text: 'WebSocket 0-RTT handshakes slash connection latency, while multi-region egress hints and automatic ProxyIP rotation keep sessions rock-solid under heavy load.',
        },
        {
          icon: Sparkles,
          title: 'Universal Crystal Subscription Portal (/sub)',
          text: 'Single-link smart formatting for v2rayNG, Hiddify, Clash Meta, sing-box, and vJSON with branded 💎 Pomp Net Mohammad ⚡ node remarks and instant QR pairing.',
        },
      ];

  return (
    <div className="space-y-4">
      {/* Live Pinned Team Announcement Card */}
      <section className="neon-panel-hero rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/25 border border-amber-400/70 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                {isFa ? 'اطلاعیه ویژه و پین‌شده مدیریت' : 'Pinned System Announcement'}
              </div>
              <h2 className="text-sm sm:text-base font-extrabold text-white">{activeTitle}</h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {savedFlag && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                <Check className="w-3.5 h-3.5" />
                {isFa ? 'منتشر شد' : 'Published'}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setDraftTitle(activeTitle);
                setDraftBody(activeBody);
                setEditing((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#030614]/45 hover:bg-white/15 border border-white/40 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5 text-amber-300" />
              <span>{editing ? (isFa ? 'بستن ویرایش' : 'Cancel') : isFa ? 'ویرایش اطلاعیه' : 'Edit Notice'}</span>
            </button>
          </div>
        </div>

        {editing ? (
          <form onSubmit={handleSave} className="space-y-3 pt-2 border-t border-white/25">
            <div>
              <label className="block text-xs font-semibold text-amber-200 mb-1">
                {isFa ? 'تیتر اطلاعیه' : 'Announcement Headline'}
              </label>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-[#030614]/50 border border-white/40 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-amber-200 mb-1">
                {isFa ? 'متن اطلاعیه' : 'Announcement Message'}
              </label>
              <textarea
                rows={3}
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-[#030614]/50 border border-white/40 text-xs text-white leading-relaxed focus:outline-none focus:border-amber-400"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs font-bold shadow cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? (isFa ? 'در حال ذخیره...' : 'Saving...') : isFa ? 'انتشار اطلاعیه جدید' : 'Publish Notice'}</span>
              </button>
            </div>
          </form>
        ) : (
          <p className="text-xs sm:text-[13px] text-sky-50 leading-relaxed pt-1">{activeBody}</p>
        )}
      </section>

      {/* Luxury Editorial Showcase Article about Pomp Net Mohammad */}
      <article className="neon-panel-surface rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-white/25 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200 font-bold">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-300" />
              <span>{isFa ? 'مقاله معرفی و بیانیه مهندسی سیستم' : 'Editorial Architecture Showcase'}</span>
            </span>
            <span dir="ltr" className="font-mono text-sky-200">
              POMP NET MOHAMMAD · EDITION 2026
            </span>
          </div>

          <h1 className="text-lg sm:text-2xl font-extrabold text-white leading-snug">
            {isFa
              ? 'پمپ نت محمد؛ جایی که سرعت لبه کلودفلر، امنیت کریستالی و آزادی اینترنت به هم می‌رسند'
              : 'Pomp Net Mohammad: Where Cloudflare Edge Speed, Crystal Precision & Open Internet Converge'}
          </h1>

          <p className="text-xs sm:text-[13.5px] text-sky-50 leading-7">
            {isFa
              ? 'در دنیای امروز که محدودیت‌های هوشمند و فیلترینگ عمیق بسته‌های شبکه (DPI) دسترسی پایدار به اینترنت آزاد را دشوار کرده‌اند، پمپ نت محمد با هدف ساخت یک زیرساخت سبک، هوشمند و شکست‌ناپذیر متولد شد. این پنل برخلاف سامانه‌های سنتی وابسته به سرورهای پرهزینه و آسیب‌پذیر، تمام قدرت مدیریت اشتراک، تونل‌زنی دوپروتکله و توزیع ترافیک را مستقیماً به قلب لبه جهانی کلودفلر منتقل می‌کند تا کاربران همیشه سریع‌ترین، تمیزترین و پایدارترین مسیر اتصال را تجربه کنند.'
              : 'Built to thrive where legacy single-origin servers get throttled or blocked, Pomp Net Mohammad delivers a resilient, ultra-fast control plane directly at the Cloudflare global edge. By uniting dual VLESS + Trojan tunneling, TLS Fragmentation, automated clean-IP radar, and universal client subscriptions into one crystal-clear interface, administrators and end users experience effortless speed without expensive VPS infrastructure.'}
          </p>
        </div>

        {/* 4 Core Architectural Pillars */}
        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-xl bg-[#030614]/45 border border-white/30 p-4 space-y-2"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/55 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-amber-300" />
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-white">{pillar.title}</h3>
                </div>
                <p className="text-xs text-sky-50/90 leading-relaxed">{pillar.text}</p>
              </div>
            );
          })}
        </div>

        {/* Structured Technical Matrix & Editorial Closing */}
        <div className="px-5 sm:px-6 pb-6 space-y-4">
          <div className="rounded-xl bg-[#030614]/45 border border-white/30 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/20 flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-300" />
              <h3 className="text-xs font-bold text-amber-200">
                {isFa ? 'مشخصات کلیدی و استانداردهای پشتیبانی‌شده در پنل' : 'Core Capabilities & Supported Protocol Matrix'}
              </h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/15 text-xs">
              <div className="p-3.5">
                <div className="text-[11px] text-amber-200 font-semibold">{isFa ? 'پروتکل‌های هسته' : 'Core Protocols'}</div>
                <div className="text-sm font-extrabold text-white mt-1 font-mono">VLESS + Trojan</div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-amber-200 font-semibold">{isFa ? 'انتقال و شتاب' : 'Transports'}</div>
                <div className="text-sm font-extrabold text-white mt-1 font-mono">WS 0-RTT / gRPC</div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-amber-200 font-semibold">{isFa ? 'خروجی کلاینت‌ها' : 'Client Formats'}</div>
                <div className="text-sm font-extrabold text-white mt-1 font-mono">v2ray / Clash / SB</div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-amber-200 font-semibold">{isFa ? 'دیتابیس کلودفلر' : 'Edge Storage'}</div>
                <div className="text-sm font-extrabold text-white mt-1 font-mono">KV + D1 Hybrid</div>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="text-xs text-sky-100 leading-relaxed">
              {isFa
                ? 'طراحی و توسعه اختصاصی توسط تیم مهندسی پمپ نت محمد — همواره به‌روز، سریع و همراه شما.'
                : 'Crafted by the Pomp Net Mohammad Engineering Team — continuously refined for speed and resilience.'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('clients')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#030614]/50 hover:bg-white/15 border border-white/40 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5 text-sky-300" />
                <span>{isFa ? 'ساخت کاربر و اشتراک' : 'Create Client'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('nodes')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#030614]/50 hover:bg-white/15 border border-white/40 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 text-amber-300" />
                <span>{isFa ? 'اسکنر آی‌پی تمیز' : 'Scan Clean IPs'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('cloudflare')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-bold shadow cursor-pointer whitespace-nowrap"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>{isFa ? 'دیپلوی روی کلودفلر' : 'Deploy to Cloudflare'}</span>
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
};
