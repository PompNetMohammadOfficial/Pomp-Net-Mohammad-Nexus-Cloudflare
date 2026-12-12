import React from 'react';
import {ArrowUpRight, Github, HeartHandshake, Send, Users} from 'lucide-react';
import {motion} from 'motion/react';
import type {Translations} from '../i18n/translations.ts';
import type {PublicBrandInfo} from '../types/panel.ts';
import {telegramUrl} from '../utils/format.ts';

interface CommunityDockProps {
  brand: Pick<
    PublicBrandInfo,
    'telegramChannel' | 'telegramGroup' | 'telegramSupport' | 'githubUrl'
  >;
  t: Translations;
}

export const CommunityDock: React.FC<CommunityDockProps> = ({brand, t}) => {
  const githubHandle = brand.githubUrl
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\/+$/, '');

  const items = [
    {
      id: 'channel',
      href: telegramUrl(brand.telegramChannel),
      title: t.dock.channelTitle,
      desc: t.dock.channelDesc,
      handle: brand.telegramChannel,
      icon: Send,
      accent: 'from-purple-600/25 via-fuchsia-600/10 to-transparent border-purple-500/35 hover:border-purple-400',
      iconWrap: 'bg-purple-500/20 text-purple-300 border-purple-400/30',
      handleColor: 'text-purple-200',
    },
    {
      id: 'group',
      href: telegramUrl(brand.telegramGroup),
      title: t.dock.groupTitle,
      desc: t.dock.groupDesc,
      handle: brand.telegramGroup,
      icon: Users,
      accent: 'from-violet-600/25 via-indigo-600/10 to-transparent border-violet-500/35 hover:border-violet-400',
      iconWrap: 'bg-violet-500/20 text-violet-300 border-violet-400/30',
      handleColor: 'text-violet-200',
    },
    {
      id: 'support',
      href: telegramUrl(brand.telegramSupport),
      title: t.dock.supportTitle,
      desc: t.dock.supportDesc,
      handle: brand.telegramSupport,
      icon: HeartHandshake,
      accent: 'from-[#ff234b]/25 via-rose-600/10 to-transparent border-[#ff234b]/40 hover:border-[#ff4769]',
      iconWrap: 'bg-[#ff234b]/20 text-[#ff4769] border-[#ff234b]/35',
      handleColor: 'text-rose-200',
    },
    {
      id: 'github',
      href: brand.githubUrl,
      title: t.dock.githubTitle,
      desc: t.dock.githubDesc,
      handle: githubHandle || 'GitHub',
      icon: Github,
      accent: 'from-fuchsia-600/20 via-purple-900/15 to-transparent border-fuchsia-500/30 hover:border-fuchsia-400',
      iconWrap: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/30',
      handleColor: 'text-fuchsia-200',
    },
  ];

  return (
    <section
      aria-label={t.dock.title}
      className="mt-8 neon-panel-surface rounded-2xl p-5 sm:p-6 border border-purple-500/25 relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 right-1/4 w-72 h-40 bg-purple-600/15 blur-3xl rounded-full"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 left-1/4 w-72 h-40 bg-[#ff234b]/10 blur-3xl rounded-full"
      />

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-purple-500/20">
        <div>
          <h3 className="text-sm font-bold text-white">{t.dock.title}</h3>
          <p className="text-xs text-purple-300/75 mt-0.5">{t.dock.subtitle}</p>
        </div>
        <span className="text-[11px] font-semibold text-[#ff4769] shrink-0">
          {t.teamBanner.badge}
        </span>
      </div>

      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <motion.a
              key={item.id}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              whileHover={{y: -4, scale: 1.015}}
              whileTap={{scale: 0.99}}
              transition={{type: 'spring', stiffness: 360, damping: 24}}
              className={`group rounded-2xl bg-gradient-to-br ${item.accent} bg-[#0a0615]/90 border p-4 flex flex-col justify-between gap-3 transition-shadow hover:shadow-[0_12px_32px_rgba(147,51,234,0.22)]`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${item.iconWrap}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-purple-300/80 group-hover:text-white transition-colors">
                  {t.dock.openAction}
                  <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>

              <div>
                <div className="text-sm font-bold text-white">{item.title}</div>
                <p className="text-[11px] text-purple-200/70 mt-1 leading-relaxed">
                  {item.desc}
                </p>
              </div>

              <div
                dir="ltr"
                className={`text-xs font-mono font-semibold truncate pt-2 border-t border-purple-500/15 ${item.handleColor}`}
              >
                {item.handle}
              </div>
            </motion.a>
          );
        })}
      </div>
    </section>
  );
};
