import React, {useMemo, useState} from 'react';
import {Check, Copy, Download, FileText, Github, Send} from 'lucide-react';
import type {PanelSettings} from '../types/panel.ts';
import {buildPompNetReadme} from '../data/readmeTemplate.ts';
import {copyText, telegramUrl} from '../utils/format.ts';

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
