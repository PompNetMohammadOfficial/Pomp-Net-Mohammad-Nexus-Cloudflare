import React, {useCallback, useEffect, useState} from 'react';
import {
  Bot,
  CloudLightning,
  Contact,
  FileText,
  HeartHandshake,
  Megaphone,
  Globe,
  Heart,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Rocket,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {ClientsTab} from './components/ClientsTab.tsx';
import {AnnouncementsTab, AnnouncementSpotlight, CommunityTab, ProjectSupportTab} from './components/BrandPages.tsx';
import {CloudflareDeployTab} from './components/CloudflareDeployTab.tsx';
import {CommunityDock} from './components/CommunityDock.tsx';
import {LoginScreen} from './components/LoginScreen.tsx';
import {NodesTab} from './components/NodesTab.tsx';
import {OverviewTab} from './components/OverviewTab.tsx';
import {PompNetBrand} from './components/PompNetBrand.tsx';
import {QrModal} from './components/QrModal.tsx';
import {ReadmeTab} from './components/ReadmeTab.tsx';
import {SettingsTab} from './components/SettingsTab.tsx';
import {TelegramBotTab} from './components/TelegramBotTab.tsx';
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

type ActiveTab =
  | 'overview'
  | 'clients'
  | 'nodes'
  | 'tuning'
  | 'bot'
  | 'cloudflare'
  | 'settings'
  | 'readme'
  | 'community'
  | 'support'
  | 'announcements';

const INITIAL_BRAND: PublicBrandInfo = {
  brandName: 'POMP NET MOHAMMAD',
  telegramChannel: '@NovaTunneli',
  telegramGroup: '@NovaTunneli',
  telegramSupport: '@NovaTunneli',
  githubUrl: 'https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare',
  xrayVersion: 'Cloudflare Workers Edge Gateway',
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
  const [panelMode, setPanelMode] = useState<'simple' | 'advanced'>(() => {
    try {
      return localStorage.getItem('pompnet_mode') === 'simple' ? 'simple' : 'advanced';
    } catch {
      return 'advanced';
    }
  });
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

    const params = new URLSearchParams(window.location.search);
    const p = params.get('p');
    if (p) {
      const clean = p.replace(/^\//, '') as ActiveTab;
      if (['overview', 'clients', 'nodes', 'tuning', 'bot', 'cloudflare', 'settings', 'readme', 'community', 'support', 'announcements'].includes(clean)) {
        setActiveTab(clean);
      }
    }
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

  const allNavItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{className?: string}>;
    simple?: boolean;
  }> = [
    {id: 'overview', label: t.nav.overview, icon: LayoutDashboard, simple: true},
    {id: 'clients', label: t.nav.clients, icon: Users, simple: true},
    {id: 'nodes', label: t.nav.nodes, icon: Globe, simple: true},
    {id: 'tuning', label: t.nav.tuning, icon: Sparkles},
    {id: 'bot', label: t.nav.bot, icon: Bot},
    {id: 'cloudflare', label: t.nav.cloudflare, icon: CloudLightning, simple: true},
    {id: 'settings', label: t.nav.settings, icon: Settings, simple: true},
    {id: 'readme', label: t.nav.readme, icon: FileText},
    {id: 'community', label: 'ارتباط با ما', icon: Contact, simple: true},
    {id: 'support', label: 'حمایت از پروژه', icon: HeartHandshake, simple: true},
    {id: 'announcements', label: 'اطلاعیه‌ها', icon: Megaphone, simple: true},
  ];
  const navItems = panelMode === 'simple' ? allNavItems.filter((n) => n.simple) : allNavItems;

  const switchPanelMode = (next: 'simple' | 'advanced') => {
    setPanelMode(next);
    try {
      localStorage.setItem('pompnet_mode', next);
    } catch {
      // Ignore storage failures
    }
    if (next === 'simple' && !allNavItems.find((n) => n.id === activeTab)?.simple) {
      setActiveTab('overview');
    }
  };

  const activeTitle = allNavItems.find((n) => n.id === activeTab)?.label || t.nav.overview;
  const sidebarPosition =
    lang === 'fa'
      ? 'lg:right-0 border-l border-slate-500/20'
      : 'lg:left-0 border-r border-slate-500/20';
  const mobileDrawerPosition =
    lang === 'fa'
      ? 'right-0 border-l border-slate-500/25'
      : 'left-0 border-r border-slate-500/25';
  const mainPadding = lang === 'fa' ? 'lg:pr-68' : 'lg:pl-68';

  const renderSidebarContent = (isMobile = false) => (
    <>
      <div className="space-y-5">
        <div className="space-y-3 pb-4 border-b border-slate-500/15">
          <div className="flex items-center justify-between gap-2" dir="ltr">
            <PompNetBrand
              brandName={panelData?.settings.brandName || brandInfo.brandName}
              size="sm"
              showEcg
            />
            {isMobile && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-xl bg-slate-950/80 border border-slate-500/25 text-slate-200 shrink-0"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="rounded-xl bg-[#11161d]/90 border border-slate-500/15 px-3 py-2.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
              <Heart className="w-3 h-3 text-[#ff234b] fill-[#ff234b] shrink-0" />
              <span className="truncate">{t.teamBanner.badge}</span>
            </div>
            <p className="text-[10.5px] leading-relaxed text-slate-300/65 line-clamp-2">
              {t.teamBanner.quote}
            </p>
          </div>
        </div>

        <nav className="space-y-1" aria-label="Panel Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (isMobile) setMobileMenuOpen(false);
                }}
                className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-200/70 hover:text-white hover:bg-slate-500/10'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={isMobile ? 'activeNavMobile' : 'activeNavDesktop'}
                    transition={{type: 'spring', stiffness: 420, damping: 34}}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-slate-600/35 via-red-600/20 to-[#ff234b]/25 border border-slate-400/40 shadow-[0_6px_22px_rgba(148,163,184,0.12),inset_0_1px_0_rgba(255,255,255,0.12)]"
                  />
                )}
                <Icon
                  className={`relative z-10 w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#ff234b]' : 'text-slate-400/80'
                  }`}
                />
                <span className="relative z-10 truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-500/15 space-y-2.5">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#090d12] border border-slate-500/20">
          <button
            type="button"
            onClick={() => switchPanelMode('simple')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer truncate ${
              panelMode === 'simple'
                ? 'bg-slate-600/80 text-white shadow'
                : 'text-slate-300/70 hover:text-white'
            }`}
          >
            {t.nav.simpleMode}
          </button>
          <button
            type="button"
            onClick={() => switchPanelMode('advanced')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer truncate ${
              panelMode === 'advanced'
                ? 'bg-gradient-to-r from-slate-600 to-[#ff234b] text-white shadow'
                : 'text-slate-300/70 hover:text-white'
            }`}
          >
            {t.nav.advancedMode}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setAuthToken(null);
            setPanelData(null);
            if (isMobile) setMobileMenuOpen(false);
          }}
          className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#171c24] hover:bg-red-500/15 border border-slate-500/25 hover:border-red-400/40 text-xs font-semibold text-slate-100 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-[#ff4769]" />
          <span className="truncate">
            {t.nav.signOut} ({adminUsername})
          </span>
        </button>
      </div>
    </>
  );

  return (
    <div dir={t.dir} className="min-h-screen bg-[#07090d] text-slate-100 flex">
      {/* Precision Architectural Grid + Ambient Neon Purple & Crimson Glow */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 cyber-grid-bg opacity-70" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(148,163,184,0.08),transparent_50%),radial-gradient(circle_at_bottom_left,rgba(255,35,75,0.1),transparent_44%)]"
      />

      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 z-30 bg-[#0b0618]/92 backdrop-blur-xl ${sidebarPosition} px-4 py-5 justify-between overflow-y-auto`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Side Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden fixed inset-0 z-40 bg-black/75 backdrop-blur-xs"
            />
            <motion.aside
              initial={{x: lang === 'fa' ? 280 : -280}}
              animate={{x: 0}}
              exit={{x: lang === 'fa' ? 280 : -280}}
              transition={{type: 'spring', stiffness: 360, damping: 34}}
              className={`lg:hidden fixed inset-y-0 z-50 w-72 bg-[#0b0618] ${mobileDrawerPosition} px-4 py-5 flex flex-col justify-between overflow-y-auto shadow-2xl`}
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className={`flex-1 ${mainPadding} flex flex-col min-w-0 relative z-10`}>
        {/* Clean Single-Row Top Bar */}
        <header className="sticky top-0 z-20 h-14 bg-[#090d12]/85 backdrop-blur-xl border-b border-slate-500/20 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-950/75 border border-slate-500/25 text-slate-200 shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-white min-w-0">
              <span className="text-slate-300/75 hidden sm:inline whitespace-nowrap">
                {panelData?.settings.brandName || brandInfo.brandName}
              </span>
              <span className="text-slate-500/60 hidden sm:inline">/</span>
              <span className="truncate">{activeTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('cloudflare')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-slate-600 via-red-600/85 to-[#ff234b]/90 hover:brightness-110 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(255,35,75,0.14)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" />
              {t.nav.cloudflare}
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#171c24] hover:bg-[#242b35] border border-slate-500/30 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-[#ff234b]" />
              {t.switchLangLabel}
            </button>
          </div>
        </header>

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
            <div className="space-y-5">
              <div className="h-36 rounded-2xl neon-panel-surface animate-pulse opacity-60" />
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
                {activeTab === 'overview' && <AnnouncementSpotlight onOpen={() => setActiveTab('announcements')} />}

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

                {activeTab === 'bot' && (
                  <TelegramBotTab
                    settings={panelData.settings}
                    authToken={authToken}
                    t={t}
                    onBotUpdated={(updatedSettings) =>
                      setPanelData({
                        ...panelData,
                        settings: updatedSettings,
                      })
                    }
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
                {activeTab === 'community' && <CommunityTab />}
                {activeTab === 'support' && <ProjectSupportTab />}
                {activeTab === 'announcements' && <AnnouncementsTab />}
              </motion.div>
            </AnimatePresence>
          ) : null}

          <CommunityDock brand={panelData?.settings || brandInfo} t={t} />

          <footer dir="rtl" className="mt-8 pt-5 border-t border-slate-400/15 text-center">
            <div className="text-xs font-semibold text-slate-100/85">کدنویسی و توسعه توسط تیم <span className="text-[#ff234b]">POMP NET MOHAMMAD</span></div>
            <div className="mt-1 text-[10px] tracking-[0.18em] text-slate-400/60">POMP NET MOHAMMAD · EDGE MANAGEMENT</div>
          </footer>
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
