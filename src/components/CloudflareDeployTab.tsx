import React, {useState} from 'react';
import {
  Check,
  CheckCircle2,
  CloudLightning,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  GitBranch,
  Github,
  Globe,
  KeyRound,
  Loader2,
  Rocket,
  Terminal,
} from 'lucide-react';
import {motion} from 'motion/react';
import {CF_EDGE_LOCATIONS} from '../data/cloudflareLocations.ts';
import type {Translations} from '../i18n/translations.ts';
import type {LiveDeployResult, PanelSettings} from '../types/panel.ts';
import {copyText} from '../utils/format.ts';

interface CloudflareDeployTabProps {
  settings: PanelSettings;
  authToken: string;
  t: Translations;
  onSaveHost: (newHost: string) => Promise<void>;
}

const OFFICIAL_GITHUB_REPO =
  'https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare';

export const CloudflareDeployTab: React.FC<CloudflareDeployTabProps> = ({
  settings,
  authToken,
  t,
  onSaveHost,
}) => {
  const [deployMode, setDeployMode] = useState<'cloudflare' | 'github'>('cloudflare');
  const [cfApiToken, setCfApiToken] = useState('');
  const [cfAccountId, setCfAccountId] = useState('');
  const [ghToken, setGhToken] = useState('');
  const [repoName, setRepoName] = useState('pomp-net-mohammad');
  const [workerName, setWorkerName] = useState('pomp-net-mohammad');
  const [deployAdminUser, setDeployAdminUser] = useState('');
  const [deployAdminPass, setDeployAdminPass] = useState('');
  const [deployBotToken, setDeployBotToken] = useState('');
  const [deployBotAdminId, setDeployBotAdminId] = useState(settings.telegramBot?.adminChatId || '');
  const [locationCode, setLocationCode] = useState('FRA');
  const [proxyIp, setProxyIp] = useState(settings.proxyIp || 'cdn.xn--b6gac.eu.org');
  const [wsPath, setWsPath] = useState(settings.wsPath || '/pompnet-ws');
  const [showSecrets, setShowSecrets] = useState(false);

  const [deploying, setDeploying] = useState(false);
  const [deployError, setDeployError] = useState('');
  const [deployResult, setDeployResult] = useState<LiveDeployResult | null>(null);

  const [workerDomain, setWorkerDomain] = useState(settings.serverHost);
  const [kvId, setKvId] = useState('REPLACE_WITH_YOUR_KV_NAMESPACE_ID');
  const [syncingHost, setSyncingHost] = useState(false);
  const [hostSynced, setHostSynced] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Single-File _worker.js Exporter
  const [buildingWorker, setBuildingWorker] = useState(false);
  const [singleWorkerError, setSingleWorkerError] = useState('');
  const [singleWorkerCode, setSingleWorkerCode] = useState('');

  // GitHub Failover Subscription Mirror
  const [mirrorRepo, setMirrorRepo] = useState(
    settings.githubMirror?.repo || 'PompNetMohammadOfficial/pompnet-subs',
  );
  const [mirrorBranch, setMirrorBranch] = useState(settings.githubMirror?.branch || 'main');
  const [mirrorGhToken, setMirrorGhToken] = useState('');
  const [syncingMirror, setSyncingMirror] = useState(false);
  const [mirrorError, setMirrorError] = useState('');
  const [mirrorResults, setMirrorResults] = useState<Array<{clientName: string; rawUrl: string}>>([]);
  const [mirrorSyncedAt, setMirrorSyncedAt] = useState(settings.githubMirror?.lastSyncedAt || '');

  const generatedWrangler = `name = "${workerName || 'pomp-net-mohammad'}"
main = "worker/index.ts"
compatibility_date = "2026-12-01"
compatibility_flags = ["nodejs_compat"]
workers_dev = true

[assets]
directory = "./dist"
binding = "ASSETS"
not_found_handling = "single-page-application"
run_worker_first = ["/api/*", "/sub/*", "${wsPath || settings.wsPath}*"]

[[kv_namespaces]]
binding = "POMPNET_KV"
id = "${deployResult?.kvNamespaceId || kvId.trim() || 'REPLACE_WITH_YOUR_KV_NAMESPACE_ID'}"

[vars]
WS_PATH = "${wsPath || settings.wsPath}"
SERVER_HOST = "${deployResult?.panelUrl.replace(/^https?:\/\//, '') || workerDomain.trim() || settings.serverHost}"
PROXY_IP = "${proxyIp.trim() || 'cdn.xn--b6gac.eu.org'}"`;

  const cliCommands = `npx wrangler login
npx wrangler kv namespace create POMPNET_KV
# Paste the returned id into wrangler.toml, then run:
npm run build
npx wrangler deploy`;

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    }
  };

  const handleSyncHost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workerDomain.trim()) return;
    setSyncingHost(true);
    try {
      await onSaveHost(workerDomain.trim());
      setHostSynced(true);
      setTimeout(() => setHostSynced(false), 2000);
    } finally {
      setSyncingHost(false);
    }
  };

  const handleLiveDeploy = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeployError('');
    setDeployResult(null);
    setDeploying(true);
    try {
      const endpoint = deployMode === 'github' ? '/api/deploy/github' : '/api/deploy/cloudflare';
      const payload =
        deployMode === 'github'
          ? {
              ghToken: ghToken.trim(),
              cfApiToken: cfApiToken.trim(),
              cfAccountId: cfAccountId.trim(),
              repoName: repoName.trim(),
              workerName: workerName.trim(),
              adminUser: deployAdminUser.trim(),
              adminPass: deployAdminPass,
              proxyIp: proxyIp.trim(),
              wsPath: wsPath.trim(),
              telegramBotToken: deployBotToken.trim(),
              telegramAdminId: deployBotAdminId.trim(),
            }
          : {
              cfApiToken: cfApiToken.trim(),
              cfAccountId: cfAccountId.trim(),
              workerName: workerName.trim() || `pompnet-${locationCode.toLowerCase()}`,
              locationCode,
              adminUser: deployAdminUser.trim() || 'ADMIN_tanel9990',
              adminPass: deployAdminPass || 'ADMIN_tanel9990',
              proxyIp: proxyIp.trim(),
              wsPath: wsPath.trim(),
              telegramBotToken: deployBotToken.trim(),
              telegramAdminId: deployBotAdminId.trim(),
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as LiveDeployResult & {error?: string};
      if (!res.ok || !data.ok) {
        setDeployError(data.error || 'Deployment failed');
        return;
      }
      setDeployResult(data);
      if (data.kvNamespaceId) setKvId(data.kvNamespaceId);
      const deployedHost = data.panelUrl.replace(/^https?:\/\//, '');
      setWorkerDomain(deployedHost);
      await onSaveHost(deployedHost);
    } catch {
      setDeployError('Network error while contacting deployment API');
    } finally {
      setDeploying(false);
    }
  };

  const fetchSingleWorker = async (): Promise<string | null> => {
    if (singleWorkerCode) return singleWorkerCode;
    setBuildingWorker(true);
    setSingleWorkerError('');
    try {
      const res = await fetch('/api/deploy/single-worker', {
        credentials: 'include',
        headers: {Authorization: `Bearer ${authToken}`},
      });
      const data = (await res.json()) as {code?: string; error?: string};
      if (!res.ok || !data.code) {
        setSingleWorkerError(data.error || 'Failed to build _worker.js');
        return null;
      }
      setSingleWorkerCode(data.code);
      return data.code;
    } catch {
      setSingleWorkerError('Network error compiling _worker.js');
      return null;
    } finally {
      setBuildingWorker(false);
    }
  };

  const handleDownloadSingleWorker = async () => {
    const code = await fetchSingleWorker();
    if (!code) return;
    const blob = new Blob([code], {type: 'application/javascript;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '_worker.js';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopySingleWorker = async () => {
    const code = await fetchSingleWorker();
    if (!code) return;
    await handleCopy('single-worker', code);
  };

  const handleSyncGithubMirror = async (e: React.FormEvent) => {
    e.preventDefault();
    setMirrorError('');
    setSyncingMirror(true);
    try {
      const tokenToUse = (mirrorGhToken || ghToken).trim();
      const res = await fetch('/api/deploy/github-mirror', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          ghToken: tokenToUse,
          repo: mirrorRepo.trim(),
          branch: mirrorBranch.trim() || 'main',
        }),
      });
      const data = (await res.json()) as {
        mirrors?: Array<{clientName: string; rawUrl: string}>;
        syncedAt?: string;
        error?: string;
      };
      if (!res.ok || !data.mirrors) {
        setMirrorError(data.error || 'Failed to publish GitHub mirror');
        return;
      }
      setMirrorResults(data.mirrors);
      setMirrorSyncedAt(data.syncedAt || new Date().toISOString());
    } catch {
      setMirrorError('Network error publishing GitHub mirror');
    } finally {
      setSyncingMirror(false);
    }
  };

  const ONE_CLICK_DEPLOY_URL_PRIMARY =
    'https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2FPompNetMohammadOfficial%2FPomp-Net-Mohammad-Nexus-Cloudflare';
  const ONE_CLICK_DEPLOY_URL_FORK =
    'https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fuxurx7rh7e7xr73uue73e8%2FPomp-Net-Mohammad-Nexus-Cloudflare';

  return (
    <div className="space-y-6">
      {/* 1-Click Instant Deploy Card for All Users */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-500/40 bg-gradient-to-br from-[#0a1124]/90 via-[#040817]/95 to-[#160b24]/90 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 h-56 w-56 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-start gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/25 to-orange-500/15 shadow-[0_0_24px_rgba(245,158,11,0.35)]">
              <Rocket className="h-6 w-6 text-amber-300 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-amber-300">
                  OFFICIAL 1-CLICK DEPLOY
                </span>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  ۱۰۰٪ بدون سرور و رایگان
                </span>
              </div>
              <h2 className="mt-1.5 text-base sm:text-lg font-black text-white">
                دیپلوی مستقیم و فوری کلودفلر برای همه کاربران
              </h2>
              <p className="mt-1 text-xs text-slate-300/90 leading-relaxed max-w-2xl">
                با کلیک روی دکمه زیر، مخزن پمپ نت محمد مستقیماً روی حساب Cloudflare شما نصب و فعال می‌شود؛ بدون نیاز به داشتن سرور VPS، بدون نیاز به نصب هیچ نرم‌افزاری و با تمام قابلیت‌های تونل لبه VLESS و Trojan.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <a
              href={ONE_CLICK_DEPLOY_URL_PRIMARY}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white text-xs font-black shadow-[0_8px_24px_rgba(245,158,11,0.4)] transition-all cursor-pointer whitespace-nowrap"
            >
              <img
                src="https://deploy.workers.cloudflare.com/button"
                alt="Deploy to Cloudflare Workers"
                className="h-5"
              />
            </a>
            <button
              type="button"
              onClick={() => handleCopy('one-click-primary', ONE_CLICK_DEPLOY_URL_PRIMARY)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-amber-500/30 bg-[#030614]/60 hover:bg-amber-500/15 text-amber-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              {copiedKey === 'one-click-primary' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copiedKey === 'one-click-primary' ? 'کپی شد!' : 'کپی لینک مستقیم'}</span>
            </button>
          </div>
        </div>

        <div className="relative mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-white/10 bg-black/25 p-3">
            <div className="font-bold text-amber-300">🔐 مشخصات ورود اولیه</div>
            <div className="mt-1 text-[11px] text-slate-300 font-mono" dir="ltr">
              ADMIN_tanel9990 / ADMIN_tanel999000
            </div>
            <div className="mt-0.5 text-[10px] text-slate-400">بلافاصله پس از اولین دیپلوی کار می‌کند</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/25 p-3">
            <div className="font-bold text-sky-300">⚡ هسته دوگانه VLESS + Trojan</div>
            <div className="mt-1 text-[11px] text-slate-300">پشتیبانی کامل 0-RTT Early Data و TLS Fragment</div>
            <div className="mt-0.5 text-[10px] text-slate-400">سازگار با تمامی کلاینت‌های v2rayNG و Sing-box و Clash</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/25 p-3">
            <div className="font-bold text-emerald-300">🌐 لینک دیپلوی مخزن جایگزین</div>
            <div className="mt-1 flex items-center justify-between gap-1">
              <span className="truncate text-[11px] text-slate-300">مخزن فورک uxurx7rh7e7xr73uue73e8</span>
              <button
                type="button"
                onClick={() => handleCopy('one-click-fork', ONE_CLICK_DEPLOY_URL_FORK)}
                className="text-[10px] text-amber-400 hover:underline shrink-0"
              >
                کپی لینک
              </button>
            </div>
            <div className="mt-0.5 text-[10px] text-slate-400">برای مواقعی که به فورک مستقل نیاز دارید</div>
          </div>
        </div>
      </div>

      {/* Official Installer Wizard */}
      <div className="neon-panel-surface rounded-2xl p-4 space-y-4 border border-amber-500/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-amber-500/20 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <Globe className="w-5 h-5 text-amber-400" />
              <h2 className="text-base font-bold text-white">Pomp Net Installer Wizard (Cloudflare Workers)</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              راهنمای تعاملی و ابزار خودکار نصب برای مخزن گیت‌هاب پمپ نت محمد روی Cloudflare Workers
            </p>
          </div>
          <a
            href={OFFICIAL_GITHUB_REPO}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/35 text-amber-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Github className="w-4 h-4 text-amber-300" />
            <span>گیت‌هاب رسمی پنل</span>
            <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-[#030614]/44 border border-amber-500/20 p-3.5 space-y-2">
            <div className="flex items-center justify-between font-bold text-amber-300">
              <span>گام ۱: دریافت مخزن</span>
              <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-200 flex items-center justify-center text-[10px]">1</span>
            </div>
            <p className="text-sky-100 text-[11px] leading-relaxed">کلون مخزن پمپ نت محمد از گیت‌هاب رسمی</p>
            <button
              type="button"
              onClick={() => handleCopy('step1', `git clone ${OFFICIAL_GITHUB_REPO}`)}
              className="w-full py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/30 text-sky-200 font-mono text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copiedKey === 'step1' ? 'کپی شد!' : 'کپی دستور Clone'}
            </button>
          </div>

          <div className="rounded-xl bg-[#030614]/44 border border-amber-500/20 p-3.5 space-y-2">
            <div className="flex items-center justify-between font-bold text-amber-300">
              <span>گام ۲: ساخت KV</span>
              <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-200 flex items-center justify-center text-[10px]">2</span>
            </div>
            <p className="text-sky-100 text-[11px] leading-relaxed">ایجاد دیتابیس ابری KV برای ذخیره کاربران</p>
            <button
              type="button"
              onClick={() => handleCopy('step2', 'npx wrangler kv namespace create POMPNET_KV')}
              className="w-full py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/30 text-sky-200 font-mono text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copiedKey === 'step2' ? 'کپی شد!' : 'دستور ساخت KV'}
            </button>
          </div>

          <div className="rounded-xl bg-[#030614]/44 border border-amber-500/20 p-3.5 space-y-2">
            <div className="flex items-center justify-between font-bold text-amber-300">
              <span>گام ۳: تنظیم Wrangler</span>
              <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-200 flex items-center justify-center text-[10px]">3</span>
            </div>
            <p className="text-sky-100 text-[11px] leading-relaxed">تنظیم نام ورکر و شناسه KV در wrangler.toml</p>
            <button
              type="button"
              onClick={() => handleCopy('step3', generatedWrangler)}
              className="w-full py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/30 text-sky-200 font-mono text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copiedKey === 'step3' ? 'کپی شد!' : 'کپی wrangler.toml'}
            </button>
          </div>

          <div className="rounded-xl bg-[#030614]/44 border border-amber-500/20 p-3.5 space-y-2">
            <div className="flex items-center justify-between font-bold text-amber-300">
              <span>گام ۴: دیپلوی نهایی</span>
              <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-200 flex items-center justify-center text-[10px]">4</span>
            </div>
            <p className="text-sky-100 text-[11px] leading-relaxed">کامپایل و انتشار مستقیم روی کلودفلر ورکرز</p>
            <button
              type="button"
              onClick={() => handleCopy('step4', 'npm install && npm run build && npx wrangler deploy')}
              className="w-full py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 text-white font-mono text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copiedKey === 'step4' ? 'کپی شد!' : 'دستورات دیپلوی'}
            </button>
          </div>
        </div>
      </div>

      {/* Live Token Auto-Deployer (Cloudflare & GitHub) */}
      <div className="neon-panel-surface neon-panel-glow rounded-2xl p-4 space-y-5 border border-amber-500/35">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-amber-500/20 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <Rocket className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg font-bold text-white">{t.cloudflare.liveTitle}</h2>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-bold text-emerald-200">
                1-Token Real Deploy
              </span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">
              فقط توکن API کلودفلر خود را وارد کنید (سایر فیلدها اختیاری هستند) تا کل پنل، دیتابیس KV، همه ۱۶ لوکیشن و لینک‌های VLESS/Trojan روی ورکر اختصاصی شما دیپلوی شوند.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-[#030614]/44 border border-amber-500/25 p-1 shrink-0">
            <button
              type="button"
              onClick={() => setDeployMode('cloudflare')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                deployMode === 'cloudflare'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <CloudLightning className="w-3.5 h-3.5" />
              {t.cloudflare.modeDirect}
            </button>
            <button
              type="button"
              onClick={() => setDeployMode('github')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                deployMode === 'github'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Github className="w-3.5 h-3.5" />
              {t.cloudflare.modeGithub}
            </button>
          </div>
        </div>

        <form onSubmit={handleLiveDeploy} className="space-y-4">
          {/* Colorful Glass Selector for All 16 Real Cloudflare Locations */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-amber-100">
              انتخاب از بین تمامی ۱۶ لوکیشن واقعی کلودفلر (تنظیم خودکار ProxyIP و Clean Edge IP):
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CF_EDGE_LOCATIONS.map((loc) => {
                const active = locationCode === loc.code;
                return (
                  <button
                    key={loc.code}
                    type="button"
                    onClick={() => {
                      setLocationCode(loc.code);
                      setProxyIp(loc.proxyIp);
                    }}
                    className={`text-start rounded-xl px-3 py-2 bg-gradient-to-br backdrop-blur-md border transition-all cursor-pointer ${
                      loc.glassClass
                    } ${active ? 'ring-2 ring-white/90 brightness-110' : 'opacity-85 hover:opacity-100'}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-white truncate">
                        {loc.flag} {loc.cityFa}
                      </span>
                      <span dir="ltr" className="text-[10px] font-mono font-bold text-white/90">
                        {loc.code}
                      </span>
                    </div>
                    <div className="text-[10px] text-white/80 truncate mt-0.5">{loc.ispHintFa}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {deployMode === 'github' && (
              <>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-amber-100">
                      {t.cloudflare.ghTokenLabel}
                    </label>
                    <a
                      href="https://github.com/settings/tokens/new?scopes=repo,workflow&description=PompNet-Mohammad-Deploy"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-amber-400 hover:underline inline-flex items-center gap-1"
                    >
                      GitHub Token <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <input
                    type={showSecrets ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="off"
                    required
                    value={ghToken}
                    onChange={(e) => setGhToken(e.target.value)}
                    placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/35 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                  />
                  <p className="text-[11px] text-sky-100 mt-1">{t.cloudflare.ghTokenHint}</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-amber-100 mb-1.5">
                    {t.cloudflare.ghRepoLabel}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={repoName}
                    onChange={(e) => setRepoName(e.target.value)}
                    placeholder="pomp-net-mohammad"
                    className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/35 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-amber-100">
                  {t.cloudflare.cfTokenLabel}
                </label>
                <a
                  href="https://dash.cloudflare.com/profile/api-tokens"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-sky-300 hover:text-white hover:underline inline-flex items-center gap-1"
                >
                  Cloudflare Tokens <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="relative">
                <input
                  type={showSecrets ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="off"
                  required
                  value={cfApiToken}
                  onChange={(e) => setCfApiToken(e.target.value)}
                  placeholder="cf_api_token_..."
                  className="w-full px-3 py-2 pr-10 rounded-xl bg-[#030614]/44 border border-amber-500/35 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setShowSecrets((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sky-100 hover:text-white cursor-pointer"
                  aria-label="Toggle token visibility"
                >
                  {showSecrets ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-sky-100 mt-1">{t.cloudflare.cfTokenHint}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-amber-100 mb-1.5">
                {t.cloudflare.cfAccountIdLabel}
              </label>
              <input
                type="text"
                dir="ltr"
                value={cfAccountId}
                onChange={(e) => setCfAccountId(e.target.value)}
                placeholder="Auto-detected from token"
                className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                {t.cloudflare.workerNameLabel} (اختیاری)
              </label>
              <input
                type="text"
                dir="ltr"
                value={workerName}
                onChange={(e) => setWorkerName(e.target.value)}
                placeholder="pomp-net-mohammad"
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white placeholder:text-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                {t.cloudflare.deployAdminUser} (اختیاری)
              </label>
              <input
                type="text"
                dir="ltr"
                value={deployAdminUser}
                onChange={(e) => setDeployAdminUser(e.target.value)}
                placeholder="پیش‌فرض: ADMIN_tanel9990"
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white placeholder:text-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                {t.cloudflare.deployAdminPass} (اختیاری)
              </label>
              <input
                type={showSecrets ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                value={deployAdminPass}
                onChange={(e) => setDeployAdminPass(e.target.value)}
                placeholder="پیش‌فرض: ADMIN_tanel999000"
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white placeholder:text-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                {t.cloudflare.proxyIp}
              </label>
              <input
                type="text"
                dir="ltr"
                value={proxyIp}
                onChange={(e) => setProxyIp(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                {t.bot.tokenLabel} (Optional)
              </label>
              <input
                type={showSecrets ? 'text' : 'password'}
                dir="ltr"
                autoComplete="off"
                value={deployBotToken}
                onChange={(e) => setDeployBotToken(e.target.value)}
                placeholder="123456:ABC-DEF... (optional)"
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white placeholder:text-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                {t.bot.adminIdsLabel} (Optional)
              </label>
              <input
                type="text"
                dir="ltr"
                value={deployBotAdminId}
                onChange={(e) => setDeployBotAdminId(e.target.value)}
                placeholder="123456789 (optional)"
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white placeholder:text-slate-300"
              />
            </div>
          </div>

          {deployError && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/15 border border-red-500/40 px-4 py-3 text-xs font-medium text-red-200"
            >
              {deployError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>WS Path:</span>
              <input
                type="text"
                dir="ltr"
                value={wsPath}
                onChange={(e) => setWsPath(e.target.value)}
                className="px-2 py-1 rounded-lg bg-[#030614]/44 border border-amber-500/25 font-mono text-amber-100 w-36"
              />
            </div>

            <button
              type="submit"
              disabled={deploying}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white text-xs font-bold shadow-[0_8px_28px_rgba(245,158,11,0.38)] transition-all disabled:opacity-60 cursor-pointer"
            >
              {deploying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : deployMode === 'github' ? (
                <Github className="w-4 h-4" />
              ) : (
                <Rocket className="w-4 h-4" />
              )}
              {deploying
                ? t.cloudflare.deploying
                : deployMode === 'github'
                  ? t.cloudflare.deployBtnGithub
                  : t.cloudflare.deployBtnDirect}
            </button>
          </div>
        </form>

        {/* Real Deployment Output */}
        {deployResult && (
          <motion.div
            initial={{opacity: 0, y: 8}}
            animate={{opacity: 1, y: 0}}
            className="rounded-2xl bg-[#030614]/44 border border-emerald-500/45 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-500/20 pb-3">
              <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                {t.cloudflare.resultHeading}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={deployResult.panelUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-200"
                >
                  {t.cloudflare.openLivePanel}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {deployResult.githubRepoUrl && (
                  <a
                    href={deployResult.githubRepoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-xs font-semibold text-sky-100"
                  >
                    <Github className="w-3.5 h-3.5" />
                    {t.cloudflare.openGithubRepo}
                  </a>
                )}
                {deployResult.githubActionsUrl && (
                  <a
                    href={deployResult.githubActionsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-xs font-semibold text-amber-200"
                  >
                    {t.cloudflare.openGithubActions}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#030614]/44 border border-amber-500/25 p-3">
                <div className="text-[11px] text-sky-100">{t.cloudflare.livePanelUrl}</div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <code dir="ltr" className="text-xs font-mono text-emerald-300 truncate">
                    {deployResult.panelUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('res-url', deployResult.panelUrl)}
                    className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'res-url' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#030614]/44 border border-amber-500/25 p-3">
                <div className="text-[11px] text-sky-100">{t.cloudflare.deployedUser}</div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <code dir="ltr" className="text-xs font-mono text-white">
                    {deployResult.adminUsername}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('res-user', deployResult.adminUsername)}
                    className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'res-user' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#030614]/44 border border-amber-500/25 p-3">
                <div className="text-[11px] text-sky-100">{t.cloudflare.deployedPass}</div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <code dir="ltr" className="text-xs font-mono text-white">
                    {deployResult.adminPassword}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('res-pass', deployResult.adminPassword)}
                    className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'res-pass' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#030614]/44 border border-amber-500/25 p-3">
                <div className="text-[11px] text-sky-100">{t.cloudflare.liveSubUrl}</div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <code dir="ltr" className="text-xs font-mono text-sky-200 truncate">
                    {deployResult.subExampleUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('res-sub', deployResult.subExampleUrl)}
                    className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'res-sub' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              {deployResult.steps.map((st, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs text-slate-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="font-semibold text-white">{st.label}:</span>
                  <span dir="ltr" className="font-mono text-slate-300 truncate">
                    {st.detail}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>

      {/* Host Sync Header */}
      <div className="neon-panel-surface rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <CloudLightning className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-bold text-white">{t.cloudflare.title}</h2>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{t.cloudflare.desc}</p>
        </div>

        <form onSubmit={handleSyncHost} className="flex flex-col sm:flex-row gap-2.5 shrink-0">
          <div className="relative">
            <Globe className="w-4 h-4 text-sky-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              dir="ltr"
              value={workerDomain}
              onChange={(e) => setWorkerDomain(e.target.value)}
              placeholder="pompnet.yourname.workers.dev"
              className="pl-9 pr-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white w-64 focus:outline-none focus:border-amber-400"
            />
          </div>
          <button
            type="submit"
            disabled={syncingHost}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {hostSynced ? <Check className="w-3.5 h-3.5" /> : <Rocket className="w-3.5 h-3.5" />}
            {hostSynced ? t.cloudflare.synced : t.cloudflare.setHost}
          </button>
        </form>
      </div>

      {/* Manual wrangler.toml + CLI Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 neon-panel-surface rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
            <div>
              <h3 className="text-base font-bold text-white">{t.cloudflare.wranglerTitle}</h3>
              <p className="text-xs text-sky-100">{t.cloudflare.wranglerSub}</p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('wrangler', generatedWrangler)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {copiedKey === 'wrangler' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'wrangler' ? t.nodes.copied : t.cloudflare.copyWrangler}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1">
                {t.cloudflare.kvId}
              </label>
              <input
                type="text"
                dir="ltr"
                value={kvId}
                onChange={(e) => setKvId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-sky-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1">
                {t.cloudflare.proxyIp}
              </label>
              <input
                type="text"
                dir="ltr"
                value={proxyIp}
                onChange={(e) => setProxyIp(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-sky-100"
              />
            </div>
          </div>

          <pre
            dir="ltr"
            className="p-4 rounded-xl bg-[#030614]/44 border border-amber-500/20 text-xs font-mono text-sky-100 overflow-x-auto leading-relaxed"
          >
            {generatedWrangler}
          </pre>
        </div>

        <div className="lg:col-span-5 neon-panel-surface rounded-2xl p-4 space-y-5">
          <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-amber-400" />
              <h3 className="text-base font-bold text-white">{t.cloudflare.cliTitle}</h3>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('cli', cliCommands)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#030614]/44 hover:bg-slate-800 border border-amber-500/30 text-xs font-medium text-amber-100 cursor-pointer"
            >
              {copiedKey === 'cli' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {t.cloudflare.copyCli}
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-amber-100">{t.cloudflare.optionA}</p>
            <pre dir="ltr" className="p-3.5 rounded-xl bg-[#030614]/44 border border-amber-500/20 text-xs font-mono text-emerald-300 overflow-x-auto">
              bash deploy-cloudflare.sh
            </pre>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-amber-100">{t.cloudflare.optionB}</p>
            <pre dir="ltr" className="p-3.5 rounded-xl bg-[#030614]/44 border border-amber-500/20 text-xs font-mono text-sky-100 overflow-x-auto leading-relaxed">
              {cliCommands}
            </pre>
          </div>

          <div className="space-y-2 pt-2 border-t border-amber-500/15">
            <p className="text-xs font-semibold text-amber-100">{t.cloudflare.optionC}</p>
            <p className="text-xs text-sky-100 leading-relaxed">
              <code className="font-mono text-amber-100" dir="ltr">
                .github/workflows/deploy-cloudflare.yml
              </code>{' '}
              — <code className="font-mono text-amber-100" dir="ltr">CLOUDFLARE_API_TOKEN</code> &amp;{' '}
              <code className="font-mono text-amber-100" dir="ltr">CLOUDFLARE_ACCOUNT_ID</code>
            </p>
          </div>
        </div>
      </div>

      {/* Single-File _worker.js Exporter */}
      <div className="neon-panel-surface rounded-2xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-amber-500/20 pb-4">
          <div className="flex items-start gap-3">
            <FileCode2 className="w-5 h-5 text-amber-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-white">{t.cloudflare.singleWorkerTitle}</h3>
              <p className="text-xs text-sky-100 mt-0.5">{t.cloudflare.singleWorkerSub}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={buildingWorker}
              onClick={handleCopySingleWorker}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#030614]/44 hover:bg-sky-500/15 border border-sky-400/35 text-xs font-semibold text-sky-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'single-worker' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedKey === 'single-worker' ? t.nodes.copied : t.cloudflare.copyWorker}
            </button>
            <button
              type="button"
              disabled={buildingWorker}
              onClick={handleDownloadSingleWorker}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            >
              {buildingWorker ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {t.cloudflare.downloadWorker}
            </button>
          </div>
        </div>

        {singleWorkerError && (
          <div className="rounded-xl bg-red-500/15 border border-red-500/40 px-4 py-2.5 text-xs text-red-200">
            {singleWorkerError}
          </div>
        )}

        {singleWorkerCode && (
          <div className="text-xs text-emerald-300 flex items-center justify-between bg-[#030614]/44 border border-emerald-500/30 rounded-xl px-4 py-2.5">
            <span>Compiled single-file ESM bundle ready ({Math.round(singleWorkerCode.length / 1024)} KB)</span>
            <code dir="ltr" className="font-mono text-amber-200">_worker.js</code>
          </div>
        )}
      </div>

      {/* GitHub Failover Subscription Mirror */}
      <form
        onSubmit={handleSyncGithubMirror}
        className="neon-panel-surface rounded-2xl p-4 space-y-4"
      >
        <div className="flex items-start gap-2.5 border-b border-amber-500/20 pb-3">
          <GitBranch className="w-5 h-5 text-sky-400 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-base font-bold text-white">{t.cloudflare.mirrorTitle}</h3>
            <p className="text-xs text-sky-100 mt-0.5">{t.cloudflare.mirrorSub}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-300 mb-1">{t.cloudflare.mirrorRepo}</label>
            <input
              type="text"
              dir="ltr"
              required
              value={mirrorRepo}
              onChange={(e) => setMirrorRepo(e.target.value)}
              placeholder="PompNetMohammadOfficial/pompnet-subs"
              className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">{t.cloudflare.mirrorBranch}</label>
            <input
              type="text"
              dir="ltr"
              value={mirrorBranch}
              onChange={(e) => setMirrorBranch(e.target.value)}
              placeholder="main"
              className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">{t.cloudflare.ghTokenLabel}</label>
          <input
            type="password"
            dir="ltr"
            autoComplete="off"
            value={mirrorGhToken}
            onChange={(e) => setMirrorGhToken(e.target.value)}
            placeholder={ghToken ? 'Using GitHub token above (or enter override)' : 'ghp_xxxxxxxxxxxxxxxxxxxx'}
            className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
          />
        </div>

        {mirrorError && (
          <div className="rounded-xl bg-red-500/15 border border-red-500/40 px-3 py-2 text-xs text-red-200">
            {mirrorError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-sky-100 font-mono" dir="ltr">
            {mirrorSyncedAt ? `Synced: ${new Date(mirrorSyncedAt).toLocaleString()}` : ''}
          </span>
          <button
            type="submit"
            disabled={syncingMirror}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {syncingMirror ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Github className="w-3.5 h-3.5" />}
            {syncingMirror ? t.cloudflare.mirrorSyncing : t.cloudflare.mirrorSyncBtn}
          </button>
        </div>

        {mirrorResults.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-amber-500/20">
            <div className="text-xs font-semibold text-emerald-300">{t.cloudflare.mirrorSynced}</div>
            {mirrorResults.map((m) => (
              <div
                key={m.rawUrl}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/20 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white">{m.clientName}</div>
                  <code dir="ltr" className="text-[11px] font-mono text-sky-300/85 block truncate">
                    {m.rawUrl}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(m.rawUrl, m.rawUrl)}
                  className="p-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-100 shrink-0 cursor-pointer"
                >
                  {copiedKey === m.rawUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            ))}
          </div>
        )}
      </form>
    </div>
  );
};
