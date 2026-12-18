export type NodeTransport = 'ws' | 'grpc' | 'xhttp';
export type NodeTag = 'Cloudflare' | 'Worker' | 'Direct' | 'MCI' | 'Irancell' | 'Rightel' | 'Wi-Fi' | 'Trojan';
export type TlsFingerprint = 'chrome' | 'firefox' | 'safari' | 'ios' | 'randomized';
export type ProxyProtocol = 'vless' | 'trojan';

export interface VpnClient {
  id: string;
  name: string;
  uuid: string;
  subToken: string;
  enabled: boolean;
  quotaBytes: number; // 0 = unlimited
  usedBytes: number;
  uploadBytes: number;
  downloadBytes: number;
  expiresAt: string | null;
  maxConnections: number;
  createdAt: string;
  lastSeenAt: string | null;
  note: string;
  protocol?: 'both' | ProxyProtocol;
}

export interface ProxyNode {
  id: string;
  name: string;
  address: string;
  port: number;
  tls: boolean;
  sni: string;
  host: string;
  path: string;
  transport: NodeTransport;
  fingerprint: TlsFingerprint;
  alpn: string;
  enabled: boolean;
  tag: NodeTag;
  protocol?: ProxyProtocol;
}

export interface FragmentSettings {
  enabled: boolean;
  packets: string; // e.g. 'tlshello' | '1-3'
  length: string;  // e.g. '100-200'
  interval: string; // e.g. '10-20'
}

export interface RoutingSettings {
  remoteDns: string;
  bypassIran: boolean;
  blockAds: boolean;
  aiRouting?: boolean;
  warpEnabled: boolean;
  warpLicenseKey: string;
  egressRegion?: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  type: 'auth' | 'sub' | 'client' | 'node' | 'tunnel' | 'system';
  message: string;
}

export interface TelegramBotSettings {
  enabled: boolean;
  botTokenSet: boolean;
  botTokenPreview: string;
  adminChatId: string;
  webhookSecret: string;
  notifyLogins: boolean;
  notifyNewClients: boolean;
  allowPublicConfigCreation?: boolean;
  trialQuotaGb?: number;
  trialDays?: number;
}

export interface GitHubMirrorSettings {
  repo: string;
  branch: string;
  lastSyncedAt: string | null;
}

export interface ChainProxySettings {
  enabled: boolean;
  type: 'socks5' | 'http';
  server: string;
  port: number;
  username: string;
  password: string;
}

export interface PanelSettings {
  brandName: string;
  serverHost: string;
  inboundPort: number;
  wsPath: string;
  panelPath: string;
  camouflageUrl: string;
  killSwitch: boolean;
  proxyIp: string;
  enableVless: boolean;
  enableTrojan: boolean;
  wsEarlyData?: boolean;
  muxEnabled?: boolean;
  muxConcurrency?: number;
  defaultFingerprint?: TlsFingerprint;
  defaultAlpn?: string;
  tlsMask?: string;
  fragment: FragmentSettings;
  routing: RoutingSettings;
  telegramBot?: TelegramBotSettings;
  githubMirror?: GitHubMirrorSettings;
  chainProxy?: ChainProxySettings;
  railwayMonthlyCreditUsd: number;
  railwayUsedCreditUsd: number;
  telegramChannel: string;
  telegramGroup: string;
  telegramSupport: string;
  githubUrl: string;
  xrayVersion: string;
  xrayRunning: boolean;
  announcementTitle?: string;
  announcementBody?: string;
  announcementUpdatedAt?: string;
}

export interface LiveDeployResult {
  ok: boolean;
  mode: 'cloudflare' | 'github';
  panelUrl: string;
  subExampleUrl: string;
  adminUsername: string;
  adminPassword: string;
  workerName: string;
  accountId: string;
  kvNamespaceId?: string;
  githubRepoUrl?: string;
  githubActionsUrl?: string;
  steps: Array<{label: string; detail: string; status: 'done' | 'info'}>;
}

export interface SystemMetrics {
  uptimeSeconds: number | null;
  nodeVersion: string;
  memoryUsedMb: number | null;
  memoryTotalMb: number | null;
  cpuLoadPercent: number | null;
  xrayRunning: boolean;
  xrayVersion: string;
  activeClients: number;
  totalClients: number;
  enabledNodes: number;
  totalTrafficBytes: number;
  totalQuotaBytes: number;
  telemetryAvailable: boolean;
  trafficSeries: Array<{
    label: string;
    uploadGb: number;
    downloadGb: number;
  }>;
}

export interface PanelBootstrapData {
  settings: PanelSettings;
  clients: VpnClient[];
  nodes: ProxyNode[];
  logs: ActivityLogEntry[];
  metrics: SystemMetrics;
  usingDefaultCredentials: boolean;
  adminUsername: string;
}

export interface PublicBrandInfo {
  brandName: string;
  telegramChannel: string;
  telegramGroup: string;
  telegramSupport: string;
  githubUrl: string;
  xrayVersion: string;
}
