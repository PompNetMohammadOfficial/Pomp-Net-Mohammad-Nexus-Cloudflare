import React, {useCallback, useEffect, useState} from 'react';
import {
  Bot,
  CloudLightning,
  FileText,
  Flame,
  Globe,
  Languages,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  Rocket,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {AmbientFireWaterLayer} from './components/AmbientFireWaterLayer.tsx';
import {AnnouncementsTab} from './components/AnnouncementsTab.tsx';
import {ClientsTab} from './components/ClientsTab.tsx';
import {CloudflareDeployTab} from './components/CloudflareDeployTab.tsx';
import {LoginScreen} from './components/LoginScreen.tsx';
import {NodesTab} from './components/NodesTab.tsx';
import {OverviewTab} from './components/OverviewTab.tsx';
import {PompNetBrand} from './components/PompNetBrand.tsx';
import {QrModal} from './components/QrModal.tsx';
import {ReadmeTab} from './components/ReadmeTab.tsx';
import {SettingsTab} from './components/SettingsTab.tsx';
import {SupportTab} from './components/SupportTab.tsx';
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
  | 'announcements'
  | 'support'
  | 'settings'
  | 'readme';

const HERO_ARTWORK = '/assets/aistudio/file_00000000bfb88210997f12d65063ae40_110f0c26.png';

const INITIAL_BRAND: PublicBrandInfo = {
  brandName: 'Pomp Net Mohammad',
  telegramChannel: '@pompnet',
  telegramGroup: '@pompnett',
  telegramSupport: '@NovaTunneli',
  githubUrl: 'https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare',
  xrayVersion: '1.8.24',
};

export default function App() {
  const [lang, setLang] = useState<PanelLang>('fa');
  const t = TRANSLATIONS[lang];

  const [brandInfo, setBrandInfo] = useState<PublicBrandInfo>(INITIAL_BRAND);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [sessionRole, setSessionRole] = useState<'admin' | 'customer'>('admin');
  const [sessionChecked, setSessionChecked] = useState(false);
  const [adminUsername, setAdminUsername] = useState('ADMIN_tanel9990');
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

    fetch('/api/auth/session', {credentials: 'include'})
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            authenticated?: boolean;
            token?: string;
            username?: string;
            role?: 'admin' | 'customer';
            usingDefaultCredentials?: boolean;
          } | null,
        ) => {
          if (data?.authenticated && data.token) {
            setAuthToken(data.token);
            setSessionRole(data.role === 'customer' ? 'customer' : 'admin');
            setAdminUsername(data.username || 'ADMIN_tanel9990');
            setUsingDefaultCredentials(Boolean(data.usingDefaultCredentials));
          }
        },
      )
      .catch(() => {
        // Not signed in
      })
      .finally(() => {
        setSessionChecked(true);
      });

    const params = new URLSearchParams(window.location.search);
    const p = params.get('p');
    if (p) {
      const clean = p.replace(/^\//, '') as ActiveTab;
      if (
        [
          'overview',
          'clients',
          'nodes',
          'tuning',
          'bot',
          'cloudflare',
          'announcements',
          'support',
          'settings',
          'readme',
        ].includes(clean)
      ) {
        setActiveTab(clean);
      }
    }
  }, []);

  const fetchBootstrap = useCallback(async (token: string) => {
    setLoadingPanel(true);
    try {
      const res = await fetch('/api/panel/bootstrap', {
        credentials: 'include',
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
    if (authToken && sessionRole === 'admin') {
      fetchBootstrap(authToken);
    }
  }, [authToken, sessionRole, fetchBootstrap]);

  const showError = (msg: string) => {
    setToastError(msg);
    setTimeout(() => setToastError(''), 3500);
  };

  const apiRequest = async <T,>(url: string, options: RequestInit): Promise<T | null> => {
    if (!authToken) return null;
    try {
      const res = await fetch(url, {
        ...options,
        credentials: 'include',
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
      regenerateUuid?: boolean;
      uuid?: string;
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

  const handleApplyCleanIp = async (cleanIp: string) => {
    if (!panelData) return;
    const res = await apiRequest<{
      nodes: ProxyNode[];
      updatedCount: number;
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>('/api/nodes/apply-clean-ip', {
      method: 'POST',
      body: JSON.stringify({cleanIp}),
    });
    if (res) {
      setPanelData({
        ...panelData,
        nodes: res.nodes,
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

  const handleApplyLocation = async (locationCode: string) => {
    if (!panelData) return;
    const res = await apiRequest<{
      settings: PanelSettings;
      nodes: ProxyNode[];
      logs?: ActivityLogEntry[];
      metrics: SystemMetrics;
    }>('/api/cloudflare/apply-location', {
      method: 'POST',
      body: JSON.stringify({locationCode}),
    });
    if (res) {
      setPanelData({
        ...panelData,
        settings: res.settings,
        nodes: res.nodes,
        logs: res.logs || panelData.logs,
        metrics: res.metrics,
      });
    }
  };

  const toggleLang = () => setLang((prev) => (prev === 'fa' ? 'en' : 'fa'));

  const handleSignOut = () => {
    fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: authToken ? {Authorization: `Bearer ${authToken}`} : undefined,
    }).catch(() => {});
    setAuthToken(null);
    setSessionRole('admin');
    setPanelData(null);
    setMobileMenuOpen(false);
  };

  if (!sessionChecked) {
    return (
      <div className="min-h-screen bg-[#03050c] flex items-center justify-center">
        <div className="px-6 py-4 rounded-2xl neon-panel-surface flex items-center gap-3">
          <PompNetBrand brandName="POMP NET" size="sm" showEcg={false} />
        </div>
      </div>
    );
  }

  if (!authToken) {
    return (
      <LoginScreen
        brand={brandInfo}
        lang={lang}
        t={t}
        onToggleLang={toggleLang}
        onLoginSuccess={(token, username, isDefault, role) => {
          setAuthToken(token);
          setSessionRole(role === 'customer' ? 'customer' : 'admin');
          setAdminUsername(username);
          setUsingDefaultCredentials(isDefault);
        }}
      />
    );
  }

  if (sessionRole === 'customer') {
    return (
      <div
        dir={t.dir}
        className="min-h-screen bg-[#03050c] text-sky-50 flex items-center justify-center px-4 py-8 relative overflow-hidden"
      >
        <img
          src={HERO_ARTWORK}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none fixed inset-0 w-full h-full object-contain object-center select-none"
        />
        <AmbientFireWaterLayer />
        <div className="relative z-10 w-full max-w-lg rounded-3xl crystal-pane-clear p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <PompNetBrand brandName={brandInfo.brandName} size="sm" showEcg />
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#030614]/65 border border-white/50 text-xs font-semibold text-white cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-amber-300" />
              {t.switchLangLabel}
            </button>
          </div>
          <div className="rounded-2xl bg-[#030614]/60 border border-white/30 p-4 space-y-2">
            <h2 className="text-base font-extrabold text-amber-300">
              {lang === 'fa' ? 'پورتال حساب مشتری' : 'Customer Account Portal'}
            </h2>
            <p className="text-xs text-sky-100">
              {lang === 'fa'
                ? 'نشست شما فعال است و پس از تازه‌سازی صفحه حفظ می‌شود.'
                : 'Your session is active and persists across browser refresh.'}
            </p>
            <div className="pt-2 flex items-center justify-between text-xs font-mono">
              <span className="text-slate-300">{lang === 'fa' ? 'نام کاربری:' : 'Username:'}</span>
              <span className="text-white font-bold">{adminUsername}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{lang === 'fa' ? 'نقش:' : 'Role:'}</span>
              <span className="text-emerald-300 font-bold">
                {lang === 'fa' ? 'مشتری (Customer)' : 'Customer'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href="/portal"
              className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs font-bold text-center"
            >
              {lang === 'fa' ? 'مشاهده پورتال کامل (/portal)' : 'Open Full Portal (/portal)'}
            </a>
            <button
              type="button"
              onClick={handleSignOut}
              className="py-2.5 px-4 rounded-xl bg-red-600/40 hover:bg-red-600/60 border border-red-400/70 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t.nav.signOut}
            </button>
          </div>
        </div>
      </div>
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
    {id: 'announcements', label: t.nav.announcements, icon: Megaphone, simple: true},
    {id: 'support', label: t.nav.support, icon: LifeBuoy, simple: true},
    {id: 'settings', label: t.nav.settings, icon: Settings, simple: true},
    {id: 'readme', label: t.nav.readme, icon: FileText},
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
      ? 'lg:right-0 border-l border-white/20'
      : 'lg:left-0 border-r border-white/20';
  const mobileDrawerPosition =
    lang === 'fa'
      ? 'right-0 border-l border-white/25'
      : 'left-0 border-r border-white/25';
  const mainPadding = lang === 'fa' ? 'lg:pr-56' : 'lg:pl-56';

  const renderSidebarContent = (isMobile = false) => (
    <>
      <div className="space-y-3.5">
        <div className="space-y-2.5 pb-3 border-b border-white/15">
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
                className="p-1.5 rounded-lg bg-[#070b18]/50 border border-white/20 text-sky-100 shrink-0"
                aria-label="Close navigation menu"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        <div className="rounded-lg bg-[#030614]/42 border border-white/40 px-2.5 py-2 space-y-0.5 crystal-text-shadow">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-300">
              <Flame className="w-3 h-3 text-amber-300 shrink-0" />
              <span className="truncate">{t.teamBanner.badge}</span>
            </div>
            <p className="text-[10px] leading-relaxed text-sky-50 line-clamp-2">
              {t.teamBanner.quote}
            </p>
          </div>
        </div>

        <nav className="space-y-0.5" aria-label="Panel Navigation">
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
                className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[11.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer crystal-text-shadow ${
                  isActive
                    ? 'text-white'
                    : 'text-sky-50 hover:text-amber-200 hover:bg-white/12'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={isMobile ? 'activeNavMobile' : 'activeNavDesktop'}
                    transition={{type: 'spring', stiffness: 420, damping: 34}}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-amber-500/45 via-orange-500/35 to-sky-500/35 border border-amber-400/80 shadow-[0_4px_16px_rgba(249,115,22,0.34),inset_0_1px_0_rgba(255,255,255,0.42)]"
                  />
                )}
                <Icon
                  className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-amber-200' : 'text-sky-200'
                  }`}
                />
                <span className="relative z-10 truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-3 border-t border-white/30 space-y-2">
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#030614]/42 border border-white/38">
          <button
            type="button"
            onClick={() => switchPanelMode('simple')}
            className={`py-1 px-1.5 rounded-md text-[10px] font-semibold transition-all cursor-pointer truncate ${
              panelMode === 'simple'
                ? 'bg-sky-500/50 border border-sky-400/75 text-white shadow'
                : 'text-white/90 hover:text-white'
            }`}
          >
            {t.nav.simpleMode}
          </button>
          <button
            type="button"
            onClick={() => switchPanelMode('advanced')}
            className={`py-1 px-1.5 rounded-md text-[10px] font-semibold transition-all cursor-pointer truncate ${
              panelMode === 'advanced'
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                : 'text-white/90 hover:text-white'
            }`}
          >
            {t.nav.advancedMode}
          </button>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#030614]/42 hover:bg-red-500/35 border border-white/38 hover:border-red-400/70 text-[11px] font-semibold text-white crystal-text-shadow transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-amber-300" />
          <span className="truncate">
            {t.nav.signOut} ({adminUsername})
          </span>
        </button>
      </div>
    </>
  );

  return (
    <div dir={t.dir} className="min-h-screen bg-[#03050c] text-sky-50 flex relative">
      {/* Pure Clean Un-Zoomed Cosmic Orb + Galaxy Artwork + Calm Fire/Water Motion */}
      <img
        src={HERO_ARTWORK}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 w-full h-full object-contain object-center select-none"
      />
      <AmbientFireWaterLayer />

      {/* Desktop Clear High-Contrast Crystal Sidebar */}
      <aside
        className={`hidden lg:flex lg:w-56 lg:flex-col lg:fixed lg:inset-y-0 z-30 bg-[#030614]/38 ${sidebarPosition} px-3 py-3.5 justify-between overflow-y-auto shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]`}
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
              className="lg:hidden fixed inset-0 z-40 bg-black/45"
            />
            <motion.aside
              initial={{x: lang === 'fa' ? 250 : -250}}
              animate={{x: 0}}
              exit={{x: lang === 'fa' ? 250 : -250}}
              transition={{type: 'spring', stiffness: 360, damping: 34}}
              className={`lg:hidden fixed inset-y-0 z-50 w-60 bg-[#030614]/88 ${mobileDrawerPosition} px-3 py-3.5 flex flex-col justify-between overflow-y-auto shadow-2xl`}
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className={`flex-1 ${mainPadding} flex flex-col min-w-0 relative z-10`}>
        {/* Full-Width Top Attribution Ribbon + Compact Nav Header */}
        <div className="sticky top-0 z-20 bg-[#030614]/42 border-b border-white/38 shadow-[inset_0_1px_0_rgba(255,255,255,0.42)] crystal-text-shadow">
          <div
            dir={t.dir}
            className="w-full py-1 px-2 border-b border-amber-400/45 bg-[#030614]/48 flex items-center justify-center gap-1.5"
          >
            <Flame className="w-3 h-3 text-amber-300 shrink-0" />
            <span className="font-display text-[10px] sm:text-[11px] font-extrabold tracking-wide brand-gradient-text whitespace-nowrap">
              {t.teamBanner.badge}
            </span>
          </div>

          <header className="h-10 px-3 sm:px-5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 rounded-lg bg-[#030614]/48 border border-white/40 text-white shrink-0"
                aria-label="Open navigation menu"
              >
                <Menu className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-white min-w-0">
                <span className="text-amber-300 whitespace-nowrap">
                  {panelData?.settings.brandName || brandInfo.brandName}
                </span>
                <span className="text-sky-200 hidden sm:inline">/</span>
                <span className="truncate text-white hidden sm:inline">{activeTitle}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('cloudflare')}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-[10.5px] font-semibold text-white shadow-[0_4px_14px_rgba(249,115,22,0.34)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Rocket className="w-3 h-3" />
                {t.nav.cloudflare}
              </button>
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#030614]/45 hover:bg-white/15 border border-white/40 text-[10.5px] font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Languages className="w-3 h-3 text-amber-300" />
                {t.switchLangLabel}
              </button>
            </div>
          </header>
        </div>

        <main className="flex-1 px-3 sm:px-5 py-4 max-w-6xl w-full mx-auto">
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
                    nodes={panelData.nodes}
                    serverHost={panelData.settings.serverHost}
                    wsEarlyData={panelData.settings.wsEarlyData}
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
                    lang={lang}
                    t={t}
                    onCreateNode={handleCreateNode}
                    onBulkCloudflare={handleBulkCloudflare}
                    onApplyLocation={handleApplyLocation}
                    onApplyCleanIp={handleApplyCleanIp}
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
                    onRefreshPanel={() => fetchBootstrap(authToken)}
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

                {activeTab === 'announcements' && (
                  <AnnouncementsTab
                    settings={panelData.settings}
                    lang={lang}
                    onSaveAnnouncement={handleSaveSettings}
                    onNavigateTab={(tab) => setActiveTab(tab)}
                  />
                )}

                {activeTab === 'support' && (
                  <SupportTab
                    settings={panelData.settings}
                    lang={lang}
                    t={t}
                    onNavigateTab={(tab) => setActiveTab(tab)}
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
                    onBackupRestored={() => fetchBootstrap(authToken)}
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
