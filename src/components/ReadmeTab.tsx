import React, {useMemo, useState} from 'react';
import {Check, Copy, Download, FileText, Github, Send} from 'lucide-react';
import type {PanelSettings} from '../types/panel.ts';
import {copyText, telegramUrl} from '../utils/format.ts';

export function buildPompNetReadme(settings?: PanelSettings): string {
  const repoUrl =
    settings?.githubUrl || 'https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare';
  const tgChannel = settings?.telegramChannel || '@pompnet';
  const tgGroup = settings?.telegramGroup || '@pompnett';
  const tgSupport = settings?.telegramSupport || '@NovaTunneli';

  return `<div align="center">

<!-- Animated Neon Purple & Red Heartbeat Header -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:06030d,40:581c87,75:9333ea,100:ff234b&height=225&section=header&text=Pomp%20Net%20Mohammad&fontSize=46&fontColor=ffffff&fontAlignY=37&desc=Cloudflare%20Edge%20VLESS%20%2B%20Trojan%20Panel%20%E2%9D%A4%EF%B8%8F%20Professional%20%2B%20Nova%20Architecture&descAlignY=61&descSize=16&animation=fadeIn" alt="Pomp Net Mohammad Banner" width="100%" />

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Outfit&weight=700&size=22&duration=3000&pause=900&color=D8B4FE&center=true&vCenter=true&width=720&lines=Pomp+Net+Mohammad+%E2%9D%A4%EF%B8%8F+Professional+%2B+POMP NET MOHAMMAD+Supreme+Edge+Panel;Real+Dual+VLESS+%2B+Trojan+Proxy+on+Cloudflare+Workers;Clean+IP+Radar+Pro+%7C+Single-File+_worker.js+%7C+Fail-Safe+Bot;Universal+%2Fsub+for+v2rayNG+%7C+Hiddify+%7C+Clash+Meta+%7C+sing-box" alt="Typing SVG" />
</p>

<p align="center">
  <a href="https://deploy.workers.cloudflare.com/?url=${encodeURIComponent(repoUrl)}">
    <img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare Workers" />
  </a>
</p>

<!-- Official Community & Repository Badges -->
<p align="center">
  <a href="https://t.me/${tgChannel.replace('@', '')}">
    <img src="https://img.shields.io/badge/Telegram%20Channel-${encodeURIComponent(tgChannel)}-9333EA?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Channel" />
  </a>
  <a href="https://t.me/${tgGroup.replace('@', '')}">
    <img src="https://img.shields.io/badge/Telegram%20Group-${encodeURIComponent(tgGroup)}-7E22CE?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Group" />
  </a>
  <a href="https://t.me/${tgSupport.replace('@', '')}">
    <img src="https://img.shields.io/badge/Admin%20Support-${encodeURIComponent(tgSupport)}-FF234B?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Support" />
  </a>
  <a href="${repoUrl}">
    <img src="https://img.shields.io/badge/GitHub-Source%20Code-140A26?style=for-the-badge&logo=github&logoColor=D8B4FE" alt="GitHub Repository" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Edge%20Engine-Cloudflare%20Workers%20(%20cloudflare%3Asockets%20)-a855f7?style=flat-square" alt="Cloudflare Workers" />
  <img src="https://img.shields.io/badge/Core%20Protocols-VLESS%20%2B%20Trojan%20%2B%20Fragment%20%2B%20WARP-9333ea?style=flat-square" alt="Protocols" />
  <img src="https://img.shields.io/badge/Storage-D1%20SQLite%20%2B%20KV%20Namespace-7e22ce?style=flat-square" alt="Storage" />
  <img src="https://img.shields.io/badge/Panel%20Mode-Simple%20(Personal)%20%7C%20Advanced%20(Professional)-ec4899?style=flat-square" alt="Panel Mode" />
  <img src="https://img.shields.io/badge/Telegram%20Bot-Isolated%20%26%20Fail--Safe-ff234b?style=flat-square" alt="Telegram Bot" />
</p>

</div>

---

## ❤️ معرفی پنل قدرتمند Pomp Net Mohammad (ترکیب حرفه‌ای + POMP NET MOHAMMAD)

**Pomp Net Mohammad** یک شاهکار مهندسی لبه (**Edge Panel**) با تلفیق کامل بهترین ویژگی‌های **پنل حرفه‌ای (Professional Panel)**، **POMP NET MOHAMMAD** و **Apex** است. این پروژه بدون نیاز به هیچ‌گونه سرور مجازی لینوکسی (کاملاً **Zero-VPS**)، تمامی ترافیک را از طریق شبکه ابری **Cloudflare Workers** و سوکت‌های لبه‌ای \`cloudflare:sockets\` عبور داده و با ذخیره‌سازی ابری هیبریدی **Cloudflare KV** و **D1 SQLite** مدیریت کاربران و کانفیگ‌ها را انجام می‌دهد.

> **کدنویسی‌شده توسط تیم پمپ نت محمد** — طراحی لوکس بنفش نئونی (Obsidian-Violet)، نشان متحرک ضربان قلب سرخ و موج ECG، همراه با اسکنر آی‌پی تمیز لبه‌ای، خروجی مستقل \`_worker.js\` با پنل داخلی تعبیه‌شده، پشتیبان گیت‌هاب و ربات تلگرام کاملاً ایزوله که در صورت قطعی هرگز پنل را مسدود نمی‌کند.
`;
}

interface ReadmeTabProps {
  settings: PanelSettings;
}

export const ReadmeTab: React.FC<ReadmeTabProps> = ({settings}) => {
  const [viewMode, setViewMode] = useState<'preview' | 'markdown'>('preview');
  const [copied, setCopied] = useState(false);

  const readmeContent = useMemo(() => buildPompNetReadme(settings), [settings]);

  const handleCopy = async () => {
    const ok = await copyText(readmeContent);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([readmeContent], {type: 'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'README.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="neon-panel-surface rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-[#ff234b]" />
          <div>
            <h2 className="text-base font-bold text-white">GitHub README.md Studio</h2>
            <p className="text-xs text-purple-300/75">
              Custom Neon Purple & Red Heartbeat README ready for{' '}
              <a
                href={settings.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="underline text-purple-200 hover:text-white"
              >
                {settings.githubUrl}
              </a>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090512] border border-purple-500/20">
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'preview' ? 'bg-purple-600 text-white' : 'text-purple-200/70 hover:text-white'
              }`}
            >
              Styled Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode('markdown')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'markdown' ? 'bg-purple-600 text-white' : 'text-purple-200/70 hover:text-white'
              }`}
            >
              Raw Markdown
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied README' : 'Copy Markdown'}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ff234b]/90 hover:bg-[#ff234b] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download README.md
          </button>
        </div>
      </div>

      {viewMode === 'markdown' ? (
        <div className="neon-panel-surface rounded-2xl overflow-hidden">
          <pre className="p-6 bg-[#07040e] text-xs font-mono text-purple-100/90 overflow-x-auto leading-relaxed whitespace-pre-wrap">
            {readmeContent}
          </pre>
        </div>
      ) : (
        <div className="neon-panel-surface rounded-2xl p-6 sm:p-8 space-y-8">
          {/* Simulated GitHub Hero Banner */}
          <div className="rounded-2xl overflow-hidden border border-purple-500/30 bg-gradient-to-br from-[#120726] via-[#3b0764]/50 to-[#ff234b]/25 p-8 text-center">
            <h1 className="text-3xl sm:text-4xl font-extrabold brand-gradient-text tracking-tight">
              {settings.brandName}
            </h1>
            <p className="mt-2 text-sm text-purple-200/85">
              Next-Gen VLESS & Xray-Core Panel · Cloudflare Edge Edition
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 text-xs">
              <a
                href={telegramUrl(settings.telegramChannel)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-purple-600/80 hover:bg-purple-600 text-white font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Channel {settings.telegramChannel}
              </a>
              <a
                href={telegramUrl(settings.telegramGroup)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-purple-800/80 hover:bg-purple-700 text-white font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Group {settings.telegramGroup}
              </a>
              <a
                href={telegramUrl(settings.telegramSupport)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#ff234b] hover:brightness-110 text-white font-semibold transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                Support {settings.telegramSupport}
              </a>
              <a
                href={settings.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#190e33] border border-purple-400/35 text-purple-100 hover:text-white font-semibold transition-colors"
              >
                <Github className="w-3.5 h-3.5" />
                GitHub Repo
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-base font-bold text-white">Architecture Flow</h3>
              <pre className="p-4 rounded-xl bg-[#07040e] border border-purple-500/20 text-xs font-mono text-purple-200 overflow-x-auto leading-relaxed">
{`[ Client: v2rayNG / Hiddify / Clash ]
                 │  TLS 1.3
                 ▼
     [ Cloudflare Edge Network ]
                 │  WebSocket (${settings.wsPath})
                 ▼
    [ Nginx Reverse Proxy (:$PORT) ]
       ├── /            ► Panel UI
       ├── /sub/:token  ► Sub Engine
       └── ${settings.wsPath} ► Xray :${settings.inboundPort}`}
              </pre>
            </div>

            <div className="space-y-3">
              <h3 className="text-base font-bold text-white">Environment Variables</h3>
              <div className="rounded-xl border border-purple-500/20 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#150c29] text-purple-200/80">
                    <tr>
                      <th className="py-2.5 px-3.5">Variable</th>
                      <th className="py-2.5 px-3.5">Default</th>
                      <th className="py-2.5 px-3.5">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-500/15 font-mono">
                    <tr>
                      <td className="py-2 px-3.5 text-purple-200">ADMIN_USER</td>
                      <td className="py-2 px-3.5 text-white">&lt;first-run-setup&gt;</td>
                      <td className="py-2 px-3.5 font-sans text-purple-300/75">Login user</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3.5 text-purple-200">ADMIN_PASS</td>
                      <td className="py-2 px-3.5 text-white">&lt;first-run-setup&gt;</td>
                      <td className="py-2 px-3.5 font-sans text-purple-300/75">Login pass</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3.5 text-purple-200">SERVER_HOST</td>
                      <td className="py-2 px-3.5 text-white truncate max-w-[140px]">
                        {settings.serverHost}
                      </td>
                      <td className="py-2 px-3.5 font-sans text-purple-300/75">SNI / Host</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3.5 text-purple-200">WS_PATH</td>
                      <td className="py-2 px-3.5 text-white">{settings.wsPath}</td>
                      <td className="py-2 px-3.5 font-sans text-purple-300/75">Xray path</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
