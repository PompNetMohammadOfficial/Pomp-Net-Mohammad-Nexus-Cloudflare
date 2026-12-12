import React, {useCallback, useEffect, useState} from 'react';
import {
  CloudLightning,
  FileText,
  Github,
  Globe,
  Heart,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Rocket,
  Send,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {ClientsTab} from './components/ClientsTab.tsx';
import {CloudflareDeployTab} from './components/CloudflareDeployTab.tsx';
import {CommunityDock} from './components/CommunityDock.tsx';
import {LoginScreen} from './components/LoginScreen.tsx';
import {NodesTab} from './components/NodesTab.tsx';
import {OverviewTab} from './components/OverviewTab.tsx';
import {PompNetBrand} from './components/PompNetBrand.tsx';
import {QrModal} from './components/QrModal.tsx';
import {ReadmeTab} from './components/ReadmeTab.tsx';
import {SettingsTab} from './components/SettingsTab.tsx';
import {TuningTab} from './components/TuningTab.tsx';
import {TRANSLATIONS, type PanelLang} from './i18n/translations.ts';
import type {
  ActivityLogEntry,
  PanelBootstrapData,
  PanelSettings,
  ProxyNode,
  ProxyProtocol,
  PublicBrandInfo,
  SystemMetrics,
  VpnClient,
} from './types/panel.ts';
import {telegramUrl} from './utils/format.ts';

type ActiveTab = 'overview' | 'clients' | 'nodes' | 'tuning' | 'cloudflare' | 'settings' | 'readme';

const INITIAL_BRAND: PublicBrandInfo = {
  brandName: 'Pomp Net Mohammad',
  telegramChannel: '@pompnet',
  telegramGroup: '@pompnett',
  telegramSupport: '@NovaTunneli',
  githubUrl: 'https://github.com/uxurx7rh7e7xr73uue73e8/',
  xrayVersion: '1.8.24',
};

export default function App() {
  const [lang, setLang] = useState<PanelLang>('fa');
  const t = TRANSLATIONS[lang];

  const [brandInfo, setBrandInfo] = useState<PublicBrandInfo>(INITIAL_BRAND);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState('admin');
  const [usingDefaultCredentials, setUsingDefaultCredentials] = useState(true);

  const [panelData, setPanelData] = useState<PanelBootstrapData | null>(null);
  const [loadingPanel, setLoadingPanel] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [qrClient, setQrClient] = useState<VpnClient | null>(null);
  const [toastError, setToastError] = useState('');

  useEffect(() => {
    fetch('/api/public/brand')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PublicBrandInfo | null) => {
        if (data?.brandName) {
          setBrandInfo(data);
        }
      })
      .catch(() => {
        // Fallback
      });
  }, []);

  const fetchBootstrap = useCallback(async (token: string) => {
    setLoadingPanel(true);
    try {
      const res = await fetch('/api/panel/bootstrap', {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (res.status === 401) {
        setAuthToken(null);
        setPanelData(null);
        return;
      }
      if (!res.ok) throw new Error('Failed to load panel state');
      const data = (await res.json()) as PanelBootstrapData;
      setPanelData(data);
      setAdminUsername(data.adminUsername);
      setUsingDefaultCredentials(data.usingDefaultCredentials);
    } catch {
      setToastError('Failed to synchronize panel state.');
    } finally {
      setLoadingPanel(false);
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      fetchBootstrap(authToken);
    }
  }, [authToken, fetchBootstrap]);

  const showError = (msg: string) => {
    setToastError(msg);
    setTimeout(() => setToastError(''), 3500);
  };

  const apiRequest = async <T,>(url: string, options: RequestInit): Promise<T | null> => {
    if (!authToken) return null;
    try {
      const res = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
          ...(options.headers || {}),
        },
      });
      if (res.status === 401) {
        setAuthToken(null);
        setPanelData(null);
        return null;
      }
      const data = (await res.json()) as T & {error?: string};
      if (!res.ok) {
        showError(data.error || 'Operation failed');
        return null;
      }
      return data;
    } catch {
      showError('Network error communicating with server');
      return null;
    }
  };

  const handleToggleXray = async () => {
    if (!panelData) return;
    const res = await apiRequest<{
      settings: PanelSettings;
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({xrayRunning: !panelData.settings.xrayRunning}),
    });
    if (res) {
      setPanelData({
        ...panelData,
        settings: res.settings,
        logs: res.logs || panelData.logs,
        metrics: res.metrics,
      });
    }
  };

  const handleCreateClient = async (payload: {
    name: string;
    quotaGb: number;
    expiryDays: number | null;
    maxConnections: number;
    protocol: 'both' | ProxyProtocol;
    note: string;
  }) => {
    if (!panelData) return;
    const res = await apiRequest<{
      client: VpnClient;
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>('/api/clients', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res) {
      setPanelData({
        ...panelData,
        clients: [res.client, ...panelData.clients],
        logs: res.logs || panelData.logs,
        metrics: res.metrics,
      });
    }
  };

  const handleUpdateClient = async (
    id: string,
    payload: {
      name?: string;
      enabled?: boolean;
      quotaGb?: number;
      extendDays?: number;
      maxConnections?: number;
      protocol?: 'both' | ProxyProtocol;
      note?: string;
      resetTraffic?: boolean;
      regenerateToken?: boolean;
    },
  ) => {
    if (!panelData) return;
    const res = await apiRequest<{
      client: VpnClient;
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>(`/api/clients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (res) {
      setPanelData({
        ...panelData,
        clients: panelData.clients.map((c) => (c.id === id ? res.client : c)),
        logs: res.logs || panelData.logs,
        metrics: res.metrics,
      });
    }
  };

  const handleDeleteClient = async (id: string) => {
    if (!panelData) return;
    const res = await apiRequest<{
      deleted: boolean;
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>(`/api/clients/${id}`, {
      method: 'DELETE',
    });
    if (res) {
      setPanelData({
        ...panelData,
        clients: panelData.clients.filter((c) => c.id !== id),
        logs: res.logs || panelData.logs,
        metrics: res.metrics,
      });
    }
  };

  const handleCreateNode = async (payload: Partial<ProxyNode>) => {
    if (!panelData) return;
    const res = await apiRequest<{
      node: ProxyNode;
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>('/api/nodes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res) {
      setPanelData({
        ...panelData,
        nodes: [...panelData.nodes, res.node],
        logs: res.logs || panelData.logs,
        metrics: res.metrics,
      });
    }
  };

  const handleBulkCloudflare = async (payload: {
    ips: string;
    port: number;
    prefix: string;
    protocol: ProxyProtocol;
  }) => {
    if (!panelData) return;
    const res = await apiRequest<{
      nodes: ProxyNode[];
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>('/api/nodes/bulk-cloudflare', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res) {
      setPanelData({
        ...panelData,
        nodes: [...panelData.nodes, ...res.nodes],
        logs: res.logs || panelData.logs,
        metrics: res.metrics,
      });
    }
  };

  const handleToggleNode = async (id: string, enabled: boolean) => {
    if (!panelData) return;
    const res = await apiRequest<{
      node: ProxyNode;
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>(`/api/nodes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({enabled}),
    });
    if (res) {
      setPanelData({
        ...panelData,
        nodes: panelData.nodes.map((n) => (n.id === id ? res.node : n)),
        logs: res.logs || panelData.logs,
        metrics: res.metrics,
      });
    }
  };

  const handleDeleteNode = async (id: string) => {
    if (!panelData) return;
    const res = await apiRequest<{
      deleted: boolean;
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>(`/api/nodes/${id}`, {
      method: 'DELETE',
    });
    if (res) {
      setPanelData({
        ...panelData,
        nodes: panelData.nodes.filter((n) => n.id !== id),
        logs: res.logs || panelData.logs,
        metrics: res.metrics,
      });
    }
  };

  const handleSaveSettings = async (payload: Partial<PanelSettings>) => {
    if (!panelData) return;
    const res = await apiRequest<{
      settings: PanelSettings;
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (res) {
      setPanelData({
        ...panelData,
        settings: res.settings,
        logs: res.logs || panelData.logs,
        metrics: res.metrics,
      });
      setBrandInfo({
        brandName: res.settings.brandName,
        telegramChannel: res.settings.telegramChannel,
        telegramGroup: res.settings.telegramGroup,
        telegramSupport: res.settings.telegramSupport,
        githubUrl: res.settings.githubUrl,
        xrayVersion: res.settings.xrayVersion,
      });
    }
  };

  const toggleLang = () => setLang((prev) => (prev === 'fa' ? 'en' : 'fa'));

  if (!authToken) {
    return (
      <LoginScreen
        brand={brandInfo}
        lang={lang}
        t={t}
        onToggleLang={toggleLang}
        onLoginSuccess={(token, username, isDefault) => {
          setAuthToken(token);
          setAdminUsername(username);
          setUsingDefaultCredentials(isDefault);
        }}
      />
    );
  }

  const navItems: Array<{id: ActiveTab; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'overview', label: t.nav.overview, icon: LayoutDashboard},
    {id: 'clients', label: t.nav.clients, icon: Users},
    {id: 'nodes', label: t.nav.nodes, icon: Globe},
    {id: 'tuning', label: t.nav.tuning, icon: Sparkles},
    {id: 'cloudflare', label: t.nav.cloudflare, icon: CloudLightning},
    {id: 'settings', label: t.nav.settings, icon: Settings},
    {id: 'readme', label: t.nav.readme, icon: FileText},
  ];

  const activeTitle = navItems.find((n) => n.id === activeTab)?.label || t.nav.overview;
  const sidebarPosition =
    lang === 'fa'
      ? 'lg:right-0 border-l border-purple-500/20'
      : 'lg:left-0 border-r border-purple-500/20';
  const mainPadding = lang === 'fa' ? 'lg:pr-64' : 'lg:pl-64';

  return (
    <div dir={t.dir} className="min-h-screen bg-[#080510] text-slate-100 flex">
      {/* Ambient background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(147,51,234,0.16),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(255,35,75,0.08),transparent_42%)]"
      />

      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-30 bg-[#0d071a]/95 ${sidebarPosition} px-4 py-6 justify-between`}
      >
        <div className="space-y-8">
          <div className="px-1" dir="ltr">
            <PompNetBrand
              brandName={panelData?.settings.brandName || brandInfo.brandName}
              size="sm"
              showEcg
            />
          </div>

          <nav className="space-y-1.5" aria-label="Panel Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-purple-600/35 to-[#ff234b]/20 text-white border border-purple-500/40 shadow-[0_6px_20px_rgba(147,51,234,0.22)]'
                      : 'text-purple-200/70 hover:text-white hover:bg-purple-500/10 border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#ff234b]' : 'text-purple-400/80'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Community Links & Sign Out */}
        <div className="space-y-4 pt-4 border-t border-purple-500/20">
          <div className="px-2 space-y-2 text-xs text-purple-200/75">
            <a
              href={telegramUrl(panelData?.settings.telegramChannel || brandInfo.telegramChannel)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 hover:text-white transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span className="truncate" dir="ltr">
                {panelData?.settings.telegramChannel || brandInfo.telegramChannel}
              </span>
            </a>
            <a
              href={telegramUrl(panelData?.settings.telegramGroup || brandInfo.telegramGroup)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 hover:text-white transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span className="truncate" dir="ltr">
                {panelData?.settings.telegramGroup || brandInfo.telegramGroup}
              </span>
            </a>
            <a
              href={telegramUrl(panelData?.settings.telegramSupport || brandInfo.telegramSupport)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 hover:text-white transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-[#ff234b] shrink-0" />
              <span className="truncate" dir="ltr">
                {panelData?.settings.telegramSupport || brandInfo.telegramSupport}
              </span>
            </a>
            <a
              href={panelData?.settings.githubUrl || brandInfo.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 hover:text-white transition-colors"
            >
              <Github className="w-3.5 h-3.5 text-purple-300 shrink-0" />
              <span className="truncate">{t.login.github}</span>
            </a>
          </div>

          <button
            type="button"
            onClick={() => {
              setAuthToken(null);
              setPanelData(null);
            }}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-purple-950/70 hover:bg-red-500/20 border border-purple-500/25 hover:border-red-400/40 text-xs font-semibold text-purple-100 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {t.nav.signOut} ({adminUsername})
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className={`flex-1 ${mainPadding} flex flex-col min-w-0 relative z-10`}>
        {/* Top Bar with Team Attribution */}
        <header className="sticky top-0 z-20 bg-[#080510]/85 backdrop-blur-md border-b border-purple-500/20 px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2 rounded-lg bg-purple-950/70 border border-purple-500/25 text-purple-200"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-bold text-white truncate">
                <Heart className="w-3.5 h-3.5 text-[#ff234b] fill-[#ff234b] shrink-0" />
                <span className="truncate">{t.teamBanner.badge}</span>
                <span className="text-purple-400/60 hidden xl:inline">·</span>
                <span className="text-purple-200/80 font-normal hidden xl:inline truncate">
                  {t.teamBanner.quote}
                </span>
              </div>
              <div className="text-[11px] text-purple-300/70 truncate mt-0.5">
                {panelData?.settings.brandName || brandInfo.brandName} / {activeTitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('cloudflare')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600/80 to-[#ff234b]/80 hover:brightness-110 text-xs font-semibold text-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" />
              {t.nav.cloudflare}
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#140c26] hover:bg-[#1e1338] border border-purple-500/30 text-xs font-semibold text-purple-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-[#ff234b]" />
              {t.switchLangLabel}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('clients')}
              className="px-3.5 py-1.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/35 text-xs font-semibold text-purple-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.clientsBadge} ({panelData?.clients.length ?? 0})
            </button>
          </div>
        </header>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-purple-500/25 bg-[#0d071a] px-4 py-4 space-y-2">
            <div className="pb-3 border-b border-purple-500/15" dir="ltr">
              <PompNetBrand
                brandName={panelData?.settings.brandName || brandInfo.brandName}
                size="sm"
                showEcg={false}
              />
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                    activeTab === item.id
                      ? 'bg-purple-600/30 text-white'
                      : 'text-purple-200/75 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setAuthToken(null);
                setPanelData(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-red-300 hover:bg-red-500/10"
            >
              <LogOut className="w-4 h-4" />
              {t.nav.signOut}
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-7xl w-full mx-auto">
          {toastError && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-red-500/15 border border-red-500/35 px-4 py-3 text-xs font-medium text-red-200"
            >
              {toastError}
            </div>
          )}

          {loadingPanel && !panelData ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-2xl neon-panel-surface animate-pulse opacity-60"
                  />
                ))}
              </div>
              <div className="h-72 rounded-2xl neon-panel-surface animate-pulse opacity-50" />
            </div>
          ) : panelData ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{opacity: 0, y: 6}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -4}}
                transition={{duration: 0.16}}
              >
                {activeTab === 'overview' && (
                  <OverviewTab
                    settings={panelData.settings}
                    metrics={panelData.metrics}
                    clients={panelData.clients}
                    logs={panelData.logs || []}
                    t={t}
                    onToggleXray={handleToggleXray}
                    onNavigateTab={(tab) => setActiveTab(tab)}
                  />
                )}

                {activeTab === 'clients' && (
                  <ClientsTab
                    clients={panelData.clients}
                    t={t}
                    lang={lang}
                    onCreateClient={handleCreateClient}
                    onUpdateClient={handleUpdateClient}
                    onDeleteClient={handleDeleteClient}
                    onOpenQr={(client) => setQrClient(client)}
                  />
                )}

                {activeTab === 'nodes' && (
                  <NodesTab
                    nodes={panelData.nodes}
                    settings={panelData.settings}
                    authToken={authToken}
                    t={t}
                    onCreateNode={handleCreateNode}
                    onBulkCloudflare={handleBulkCloudflare}
                    onToggleNode={handleToggleNode}
                    onDeleteNode={handleDeleteNode}
                  />
                )}

                {activeTab === 'tuning' && (
                  <TuningTab
                    settings={panelData.settings}
                    t={t}
                    lang={lang}
                    onSaveTuning={handleSaveSettings}
                  />
                )}

                {activeTab === 'cloudflare' && (
                  <CloudflareDeployTab
                    settings={panelData.settings}
                    authToken={authToken}
                    t={t}
                    onSaveHost={async (newHost) => {
                      await handleSaveSettings({serverHost: newHost});
                    }}
                  />
                )}

                {activeTab === 'settings' && (
                  <SettingsTab
                    settings={panelData.settings}
                    adminUsername={adminUsername}
                    usingDefaultCredentials={usingDefaultCredentials}
                    authToken={authToken}
                    t={t}
                    onSaveSettings={handleSaveSettings}
                    onCredentialsUpdated={(token, username, isDefault) => {
                      setAuthToken(token);
                      setAdminUsername(username);
                      setUsingDefaultCredentials(isDefault);
                    }}
                  />
                )}

                {activeTab === 'readme' && <ReadmeTab settings={panelData.settings} />}
              </motion.div>
            </AnimatePresence>
          ) : null}

          <CommunityDock brand={panelData?.settings || brandInfo} t={t} />
        </main>
      </div>

      <QrModal
        client={qrClient}
        nodes={panelData?.nodes || []}
        serverHost={panelData?.settings.serverHost || 'pompnet-edge.workers.dev'}
        onClose={() => setQrClient(null)}
      />
    </div>
  );
}
