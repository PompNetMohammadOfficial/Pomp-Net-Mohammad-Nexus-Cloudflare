import React, {useState} from 'react';
import {
  Bot,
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
  Send,
  Terminal,
} from 'lucide-react';
import {motion} from 'motion/react';
import type {Translations} from '../i18n/translations.ts';
import type {LiveDeployResult, PanelSettings} from '../types/panel.ts';
import {copyText} from '../utils/format.ts';

interface CloudflareDeployTabProps {
  settings: PanelSettings;
  authToken: string;
  t: Translations;
  onSaveHost: (newHost: string) => Promise<void>;
}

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
  const [deployAdminUser, setDeployAdminUser] = useState('admin');
  const [deployAdminPass, setDeployAdminPass] = useState('admin');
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
  const [mirrorRepo, setMirrorRepo] = useState(settings.githubMirror?.repo || '');
  const [mirrorBranch, setMirrorBranch] = useState(settings.githubMirror?.branch || 'main');
  const [mirrorGhToken, setMirrorGhToken] = useState('');
  const [syncingMirror, setSyncingMirror] = useState(false);
  const [mirrorError, setMirrorError] = useState('');
  const [mirrorResults, setMirrorResults] = useState<Array<{clientName: string; rawUrl: string}>>([]);
  const [mirrorSyncedAt, setMirrorSyncedAt] = useState(settings.githubMirror?.lastSyncedAt || '');

  // Telegram Bot Control
  const [botEnabled, setBotEnabled] = useState(Boolean(settings.telegramBot?.enabled));
  const [botToken, setBotToken] = useState('');
  const [adminChatId, setAdminChatId] = useState(settings.telegramBot?.adminChatId || '');
  const [savingBot, setSavingBot] = useState(false);
  const [testingBot, setTestingBot] = useState(false);
  const [botStatusMsg, setBotStatusMsg] = useState('');
  const [botError, setBotError] = useState('');
  const [botWebhookSecret, setBotWebhookSecret] = useState(settings.telegramBot?.webhookSecret || '');
  const [botTokenPreview, setBotTokenPreview] = useState(settings.telegramBot?.botTokenPreview || '');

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
            }
          : {
              cfApiToken: cfApiToken.trim(),
              cfAccountId: cfAccountId.trim(),
              workerName: workerName.trim(),
              adminUser: deployAdminUser.trim(),
              adminPass: deployAdminPass,
              proxyIp: proxyIp.trim(),
              wsPath: wsPath.trim(),
            };

      const res = await fetch(endpoint, {
        method: 'POST',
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

  const handleSaveTelegramBot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBotError('');
    setBotStatusMsg('');
    setSavingBot(true);
    try {
      const res = await fetch('/api/telegram/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          enabled: botEnabled,
          botToken: botToken.trim(),
          adminChatId: adminChatId.trim(),
          webhookBaseUrl: window.location.origin,
        }),
      });
      const data = (await res.json()) as {
        settings?: PanelSettings;
        webhookRegistered?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setBotError(data.error || 'Failed to save Telegram Bot settings');
        return;
      }
      if (data.settings?.telegramBot) {
        setBotWebhookSecret(data.settings.telegramBot.webhookSecret);
        setBotTokenPreview(data.settings.telegramBot.botTokenPreview);
      }
      setBotToken('');
      setBotStatusMsg(
        data.webhookRegistered
          ? t.cloudflare.botSavedOk
          : `${t.cloudflare.botSavedOk} (HTTPS URL required for auto-webhook)`,
      );
    } catch {
      setBotError('Network error saving Telegram Bot configuration');
    } finally {
      setSavingBot(false);
    }
  };

  const handleTestTelegramBot = async () => {
    setBotError('');
    setBotStatusMsg('');
    setTestingBot(true);
    try {
      const res = await fetch('/api/telegram/test', {
        method: 'POST',
        headers: {Authorization: `Bearer ${authToken}`},
      });
      const data = (await res.json()) as {sent?: boolean; error?: string};
      if (!res.ok) {
        setBotError(data.error || 'Failed to send test alert');
        return;
      }
      setBotStatusMsg('Test alert delivered to your Telegram chat.');
    } catch {
      setBotError('Network error reaching Telegram Bot API');
    } finally {
      setTestingBot(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Token Auto-Deployer (Cloudflare & GitHub) */}
      <div className="neon-panel-surface neon-panel-glow rounded-2xl p-6 space-y-5 border border-purple-500/35">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-purple-500/20 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <Rocket className="w-5 h-5 text-[#ff234b]" />
              <h2 className="text-lg font-bold text-white">{t.cloudflare.liveTitle}</h2>
            </div>
            <p className="text-xs text-purple-200/80 leading-relaxed">{t.cloudflare.liveDesc}</p>
          </div>

          <div className="inline-flex rounded-xl bg-[#090512] border border-purple-500/25 p-1 shrink-0">
            <button
              type="button"
              onClick={() => setDeployMode('cloudflare')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                deployMode === 'cloudflare'
                  ? 'bg-gradient-to-r from-purple-600 to-[#ff234b] text-white shadow'
                  : 'text-purple-200/70 hover:text-white'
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
                  ? 'bg-gradient-to-r from-purple-600 to-[#ff234b] text-white shadow'
                  : 'text-purple-200/70 hover:text-white'
              }`}
            >
              <Github className="w-3.5 h-3.5" />
              {t.cloudflare.modeGithub}
            </button>
          </div>
        </div>

        <form onSubmit={handleLiveDeploy} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {deployMode === 'github' && (
              <>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-purple-100">
                      {t.cloudflare.ghTokenLabel}
                    </label>
                    <a
                      href="https://github.com/settings/tokens/new?scopes=repo,workflow&description=PompNet-Mohammad-Deploy"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-[#ff4769] hover:underline inline-flex items-center gap-1"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/35 text-xs font-mono text-white focus:outline-none focus:border-purple-400"
                  />
                  <p className="text-[11px] text-purple-300/65 mt-1">{t.cloudflare.ghTokenHint}</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-purple-100 mb-1.5">
                    {t.cloudflare.ghRepoLabel}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={repoName}
                    onChange={(e) => setRepoName(e.target.value)}
                    placeholder="pomp-net-mohammad"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/35 text-xs font-mono text-white focus:outline-none focus:border-purple-400"
                  />
                </div>
              </>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-purple-100">
                  {t.cloudflare.cfTokenLabel}
                </label>
                <a
                  href="https://dash.cloudflare.com/profile/api-tokens"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-purple-300 hover:text-white hover:underline inline-flex items-center gap-1"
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
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#090512] border border-purple-500/35 text-xs font-mono text-white focus:outline-none focus:border-purple-400"
                />
                <button
                  type="button"
                  onClick={() => setShowSecrets((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-300/70 hover:text-white"
                  aria-label="Toggle token visibility"
                >
                  {showSecrets ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-purple-300/65 mt-1">{t.cloudflare.cfTokenHint}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-purple-100 mb-1.5">
                {t.cloudflare.cfAccountIdLabel}
              </label>
              <input
                type="text"
                dir="ltr"
                value={cfAccountId}
                onChange={(e) => setCfAccountId(e.target.value)}
                placeholder="Auto-detected from token"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white focus:outline-none focus:border-purple-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div>
              <label className="block text-xs text-purple-200/85 mb-1.5">
                {t.cloudflare.workerNameLabel}
              </label>
              <input
                type="text"
                dir="ltr"
                required
                value={workerName}
                onChange={(e) => setWorkerName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-purple-200/85 mb-1.5">
                {t.cloudflare.deployAdminUser}
              </label>
              <input
                type="text"
                dir="ltr"
                required
                value={deployAdminUser}
                onChange={(e) => setDeployAdminUser(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-purple-200/85 mb-1.5">
                {t.cloudflare.deployAdminPass}
              </label>
              <input
                type="text"
                dir="ltr"
                required
                value={deployAdminPass}
                onChange={(e) => setDeployAdminPass(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-purple-200/85 mb-1.5">
                {t.cloudflare.proxyIp}
              </label>
              <input
                type="text"
                dir="ltr"
                value={proxyIp}
                onChange={(e) => setProxyIp(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white"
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
            <div className="text-[11px] text-purple-300/75 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#ff234b]" />
              <span>WS Path:</span>
              <input
                type="text"
                dir="ltr"
                value={wsPath}
                onChange={(e) => setWsPath(e.target.value)}
                className="px-2 py-1 rounded-lg bg-[#090512] border border-purple-500/25 font-mono text-purple-100 w-36"
              />
            </div>

            <button
              type="submit"
              disabled={deploying}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-[#ff234b] hover:brightness-110 text-white text-xs font-bold shadow-[0_8px_28px_rgba(168,85,247,0.4)] transition-all disabled:opacity-60 cursor-pointer"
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
            className="rounded-2xl bg-[#0b0718] border border-emerald-500/40 p-5 space-y-4"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/40 text-xs font-semibold text-purple-100"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#ff234b]/20 hover:bg-[#ff234b]/30 border border-[#ff234b]/40 text-xs font-semibold text-rose-200"
                  >
                    {t.cloudflare.openGithubActions}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#120b24] border border-purple-500/25 p-3">
                <div className="text-[11px] text-purple-300/75">{t.cloudflare.livePanelUrl}</div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <code dir="ltr" className="text-xs font-mono text-emerald-300 truncate">
                    {deployResult.panelUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('res-url', deployResult.panelUrl)}
                    className="text-purple-300 hover:text-white shrink-0"
                  >
                    {copiedKey === 'res-url' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#120b24] border border-purple-500/25 p-3">
                <div className="text-[11px] text-purple-300/75">{t.cloudflare.deployedUser}</div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <code dir="ltr" className="text-xs font-mono text-white">
                    {deployResult.adminUsername}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('res-user', deployResult.adminUsername)}
                    className="text-purple-300 hover:text-white shrink-0"
                  >
                    {copiedKey === 'res-user' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#120b24] border border-purple-500/25 p-3">
                <div className="text-[11px] text-purple-300/75">{t.cloudflare.deployedPass}</div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <code dir="ltr" className="text-xs font-mono text-white">
                    {deployResult.adminPassword}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('res-pass', deployResult.adminPassword)}
                    className="text-purple-300 hover:text-white shrink-0"
                  >
                    {copiedKey === 'res-pass' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#120b24] border border-purple-500/25 p-3">
                <div className="text-[11px] text-purple-300/75">{t.cloudflare.liveSubUrl}</div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <code dir="ltr" className="text-xs font-mono text-purple-200 truncate">
                    {deployResult.subExampleUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('res-sub', deployResult.subExampleUrl)}
                    className="text-purple-300 hover:text-white shrink-0"
                  >
                    {copiedKey === 'res-sub' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              {deployResult.steps.map((st, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs text-purple-200/85">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="font-semibold text-white">{st.label}:</span>
                  <span dir="ltr" className="font-mono text-purple-300/85 truncate">
                    {st.detail}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>

      {/* Host Sync Header */}
      <div className="neon-panel-surface rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <CloudLightning className="w-5 h-5 text-[#ff234b]" />
            <h2 className="text-base font-bold text-white">{t.cloudflare.title}</h2>
          </div>
          <p className="text-xs text-purple-200/80 leading-relaxed">{t.cloudflare.desc}</p>
        </div>

        <form onSubmit={handleSyncHost} className="flex flex-col sm:flex-row gap-2.5 shrink-0">
          <div className="relative">
            <Globe className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              dir="ltr"
              value={workerDomain}
              onChange={(e) => setWorkerDomain(e.target.value)}
              placeholder="pompnet.yourname.workers.dev"
              className="pl-9 pr-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white w-64 focus:outline-none focus:border-purple-400"
            />
          </div>
          <button
            type="submit"
            disabled={syncingHost}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-[#ff234b] hover:brightness-110 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {hostSynced ? <Check className="w-3.5 h-3.5" /> : <Rocket className="w-3.5 h-3.5" />}
            {hostSynced ? t.cloudflare.synced : t.cloudflare.setHost}
          </button>
        </form>
      </div>

      {/* Manual wrangler.toml + CLI Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 neon-panel-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
            <div>
              <h3 className="text-base font-bold text-white">{t.cloudflare.wranglerTitle}</h3>
              <p className="text-xs text-purple-300/70">{t.cloudflare.wranglerSub}</p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('wrangler', generatedWrangler)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition-colors"
            >
              {copiedKey === 'wrangler' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'wrangler' ? t.nodes.copied : t.cloudflare.copyWrangler}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-purple-200/85 mb-1">
                {t.cloudflare.kvId}
              </label>
              <input
                type="text"
                dir="ltr"
                value={kvId}
                onChange={(e) => setKvId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-purple-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-purple-200/85 mb-1">
                {t.cloudflare.proxyIp}
              </label>
              <input
                type="text"
                dir="ltr"
                value={proxyIp}
                onChange={(e) => setProxyIp(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-purple-100"
              />
            </div>
          </div>

          <pre
            dir="ltr"
            className="p-4 rounded-xl bg-[#07040e] border border-purple-500/20 text-xs font-mono text-purple-200 overflow-x-auto leading-relaxed"
          >
            {generatedWrangler}
          </pre>
        </div>

        <div className="lg:col-span-5 neon-panel-surface rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#ff234b]" />
              <h3 className="text-base font-bold text-white">{t.cloudflare.cliTitle}</h3>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('cli', cliCommands)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-950/80 hover:bg-purple-900 border border-purple-500/30 text-xs font-medium text-purple-200"
            >
              {copiedKey === 'cli' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {t.cloudflare.copyCli}
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-purple-200">{t.cloudflare.optionA}</p>
            <pre dir="ltr" className="p-3.5 rounded-xl bg-[#07040e] border border-purple-500/20 text-xs font-mono text-emerald-300 overflow-x-auto">
              bash deploy-cloudflare.sh
            </pre>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-purple-200">{t.cloudflare.optionB}</p>
            <pre dir="ltr" className="p-3.5 rounded-xl bg-[#07040e] border border-purple-500/20 text-xs font-mono text-purple-200 overflow-x-auto leading-relaxed">
              {cliCommands}
            </pre>
          </div>

          <div className="space-y-2 pt-2 border-t border-purple-500/15">
            <p className="text-xs font-semibold text-purple-200">{t.cloudflare.optionC}</p>
            <p className="text-xs text-purple-300/75 leading-relaxed">
              <code className="font-mono text-purple-100" dir="ltr">
                .github/workflows/deploy-cloudflare.yml
              </code>{' '}
              — <code className="font-mono text-purple-100" dir="ltr">CLOUDFLARE_API_TOKEN</code> &amp;{' '}
              <code className="font-mono text-purple-100" dir="ltr">CLOUDFLARE_ACCOUNT_ID</code>
            </p>
          </div>
        </div>
      </div>

      {/* Single-File _worker.js Exporter (NovaInstall / cloudflade) */}
      <div className="neon-panel-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-purple-500/20 pb-4">
          <div className="flex items-start gap-3">
            <FileCode2 className="w-5 h-5 text-[#ff234b] mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-white">{t.cloudflare.singleWorkerTitle}</h3>
              <p className="text-xs text-purple-300/75 mt-0.5">{t.cloudflare.singleWorkerSub}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={buildingWorker}
              onClick={handleCopySingleWorker}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#090512] hover:bg-purple-900/50 border border-purple-500/35 text-xs font-semibold text-purple-100 transition-colors cursor-pointer whitespace-nowrap"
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
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-[#ff234b] hover:brightness-110 text-white text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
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
          <div className="text-xs text-emerald-300 flex items-center justify-between bg-[#080410] border border-emerald-500/30 rounded-xl px-4 py-2.5">
            <span>Compiled single-file ESM bundle ready ({Math.round(singleWorkerCode.length / 1024)} KB)</span>
            <code dir="ltr" className="font-mono text-purple-200">_worker.js</code>
          </div>
        )}
      </div>

      {/* GitHub Failover Mirror + Telegram Bot Control */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* GitHub Failover Subscription Mirror */}
        <form
          onSubmit={handleSyncGithubMirror}
          className="lg:col-span-6 neon-panel-surface rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-start gap-2.5 border-b border-purple-500/20 pb-3">
            <GitBranch className="w-5 h-5 text-purple-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-white">{t.cloudflare.mirrorTitle}</h3>
              <p className="text-xs text-purple-300/75 mt-0.5">{t.cloudflare.mirrorSub}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-purple-200/80 mb-1">{t.cloudflare.mirrorRepo}</label>
              <input
                type="text"
                dir="ltr"
                required
                value={mirrorRepo}
                onChange={(e) => setMirrorRepo(e.target.value)}
                placeholder="username/pompnet-subs"
                className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-purple-200/80 mb-1">{t.cloudflare.mirrorBranch}</label>
              <input
                type="text"
                dir="ltr"
                value={mirrorBranch}
                onChange={(e) => setMirrorBranch(e.target.value)}
                placeholder="main"
                className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-purple-200/80 mb-1">{t.cloudflare.ghTokenLabel}</label>
            <input
              type="password"
              dir="ltr"
              autoComplete="off"
              value={mirrorGhToken}
              onChange={(e) => setMirrorGhToken(e.target.value)}
              placeholder={ghToken ? 'Using GitHub token above (or enter override)' : 'ghp_xxxxxxxxxxxxxxxxxxxx'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white"
            />
          </div>

          {mirrorError && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-200">
              {mirrorError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-purple-300/70 font-mono" dir="ltr">
              {mirrorSyncedAt ? `Synced: ${new Date(mirrorSyncedAt).toLocaleString()}` : ''}
            </span>
            <button
              type="submit"
              disabled={syncingMirror}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {syncingMirror ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Github className="w-3.5 h-3.5" />}
              {syncingMirror ? t.cloudflare.mirrorSyncing : t.cloudflare.mirrorSyncBtn}
            </button>
          </div>

          {mirrorResults.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-purple-500/20">
              <div className="text-xs font-semibold text-emerald-300">{t.cloudflare.mirrorSynced}</div>
              {mirrorResults.map((m) => (
                <div
                  key={m.rawUrl}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#090512] border border-purple-500/20 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white">{m.clientName}</div>
                    <code dir="ltr" className="text-[11px] font-mono text-purple-300/80 block truncate">
                      {m.rawUrl}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(m.rawUrl, m.rawUrl)}
                    className="p-1.5 rounded-lg bg-purple-600/25 hover:bg-purple-600 text-purple-100 shrink-0"
                  >
                    {copiedKey === m.rawUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>

        {/* Telegram Bot Manager (NovaWorker & NOVA-X-PANEL) */}
        <form
          onSubmit={handleSaveTelegramBot}
          className="lg:col-span-6 neon-panel-surface rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-start gap-2.5 border-b border-purple-500/20 pb-3">
            <Bot className="w-5 h-5 text-[#ff234b] mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-white">{t.cloudflare.botTitle}</h3>
              <p className="text-xs text-purple-300/75 mt-0.5">{t.cloudflare.botSub}</p>
            </div>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-[#0a0614] border border-purple-500/25 cursor-pointer">
            <span className="text-xs font-medium text-purple-100">{t.cloudflare.botEnableLabel}</span>
            <input
              type="checkbox"
              checked={botEnabled}
              onChange={(e) => setBotEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#ff234b]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-purple-200/80 mb-1">{t.cloudflare.botTokenLabel}</label>
              <input
                type="password"
                dir="ltr"
                autoComplete="off"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder={botTokenPreview ? `Saved (${botTokenPreview})` : '123456:ABC-DEF...'}
                className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-purple-200/80 mb-1">{t.cloudflare.botChatIdLabel}</label>
              <input
                type="text"
                dir="ltr"
                value={adminChatId}
                onChange={(e) => setAdminChatId(e.target.value)}
                placeholder="123456789"
                className="w-full px-3 py-2.5 rounded-xl bg-[#090512] border border-purple-500/30 text-xs font-mono text-white"
              />
            </div>
          </div>

          {botWebhookSecret && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#080410] border border-purple-500/20 text-[11px] font-mono text-purple-300/85 truncate" dir="ltr">
              Webhook: /api/telegram/webhook/{botWebhookSecret}
            </div>
          )}

          {botError && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-200">
              {botError}
            </div>
          )}
          {botStatusMsg && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-200">
              {botStatusMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={testingBot}
              onClick={handleTestTelegramBot}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0a0614] hover:bg-purple-900/40 border border-purple-500/30 text-xs font-semibold text-purple-100 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-[#ff234b]" />
              {t.cloudflare.botTestMsg}
            </button>
            <button
              type="submit"
              disabled={savingBot}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-[#ff234b] hover:brightness-110 text-white text-xs font-semibold transition-all cursor-pointer disabled:opacity-60"
            >
              {savingBot ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
              {t.cloudflare.botSaveWebhook}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
