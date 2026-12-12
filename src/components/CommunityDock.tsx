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
      title: t.login.channel,
      handle: brand.telegramChannel,
      icon: Send,
      glow: 'hover:border-purple-400/60 hover:shadow-[0_6px_22px_rgba(168,85,247,0.28)]',
      iconTone: 'text-purple-300 bg-purple-500/15 border-purple-400/25',
      handleTone: 'text-purple-200/90',
    },
    {
      id: 'group',
      href: telegramUrl(brand.telegramGroup),
      title: t.login.group,
      handle: brand.telegramGroup,
      icon: Users,
      glow: 'hover:border-violet-400/60 hover:shadow-[0_6px_22px_rgba(139,92,246,0.28)]',
      iconTone: 'text-violet-300 bg-violet-500/15 border-violet-400/25',
      handleTone: 'text-violet-200/90',
    },
    {
      id: 'support',
      href: telegramUrl(brand.telegramSupport),
      title: t.login.support,
      handle: brand.telegramSupport,
      icon: HeartHandshake,
      glow: 'border-[#ff234b]/30 hover:border-[#ff4769]/80 hover:shadow-[0_6px_22px_rgba(255,35,75,0.3)]',
      iconTone: 'text-[#ff4769] bg-[#ff234b]/15 border-[#ff234b]/30',
      handleTone: 'text-rose-200/95',
    },
    {
      id: 'github',
      href: brand.githubUrl,
      title: t.login.github,
      handle: githubHandle ? `@${githubHandle.slice(0, 12)}` : 'GitHub',
      icon: Github,
      glow: 'hover:border-fuchsia-400/60 hover:shadow-[0_6px_22px_rgba(217,70,239,0.26)]',
      iconTone: 'text-fuchsia-300 bg-fuchsia-500/15 border-fuchsia-400/25',
      handleTone: 'text-fuchsia-200/90',
    },
  ];

  return (
    <nav
      aria-label={t.dock.title}
      className="mt-7 rounded-2xl neon-panel-surface p-2"
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <motion.a
              key={item.id}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              whileHover={{y: -2}}
              whileTap={{scale: 0.98}}
              transition={{duration: 0.14}}
              className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#0e071d]/90 border border-purple-500/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-all min-w-0 ${item.glow}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${item.iconTone}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-bold text-white truncate">
                    {item.title}
                  </div>
                  <div
                    dir="ltr"
                    className={`text-[10px] sm:text-[11px] font-mono truncate ${item.handleTone}`}
                  >
                    {item.handle}
                  </div>
                </div>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-purple-300/50 group-hover:text-white shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </motion.a>
          );
        })}
      </div>
    </nav>
  );
};
