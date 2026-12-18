import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type {Request, Response, NextFunction} from 'express';
import QRCode from 'qrcode';
import {WebSocketServer, WebSocket} from 'ws';
import {
  buildSingleWorkerBundle,
  deployToCloudflareLive,
  deployToGitHubLive,
  publishGitHubSubMirror,
} from './deployEngine.ts';
import {CF_EDGE_LOCATIONS, findCloudflareLocation} from './src/data/cloudflareLocations.ts';
import {buildCustomerPortalHtml} from './src/utils/customerPortalHtml.ts';
import type {
  ActivityLogEntry,
  NodeTag,
  NodeTransport,
  PanelSettings,
  ProxyNode,
  ProxyProtocol,
  SystemMetrics,
  TlsFingerprint,
  VpnClient,
} from './src/types/panel.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'panel-db.json');
const BOT_TOKEN_PATH = path.join(DATA_DIR, '.tg-bot-token');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SERVER_START_TIME = Date.now();

function loadPersistedTelegramToken(): string {
  const envTok = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (envTok) return envTok;
  try {
    if (fs.existsSync(BOT_TOKEN_PATH)) {
      return fs.readFileSync(BOT_TOKEN_PATH, 'utf8').trim();
    }
  } catch {
    // ignore read failures
  }
  return '';
}

function persistTelegramToken(token: string): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    if (token) {
      fs.writeFileSync(BOT_TOKEN_PATH, token, {encoding: 'utf8', mode: 0o600});
    } else if (fs.existsSync(BOT_TOKEN_PATH)) {
      fs.unlinkSync(BOT_TOKEN_PATH);
    }
  } catch {
    // ignore write failures
  }
}

let runtimeTelegramBotToken = loadPersistedTelegramToken();

const AI_ROUTING_DOMAINS = [
  'openai.com',
  'chatgpt.com',
  'oaistatic.com',
  'oaiusercontent.com',
  'anthropic.com',
  'claude.ai',
  'gemini.google.com',
  'generativelanguage.googleapis.com',
  'aistudio.google.com',
  'perplexity.ai',
  'copilot.microsoft.com',
  'x.ai',
  'grok.com',
];

type UserRole = 'admin' | 'customer';
type CustomerStatus = 'active' | 'disabled';

interface StoredAdmin {
  username: string;
  salt: string;
  passwordHash: string;
  isDefault: boolean;
}

interface StoredCustomer {
  id: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  status: CustomerStatus;
  note: string;
  createdAt: string;
  lastLoginAt: string | null;
}

interface StoredSession {
  jti: string;
  subject: string;
  role: UserRole;
  customerId: string | null;
  expiresAt: number;
  revokedAt: number | null;
  createdAt: string;
}

interface SessionIdentity {
  sub: string;
  jti: string;
  role: UserRole;
  customerId?: string;
  exp: number;
}

interface PanelDatabase {
  admin: StoredAdmin;
  settings: PanelSettings;
  clients: VpnClient[];
  nodes: ProxyNode[];
  logs: ActivityLogEntry[];
  customers?: StoredCustomer[];
  sessions?: StoredSession[];
}

function hashPassword(password: string, salt?: string): {salt: string; hash: string} {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return {salt: actualSalt, hash: derived};
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function safeCompareString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeWsPath(raw?: string): string {
  const cleaned = (raw || '').trim();
  if (!cleaned || /\s/.test(cleaned) || cleaned === 'Secret value') {
    return '/pompnet-ws';
  }
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

function sanitizeServerHost(raw?: string): string {
  const cleaned = (raw || '').trim();
  if (cleaned && !/\s/.test(cleaned) && cleaned !== 'Secret value') {
    return cleaned.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  }
  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl && !appUrl.includes('MY_APP_URL')) {
    try {
      return new URL(appUrl).hostname;
    } catch {
      // fallback below
    }
  }
  return 'pompnet-edge.workers.dev';
}

function sanitizePanelPath(raw?: string): string {
  const cleaned = (raw || '').trim().replace(/^\/+|\/+$/g, '');
  if (!cleaned || /\s/.test(cleaned) || cleaned === 'Secret value') {
    return '';
  }
  return cleaned;
}

function createInitialDatabase(): PanelDatabase {
  const defaultCreds = hashPassword('ADMIN_tanel999000');
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const hostFromEnv = sanitizeServerHost(process.env.SERVER_HOST);
  const wsPath = sanitizeWsPath(process.env.WS_PATH);
  const envAdminChatId = (process.env.TELEGRAM_ADMIN_ID || '').trim();

  return {
    admin: {
      username: 'ADMIN_tanel9990',
      salt: defaultCreds.salt,
      passwordHash: defaultCreds.hash,
      isDefault: true,
    },
    settings: {
      brandName: 'Pomp Net Mohammad',
      serverHost: hostFromEnv,
      inboundPort: 443,
      wsPath,
      panelPath: sanitizePanelPath(process.env.PANEL_PATH),
      camouflageUrl: 'https://www.cloudflare.com',
      killSwitch: false,
      proxyIp: (process.env.PROXY_IP || '').trim() || 'cdn.xn--b6gac.eu.org',
      enableVless: true,
      enableTrojan: true,
      wsEarlyData: true,
      muxEnabled: false,
      muxConcurrency: 8,
      defaultFingerprint: 'chrome',
      defaultAlpn: 'h2,http/1.1',
      tlsMask: 'modern',
      fragment: {
        enabled: true,
        packets: 'tlshello',
        length: '100-200',
        interval: '10-20',
      },
      routing: {
        remoteDns: 'https://1.1.1.1/dns-query',
        bypassIran: true,
        blockAds: true,
        aiRouting: true,
        warpEnabled: false,
        warpLicenseKey: '',
      },
      telegramBot: {
        enabled: Boolean(runtimeTelegramBotToken),
        botTokenSet: Boolean(runtimeTelegramBotToken),
        botTokenPreview: runtimeTelegramBotToken ? `${runtimeTelegramBotToken.slice(0, 6)}...` : '',
        adminChatId: envAdminChatId,
        webhookSecret: crypto.randomBytes(12).toString('hex'),
        notifyLogins: true,
        notifyNewClients: true,
        allowPublicConfigCreation: false,
        trialQuotaGb: 10,
        trialDays: 7,
      },
      githubMirror: {
        repo: 'PompNetMohammadOfficial/pompnet-subs',
        branch: 'main',
        lastSyncedAt: null,
      },
      chainProxy: {
        enabled: false,
        type: 'socks5',
        server: '',
        port: 1080,
        username: '',
        password: '',
      },
      railwayMonthlyCreditUsd: 5.0,
      railwayUsedCreditUsd: 1.38,
      telegramChannel: '@pompnet',
      telegramGroup: '@pompnett',
      telegramSupport: '@NovaTunneli',
      githubUrl: 'https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare',
      xrayVersion: '1.8.24',
      xrayRunning: true,
    },
    clients: [
      {
        id: 'cli_mohammad_vip',
        name: 'Mohammad-VIP',
        uuid: '8f4c12a0-7d3e-4b9a-9c12-4e7a8b10f301',
        subToken: 'pompnet_vip_mohammad01',
        enabled: true,
        quotaBytes: 150 * 1024 ** 3,
        usedBytes: 42.6 * 1024 ** 3,
        uploadBytes: 8.4 * 1024 ** 3,
        downloadBytes: 34.2 * 1024 ** 3,
        expiresAt: new Date(now + 28 * dayMs).toISOString(),
        maxConnections: 4,
        createdAt: new Date(now - 12 * dayMs).toISOString(),
        lastSeenAt: new Date(now - 4 * 60 * 1000).toISOString(),
        note: 'Primary personal & channel showcase line',
        protocol: 'both',
      },
      {
        id: 'cli_channel_demo',
        name: 'PompNet-Channel-01',
        uuid: '3b91e742-1c84-4a5f-b219-9a40c3e71822',
        subToken: 'pompnet_channel_demo02',
        enabled: true,
        quotaBytes: 80 * 1024 ** 3,
        usedBytes: 24.8 * 1024 ** 3,
        uploadBytes: 4.1 * 1024 ** 3,
        downloadBytes: 20.7 * 1024 ** 3,
        expiresAt: new Date(now + 19 * dayMs).toISOString(),
        maxConnections: 2,
        createdAt: new Date(now - 8 * dayMs).toISOString(),
        lastSeenAt: new Date(now - 19 * 60 * 1000).toISOString(),
        note: 'Telegram @pompnet subscriber key',
        protocol: 'both',
      },
      {
        id: 'cli_novatunnel_pro',
        name: 'NovaTunneli-Pro',
        uuid: 'c70e5411-9a22-4f88-81e3-55d20f9b6144',
        subToken: 'novatunneli_pro_9921',
        enabled: true,
        quotaBytes: 0,
        usedBytes: 63.4 * 1024 ** 3,
        uploadBytes: 14.9 * 1024 ** 3,
        downloadBytes: 48.5 * 1024 ** 3,
        expiresAt: null,
        maxConnections: 6,
        createdAt: new Date(now - 21 * dayMs).toISOString(),
        lastSeenAt: new Date(now - 2 * 60 * 1000).toISOString(),
        note: 'Admin unlimited high-speed tunnel',
        protocol: 'both',
      },
      {
        id: 'cli_group_trial',
        name: 'PompNett-Group-Trial',
        uuid: 'e12b8893-6d44-41c7-a309-11f48e20c790',
        subToken: 'pompnett_trial_4480',
        enabled: false,
        quotaBytes: 20 * 1024 ** 3,
        usedBytes: 19.9 * 1024 ** 3,
        uploadBytes: 3.2 * 1024 ** 3,
        downloadBytes: 16.7 * 1024 ** 3,
        expiresAt: new Date(now + 3 * dayMs).toISOString(),
        maxConnections: 1,
        createdAt: new Date(now - 14 * dayMs).toISOString(),
        lastSeenAt: new Date(now - 2 * dayMs).toISOString(),
        note: 'Group test profile (@pompnett)',
        protocol: 'vless',
      },
    ],
    nodes: [
      {
        id: 'node_cf_mci',
        name: '💎 Pomp Net Mohammad · 🚀 همراه اول (MCI Clean)',
        address: '104.16.148.6',
        port: 443,
        tls: true,
        sni: hostFromEnv,
        host: hostFromEnv,
        path: `${wsPath}?ed=2560`,
        transport: 'ws',
        fingerprint: 'chrome',
        alpn: 'h2,http/1.1',
        enabled: true,
        tag: 'MCI',
        protocol: 'vless',
      },
      {
        id: 'node_cf_mtn',
        name: '💎 Pomp Net Mohammad · ⚡ ایرانسل (Irancell Clean)',
        address: '104.18.2.161',
        port: 443,
        tls: true,
        sni: hostFromEnv,
        host: hostFromEnv,
        path: `${wsPath}?ed=2560`,
        transport: 'ws',
        fingerprint: 'chrome',
        alpn: 'h2,http/1.1',
        enabled: true,
        tag: 'Irancell',
        protocol: 'vless',
      },
      {
        id: 'node_cf_rightel',
        name: '💎 Pomp Net Mohammad · 🛡️ رایتل (Rightel Clean)',
        address: '104.21.32.1',
        port: 443,
        tls: true,
        sni: hostFromEnv,
        host: hostFromEnv,
        path: `${wsPath}?ed=2560`,
        transport: 'ws',
        fingerprint: 'chrome',
        alpn: 'h2,http/1.1',
        enabled: true,
        tag: 'Rightel',
        protocol: 'trojan',
      },
      {
        id: 'node_cf_wifi',
        name: '💎 Pomp Net Mohammad · 🌐 مخابرات و وای‌فای (Wi-Fi)',
        address: '104.17.147.22',
        port: 443,
        tls: true,
        sni: hostFromEnv,
        host: hostFromEnv,
        path: `${wsPath}?ed=2560`,
        transport: 'ws',
        fingerprint: 'chrome',
        alpn: 'h2,http/1.1',
        enabled: true,
        tag: 'Wi-Fi',
        protocol: 'vless',
      },
      {
        id: 'node_cf_trojan_2053',
        name: '💎 Pomp Net Mohammad · 🛡️ تروجان توربو (Trojan 2053)',
        address: '104.17.24.18',
        port: 2053,
        tls: true,
        sni: hostFromEnv,
        host: hostFromEnv,
        path: `${wsPath}?ed=2560`,
        transport: 'ws',
        fingerprint: 'firefox',
        alpn: 'h2,http/1.1',
        enabled: true,
        tag: 'Trojan',
        protocol: 'trojan',
      },
      {
        id: 'node_worker_origin',
        name: '💎 Pomp Net Mohammad · 🌐 اتصال مستقیم ورکر (Worker Direct)',
        address: hostFromEnv,
        port: 443,
        tls: true,
        sni: hostFromEnv,
        host: hostFromEnv,
        path: `${wsPath}?ed=2560`,
        transport: 'ws',
        fingerprint: 'randomized',
        alpn: 'h2,http/1.1',
        enabled: true,
        tag: 'Worker',
        protocol: 'vless',
      },
    ],
    logs: [
      {
        id: 'log_init_1',
        timestamp: new Date(now - 3600 * 1000).toISOString(),
        type: 'system',
        message: 'Pomp Net Mohammad engine initialized (VLESS + Trojan + Fragment)',
      },
      {
        id: 'log_init_2',
        timestamp: new Date(now - 1200 * 1000).toISOString(),
        type: 'node',
        message: '4 Cloudflare Edge endpoints synced to /sub subscription compiler',
      },
    ],
  };
}

function ensureDatabase(): PanelDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as PanelDatabase;
    const defaults = createInitialDatabase();
    const prevBot = parsed.settings?.telegramBot;
    const prevTokenSet = Boolean(prevBot?.botTokenSet);
    const hasEnvToken = Boolean(runtimeTelegramBotToken);
    const envAdminId = (process.env.TELEGRAM_ADMIN_ID || '').trim();

    parsed.settings = {
      ...defaults.settings,
      ...parsed.settings,
      wsPath: sanitizeWsPath(parsed.settings?.wsPath),
      serverHost:
        parsed.settings?.serverHost && !/\s/.test(parsed.settings.serverHost)
          ? parsed.settings.serverHost
          : defaults.settings.serverHost,
      fragment: {...defaults.settings.fragment, ...(parsed.settings?.fragment || {})},
      routing: {...defaults.settings.routing, ...(parsed.settings?.routing || {})},
      telegramBot: {
        ...defaults.settings.telegramBot!,
        ...(prevBot || {}),
        enabled: !prevTokenSet && hasEnvToken ? true : Boolean(prevBot?.enabled),
        adminChatId: (prevBot?.adminChatId || '').trim() || envAdminId,
        botTokenSet: hasEnvToken,
        botTokenPreview: runtimeTelegramBotToken ? `${runtimeTelegramBotToken.slice(0, 6)}...` : '',
      },
      githubMirror: {...defaults.settings.githubMirror!, ...(parsed.settings?.githubMirror || {})},
      chainProxy: {...defaults.settings.chainProxy!, ...(parsed.settings?.chainProxy || {})},
    };
    if (!Array.isArray(parsed.logs)) {
      parsed.logs = defaults.logs;
    }
    if (!Array.isArray(parsed.customers)) {
      parsed.customers = [];
    }
    if (!Array.isArray(parsed.sessions)) {
      parsed.sessions = [];
    }
    return parsed;
  } catch {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }
}

function saveDatabase(db: PanelDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

let db: PanelDatabase = ensureDatabase();

function appendLog(type: ActivityLogEntry['type'], message: string): void {
  db.logs.unshift({
    id: `log_${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    type,
    message,
  });
  if (db.logs.length > 40) {
    db.logs = db.logs.slice(0, 40);
  }
}

function getEffectiveAdminEnv(): {envUser: string; envPass: string; envLocked: boolean} {
  const rawUser = (process.env.ADMIN_USER || '').trim();
  const rawPass = (process.env.ADMIN_PASS || process.env.POMP_ADMIN_KEY || '').trim();
  const envUser = rawUser || (rawPass ? 'ADMIN_tanel9990' : '');
  return {envUser, envPass: rawPass, envLocked: Boolean(envUser && rawPass)};
}

function sanitizeCustomer(customer: StoredCustomer) {
  return {
    id: customer.id,
    username: customer.username,
    role: 'customer' as const,
    status: customer.status,
    note: customer.note || '',
    createdAt: customer.createdAt,
    lastLoginAt: customer.lastLoginAt || null,
  };
}

function ensureCustomerAndSessionArrays(): void {
  if (!Array.isArray(db.customers)) db.customers = [];
  if (!Array.isArray(db.sessions)) db.sessions = [];
}

function signToken(
  username: string,
  role: UserRole = 'admin',
  customerId: string | null = null,
  ttlMs = 30 * 24 * 60 * 60 * 1000,
): string {
  ensureCustomerAndSessionArrays();
  const jti = crypto.randomUUID();
  const iat = Date.now();
  const exp = iat + ttlMs;
  const payload = Buffer.from(
    JSON.stringify({sub: username, jti, role, cid: customerId, iat, exp}),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  db.sessions!.unshift({
    jti,
    subject: username,
    role,
    customerId,
    expiresAt: exp,
    revokedAt: null,
    createdAt: new Date(iat).toISOString(),
  });
  if (db.sessions!.length > 500) {
    db.sessions = db.sessions!.slice(0, 500);
  }
  saveDatabase(db);
  return `${payload}.${sig}`;
}

function revokeSessionByJti(jti: string): void {
  ensureCustomerAndSessionArrays();
  const sess = db.sessions!.find((s) => s.jti === jti);
  if (sess && sess.revokedAt === null) {
    sess.revokedAt = Date.now();
    saveDatabase(db);
  }
}

function revokeCustomerSessionsNode(customerId: string): void {
  ensureCustomerAndSessionArrays();
  const now = Date.now();
  let changed = false;
  for (const s of db.sessions!) {
    if (s.customerId === customerId && s.revokedAt === null) {
      s.revokedAt = now;
      changed = true;
    }
  }
  if (changed) saveDatabase(db);
}

function isRequestHttps(req: Request): boolean {
  const fwd = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || fwd.includes('https');
}

function readCookieNode(req: Request, name: string): string {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return '';
}

function makeSessionCookieHeader(token: string, isHttps: boolean, remember = true): string {
  const parts = [
    `pompnet_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (remember) parts.push('Max-Age=2592000');
  if (isHttps) {
    parts.push('Secure');
    parts.push('Partitioned');
  }
  return parts.join('; ');
}

function makeClearCookieHeader(isHttps: boolean): string {
  const parts = [
    'pompnet_session=',
    'Path=/',
    'HttpOnly',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure');
    parts.push('Partitioned');
  }
  return parts.join('; ');
}

function verifyToken(token: string): SessionIdentity | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeCompareString(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      jti?: string;
      role?: string;
      cid?: string | null;
      exp?: number;
    };
    if (!parsed.sub || !parsed.jti || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return {
      sub: parsed.sub,
      jti: parsed.jti,
      role: parsed.role === 'customer' ? 'customer' : 'admin',
      customerId: parsed.cid || undefined,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

function resolveAuthenticatedSession(req: Request): {identity: SessionIdentity; token: string} | null {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : readCookieNode(req, 'pompnet_session');
  if (!token) return null;
  const verified = verifyToken(token);
  if (!verified) return null;
  ensureCustomerAndSessionArrays();
  const sess = db.sessions!.find((s) => s.jti === verified.jti);
  if (!sess || sess.revokedAt !== null || sess.expiresAt < Date.now()) return null;
  if (verified.role === 'customer' && verified.customerId) {
    const customer = db.customers!.find((c) => c.id === verified.customerId);
    if (!customer || customer.status !== 'active') return null;
  }
  return {identity: verified, token};
}

function requireAnySession(req: Request, res: Response, next: NextFunction): void {
  const resolved = resolveAuthenticatedSession(req);
  if (!resolved) {
    res.status(401).json({error: 'Authentication required'});
    return;
  }
  (req as Request & {sessionUser?: SessionIdentity}).sessionUser = resolved.identity;
  next();
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const resolved = resolveAuthenticatedSession(req);
  if (!resolved) {
    res.status(401).json({error: 'Authentication required'});
    return;
  }
  if (resolved.identity.role !== 'admin') {
    res.status(403).json({error: 'Administrator privileges required'});
    return;
  }
  (req as Request & {sessionUser?: SessionIdentity}).sessionUser = resolved.identity;
  next();
}

function isClientActive(client: VpnClient): {active: boolean; reason: string} {
  if (db.settings.killSwitch) return {active: false, reason: 'kill_switch'};
  if (!client.enabled) return {active: false, reason: 'disabled'};
  if (client.quotaBytes > 0 && client.usedBytes >= client.quotaBytes) {
    return {active: false, reason: 'over_quota'};
  }
  if (client.expiresAt && new Date(client.expiresAt).getTime() <= Date.now()) {
    return {active: false, reason: 'expired'};
  }
  return {active: true, reason: 'active'};
}

function formatConfigRemark(nodeName: string, protoLabel: string, clientName: string): string {
  const normalized = nodeName.toLowerCase();
  const base = normalized.includes('pomp net') ? nodeName : `💎 Pomp Net Mohammad ⚡ ${nodeName}`;
  return `${base} [${protoLabel}] · ${clientName}`;
}

function buildClientUris(client: VpnClient, nodes: ProxyNode[], defaultHost: string): string[] {
  const uris: string[] = [];
  const allowVless = db.settings.enableVless && client.protocol !== 'trojan';
  const allowTrojan = db.settings.enableTrojan && client.protocol !== 'vless';
  const earlyData = db.settings.wsEarlyData !== false;

  for (const node of nodes) {
    const nodeProto = node.protocol || 'vless';
    const params = new URLSearchParams();
    if (nodeProto === 'vless') {
      params.set('encryption', 'none');
    }
    params.set('type', node.transport);
    params.set('security', node.tls ? 'tls' : 'none');

    if (node.tls) {
      params.set('sni', node.sni || defaultHost);
      params.set('fp', node.fingerprint || db.settings.defaultFingerprint || 'chrome');
      const effectiveAlpn = node.alpn || db.settings.defaultAlpn || 'h2,http/1.1';
      if (effectiveAlpn) params.set('alpn', effectiveAlpn);
    }

    if (node.transport === 'ws' || node.transport === 'xhttp') {
      params.set('host', node.host || defaultHost);
      const basePath = node.path || db.settings.wsPath;
      params.set('path', earlyData && !basePath.includes('ed=') ? `${basePath}?ed=2560` : basePath);
    } else if (node.transport === 'grpc') {
      params.set('serviceName', (node.path || '/pompnet-grpc').replace(/^\//, ''));
      if (nodeProto === 'vless') params.set('mode', 'gun');
    }

    if (db.settings.fragment.enabled) {
      params.set(
        'fragment',
        `${db.settings.fragment.length},${db.settings.fragment.interval},${db.settings.fragment.packets}`,
      );
    }

    if (nodeProto === 'vless' && allowVless) {
      const remark = encodeURIComponent(formatConfigRemark(node.name, '⚡ VLESS', client.name));
      uris.push(`vless://${client.uuid}@${node.address}:${node.port}?${params.toString()}#${remark}`);
    } else if (nodeProto === 'trojan' && allowTrojan) {
      const remark = encodeURIComponent(formatConfigRemark(node.name, '🛡️ Trojan', client.name));
      uris.push(
        `trojan://${encodeURIComponent(client.uuid)}@${node.address}:${node.port}?${params.toString()}#${remark}`,
      );
    }
  }

  return uris;
}

function buildClashYaml(client: VpnClient, nodes: ProxyNode[], defaultHost: string): string {
  const chain = db.settings.chainProxy;
  const useChain = Boolean(chain?.enabled && chain.server.trim());

  const proxies = nodes.map((node) => {
    const nodeProto = node.protocol || 'vless';
    const protoLabel = nodeProto === 'trojan' ? '🛡️ Trojan' : '⚡ VLESS';
    const safeName = formatConfigRemark(node.name, protoLabel, client.name).replace(/"/g, "'");
    const host = node.host || defaultHost;
    const sni = node.sni || defaultHost;
    const alpnLines = node.tls
      ? [
          `    alpn:`,
          ...(node.alpn || db.settings.defaultAlpn || 'h2,http/1.1')
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean)
            .map((a) => `      - ${a}`),
        ]
      : [];
    const lines = [
      `  - name: "${safeName}"`,
      `    type: ${nodeProto}`,
      `    server: ${node.address}`,
      `    port: ${node.port}`,
      nodeProto === 'trojan' ? `    password: "${client.uuid}"` : `    uuid: ${client.uuid}`,
      `    udp: true`,
      `    tls: ${node.tls}`,
      nodeProto === 'trojan' ? `    sni: ${sni}` : `    servername: ${sni}`,
      `    client-fingerprint: ${node.fingerprint || db.settings.defaultFingerprint || 'chrome'}`,
      ...alpnLines,
      `    network: ${node.transport === 'xhttp' ? 'ws' : node.transport}`,
      ...(useChain ? [`    dialer-proxy: "💎 Pomp Net Relay"`] : []),
    ];
    if (node.transport === 'ws' || node.transport === 'xhttp') {
      lines.push(`    ws-opts:`);
      lines.push(`      path: "${node.path || db.settings.wsPath}"`);
      if (db.settings.wsEarlyData !== false) {
        lines.push(`      max-early-data: 2560`);
        lines.push(`      early-data-header-name: Sec-WebSocket-Protocol`);
      }
      lines.push(`      headers:`);
      lines.push(`        Host: "${host}"`);
    } else if (node.transport === 'grpc') {
      lines.push(`    grpc-opts:`);
      lines.push(`      grpc-service-name: "${(node.path || 'pompnet-grpc').replace(/^\//, '')}"`);
    }
    return {safeName, yaml: lines.join('\n')};
  });

  const relayBlock = useChain && chain
    ? [
        `  - name: "💎 Pomp Net Relay"`,
        `    type: ${chain.type}`,
        `    server: ${chain.server.trim()}`,
        `    port: ${chain.port}`,
        ...(chain.username ? [`    username: "${chain.username}"`] : []),
        ...(chain.password ? [`    password: "${chain.password}"`] : []),
        `    udp: true`,
      ].join('\n')
    : '';

  const namesList = proxies.map((p) => `      - "${p.safeName}"`).join('\n');
  const rules: string[] = [];
  if (db.settings.routing.blockAds) {
    rules.push(`  - GEOSITE,category-ads-all,REJECT`);
  }
  if (db.settings.routing.aiRouting !== false) {
    for (const d of AI_ROUTING_DOMAINS) {
      rules.push(`  - DOMAIN-SUFFIX,${d},💎 Pomp Net Auto ⚡`);
    }
  }
  if (db.settings.routing.bypassIran) {
    rules.push(`  - GEOSITE,ir,DIRECT`);
    rules.push(`  - GEOIP,IR,DIRECT,no-resolve`);
  }
  rules.push(`  - MATCH,🔥 Pomp Net Mohammad`);

  return [
    `# ${db.settings.brandName} — Universal Clash Meta Config (VLESS + Trojan)`,
    `# Channel: ${db.settings.telegramChannel} | Group: ${db.settings.telegramGroup} | Support: ${db.settings.telegramSupport}`,
    `mixed-port: 7890`,
    `allow-lan: false`,
    `mode: rule`,
    `log-level: warning`,
    `dns:`,
    `  enable: true`,
    `  nameserver:`,
    `    - ${db.settings.routing.remoteDns}`,
    `proxies:`,
    ...(relayBlock ? [relayBlock] : []),
    proxies.map((p) => p.yaml).join('\n'),
    `proxy-groups:`,
    `  - name: "💎 Pomp Net Auto ⚡"`,
    `    type: url-test`,
    `    url: "https://www.gstatic.com/generate_204"`,
    `    interval: 300`,
    `    proxies:`,
    namesList,
    `  - name: "🔥 Pomp Net Mohammad"`,
    `    type: select`,
    `    proxies:`,
    `      - "💎 Pomp Net Auto ⚡"`,
    namesList,
    `rules:`,
    ...rules,
  ].join('\n');
}

function buildSingBoxJson(client: VpnClient, nodes: ProxyNode[], defaultHost: string): string {
  const chain = db.settings.chainProxy;
  const useChain = Boolean(chain?.enabled && chain.server.trim());

  const outbounds = nodes.map((node) => {
    const nodeProto = node.protocol || 'vless';
    const out: Record<string, unknown> = {
      type: nodeProto,
      tag: formatConfigRemark(node.name, nodeProto.toUpperCase(), client.name),
      server: node.address,
      server_port: node.port,
      ...(nodeProto === 'trojan' ? {password: client.uuid} : {uuid: client.uuid}),
      ...(useChain ? {detour: 'chain-relay'} : {}),
    };
    if (node.tls) {
      const alpnList = (node.alpn || db.settings.defaultAlpn || 'h2,http/1.1')
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
      out.tls = {
        enabled: true,
        server_name: node.sni || defaultHost,
        alpn: alpnList,
        utls: {enabled: true, fingerprint: node.fingerprint || db.settings.defaultFingerprint || 'chrome'},
      };
    }
    if (node.transport === 'ws' || node.transport === 'xhttp') {
      out.transport = {
        type: 'ws',
        path: node.path || db.settings.wsPath,
        headers: {Host: node.host || defaultHost},
      };
    } else if (node.transport === 'grpc') {
      out.transport = {
        type: 'grpc',
        service_name: (node.path || 'pompnet-grpc').replace(/^\//, ''),
      };
    }
    if (db.settings.fragment.enabled) {
      out.tls_fragment = {
        enabled: true,
        size: db.settings.fragment.length,
        sleep: db.settings.fragment.interval,
      };
    }
    if (db.settings.muxEnabled) {
      out.multiplex = {
        enabled: true,
        protocol: 'h2mux',
        max_connections: 2,
        min_streams: db.settings.muxConcurrency || 8,
        padding: true,
      };
    }
    return out;
  });

  const extraOutbounds: Array<Record<string, unknown>> = [];
  if (useChain && chain) {
    extraOutbounds.push({
      type: chain.type,
      tag: 'chain-relay',
      server: chain.server.trim(),
      server_port: chain.port,
      ...(chain.username ? {username: chain.username} : {}),
      ...(chain.password ? {password: chain.password} : {}),
    });
  }

  const routeRules: Array<Record<string, unknown>> = [];
  if (db.settings.routing.blockAds) {
    routeRules.push({geosite: 'category-ads-all', outbound: 'block'});
  }
  if (db.settings.routing.aiRouting !== false) {
    routeRules.push({domain_suffix: AI_ROUTING_DOMAINS, outbound: '💎 Pomp Net Mohammad'});
  }
  if (db.settings.routing.bypassIran) {
    routeRules.push({geosite: 'ir', outbound: 'direct'});
    routeRules.push({geoip: 'ir', outbound: 'direct'});
  }

  return JSON.stringify(
    {
      log: {level: 'warn'},
      dns: {servers: [{tag: 'remote', address: db.settings.routing.remoteDns}]},
      outbounds: [
        {
          type: 'selector',
          tag: '💎 Pomp Net Mohammad',
          outbounds: outbounds.map((o) => o.tag),
        },
        ...outbounds,
        ...extraOutbounds,
        {type: 'direct', tag: 'direct'},
        {type: 'block', tag: 'block'},
      ],
      route: {rules: routeRules},
    },
    null,
    2,
  );
}

function resolveCipherSuiteMask(mask?: string): string | undefined {
  if (mask === 'tls13') {
    return 'TLS_AES_128_GCM_SHA256:TLS_CHACHA20_POLY1305_SHA256:TLS_AES_256_GCM_SHA384';
  }
  if (mask === 'chrome') {
    return 'TLS_AES_128_GCM_SHA256:TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256:TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256';
  }
  if (mask === 'firefox') {
    return 'TLS_AES_128_GCM_SHA256:TLS_CHACHA20_POLY1305_SHA256:TLS_AES_256_GCM_SHA384:TLS_ECDHE_ECDSA_WITH_CHACHA20_POLY1305_SHA256';
  }
  return undefined;
}

function buildVjsonConfig(client: VpnClient, nodes: ProxyNode[], defaultHost: string): string {
  const earlyDataSuffix = db.settings.wsEarlyData !== false ? '?ed=2560' : '';
  const cipherSuites = resolveCipherSuiteMask(db.settings.tlsMask);

  const proxyOutbounds = nodes.map((node, idx) => {
    const nodeProto = node.protocol || 'vless';
    const tag = idx === 0 ? 'proxy' : `proxy-${idx + 1}`;
    const sni = node.sni || defaultHost;
    const host = node.host || defaultHost;
    const basePath = node.path || db.settings.wsPath;
    const wsPath = earlyDataSuffix && !basePath.includes('ed=') ? `${basePath}${earlyDataSuffix}` : basePath;
    const alpnList = (node.alpn || db.settings.defaultAlpn || 'h2,http/1.1')
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);

    const streamSettings: Record<string, unknown> = {
      network: node.transport === 'xhttp' ? 'ws' : node.transport,
      security: node.tls ? 'tls' : 'none',
    };
    if (node.tls) {
      streamSettings.tlsSettings = {
        serverName: sni,
        fingerprint: node.fingerprint || db.settings.defaultFingerprint || 'chrome',
        alpn: alpnList,
        ...(cipherSuites ? {cipherSuites} : {}),
      };
    }
    if (node.transport === 'ws' || node.transport === 'xhttp') {
      streamSettings.wsSettings = {
        path: wsPath,
        headers: {Host: host},
      };
    } else if (node.transport === 'grpc') {
      streamSettings.grpcSettings = {
        serviceName: (node.path || 'pompnet-grpc').replace(/^\//, ''),
      };
    }
    if (db.settings.fragment.enabled) {
      streamSettings.sockopt = {
        dialerProxy: 'fragment',
        tcpKeepAliveIdle: 100,
      };
    }

    return {
      tag,
      protocol: nodeProto,
      settings:
        nodeProto === 'trojan'
          ? {servers: [{address: node.address, port: node.port, password: client.uuid}]}
          : {
              vnext: [
                {
                  address: node.address,
                  port: node.port,
                  users: [{id: client.uuid, encryption: 'none'}],
                },
              ],
            },
      streamSettings,
      mux: {
        enabled: Boolean(db.settings.muxEnabled),
        concurrency: db.settings.muxEnabled ? db.settings.muxConcurrency || 8 : -1,
      },
    };
  });

  const outbounds: Array<Record<string, unknown>> = [...proxyOutbounds];
  if (db.settings.fragment.enabled) {
    outbounds.push({
      tag: 'fragment',
      protocol: 'freedom',
      settings: {
        domainStrategy: 'AsIs',
        fragment: {
          packets: db.settings.fragment.packets || 'tlshello',
          length: db.settings.fragment.length || '100-200',
          interval: db.settings.fragment.interval || '10-20',
        },
      },
    });
  }
  outbounds.push({tag: 'direct', protocol: 'freedom'});
  outbounds.push({tag: 'block', protocol: 'blackhole'});

  const rules: Array<Record<string, unknown>> = [];
  if (db.settings.routing.blockAds) {
    rules.push({type: 'field', domain: ['geosite:category-ads-all'], outboundTag: 'block'});
  }
  if (db.settings.routing.aiRouting !== false && proxyOutbounds.length > 0) {
    rules.push({
      type: 'field',
      domain: AI_ROUTING_DOMAINS.map((d) => `domain:${d}`),
      outboundTag: 'proxy',
    });
  }
  if (db.settings.routing.bypassIran) {
    rules.push({type: 'field', domain: ['geosite:ir'], outboundTag: 'direct'});
    rules.push({type: 'field', ip: ['geoip:ir', 'geoip:private'], outboundTag: 'direct'});
  }

  return JSON.stringify(
    {
      remarks: `🔥 ${db.settings.brandName} · ${client.name} (Xray vJSON)`,
      log: {loglevel: 'warning'},
      dns: {servers: [db.settings.routing.remoteDns || 'https://1.1.1.1/dns-query', 'localhost']},
      inbounds: [
        {tag: 'socks-in', port: 10808, listen: '127.0.0.1', protocol: 'socks', settings: {udp: true}},
        {tag: 'http-in', port: 10809, listen: '127.0.0.1', protocol: 'http'},
      ],
      outbounds,
      routing: {domainStrategy: 'IPIfNonMatch', rules},
    },
    null,
    2,
  );
}

function computeMetrics(): SystemMetrics {
  const totalMem = Math.round(os.totalmem() / (1024 * 1024));
  const usedMem = Math.round(process.memoryUsage().rss / (1024 * 1024));
  const loadAvg = Math.max(0, os.loadavg()[0] || 0);
  const cpuCount = Math.max(1, os.cpus().length);
  const cpuPercent = Math.min(100, Math.max(0, Math.round((loadAvg / cpuCount) * 100)));

  const activeClients = db.clients.filter((c) => isClientActive(c).active).length;
  const totalTrafficBytes = db.clients.reduce((acc, c) => acc + c.usedBytes, 0);
  const totalQuotaBytes = db.clients.reduce((acc, c) => acc + (c.quotaBytes || 0), 0);



  return {
    uptimeSeconds: Math.floor((Date.now() - SERVER_START_TIME) / 1000),
    nodeVersion: process.version,
    memoryUsedMb: usedMem,
    memoryTotalMb: totalMem,
    cpuLoadPercent: cpuPercent,
    xrayRunning: false,
    xrayVersion: db.settings.xrayVersion,
    activeClients,
    totalClients: db.clients.length,
    enabledNodes: db.nodes.filter((n) => n.enabled).length,
    totalTrafficBytes,
    totalQuotaBytes,
    telemetryAvailable: true,
    trafficSeries: [],
  };
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** idx).toFixed(idx >= 3 ? 2 : 1)} ${units[idx]}`;
}

function renderClientSubscriptionHtml(
  client: VpnClient,
  uris: string[],
  baseSubUrl: string,
  qrDataUrl = '',
): string {
  const status = isClientActive(client);
  const usedLabel = formatBytes(client.usedBytes);
  const remainingBytes = client.quotaBytes > 0 ? Math.max(0, client.quotaBytes - client.usedBytes) : 0;
  const quotaLabel = client.quotaBytes > 0 ? formatBytes(client.quotaBytes) : 'Unlimited';
  const remainingLabel = client.quotaBytes > 0 ? formatBytes(remainingBytes) : 'Unlimited';
  const pct =
    client.quotaBytes > 0 ? Math.min(100, Math.round((client.usedBytes / client.quotaBytes) * 100)) : 12;
  const daysLeft = client.expiresAt
    ? Math.max(0, Math.ceil((new Date(client.expiresAt).getTime() - Date.now()) / 86400000))
    : null;
  const expiryLabel = client.expiresAt
    ? new Date(client.expiresAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Never Expires';

  const safeName = escapeHtml(client.name);
  const safeBrand = escapeHtml(db.settings.brandName);
  const safeChannel = escapeHtml(db.settings.telegramChannel);
  const safeGroup = escapeHtml(db.settings.telegramGroup);
  const safeSupport = escapeHtml(db.settings.telegramSupport);
  const safeChannelHandle = escapeHtml(db.settings.telegramChannel.replace(/^@/, ''));
  const safeGroupHandle = escapeHtml(db.settings.telegramGroup.replace(/^@/, ''));
  const safeSupportHandle = escapeHtml(db.settings.telegramSupport.replace(/^@/, ''));
  const safeBaseUrl = escapeHtml(baseSubUrl);
  const encodedSubUrl = encodeURIComponent(baseSubUrl);
  const v2rayNgDeepLink = `v2rayng://install-sub?url=${encodedSubUrl}&name=${encodeURIComponent(`${db.settings.brandName} · ${client.name}`)}`;
  const hiddifyDeepLink = `hiddify://import/${encodedSubUrl}#${encodeURIComponent(client.name)}`;
  const allConfigsEncoded = escapeHtml(uris.join('\n'));

  const nodeBlocks = uris
    .map((uri, i) => {
      const safeUri = escapeHtml(uri);
      const proto = uri.startsWith('trojan://') ? 'TROJAN' : 'VLESS';
      const hashIdx = uri.indexOf('#');
      let remark = `Edge Node #${i + 1}`;
      if (hashIdx >= 0) {
        try {
          remark = decodeURIComponent(uri.slice(hashIdx + 1));
        } catch {
          remark = uri.slice(hashIdx + 1);
        }
      }
      return `<div class="node-row">
        <span class="node-index">#${i + 1}</span>
        <span class="proto-tag ${proto === 'TROJAN' ? 'proto-trojan' : 'proto-vless'}">${proto}</span>
        <div class="node-meta">
          <div class="node-name">${escapeHtml(remark)}</div>
          <code class="node-uri">${safeUri}</code>
        </div>
        <button class="copy-btn" data-uri="${safeUri}" onclick="copyUri(this)">Copy</button>
      </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeName} · ${safeBrand}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #03050c;
      color: #f8fafc; min-height: 100vh; padding: 14px 12px; position: relative; overflow-x: hidden;
      text-shadow: 0 1px 1px rgba(0, 0, 0, 1), 0 0 4px rgba(0, 0, 0, 0.98), 0 0 10px rgba(0, 0, 0, 0.92);
    }
    .bg-stage { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
    .bg-art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; object-position: center; }
    #fwCanvas { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; mix-blend-mode: screen; opacity: 0.78; }
    .container { max-width: 720px; margin: 0 auto; position: relative; z-index: 1; }
    .card {
      background: linear-gradient(155deg, rgba(3, 6, 18, 0.36) 0%, rgba(2, 5, 14, 0.46) 100%);
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      border: 1px solid rgba(255, 255, 255, 0.42);
      border-radius: 16px; padding: 16px 18px;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.52), 0 0 24px rgba(245, 158, 11, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.52);
    }
    .card svg { filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.9)); }
    .top-ribbon {
      display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
      padding-bottom: 10px; margin-bottom: 12px; border-bottom: 1px solid rgba(255, 255, 255, 0.28);
    }
    .ribbon-text {
      font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase;
      background: linear-gradient(90deg, #ffffff 0%, #bae6fd 40%, #fde68a 75%, #fb923c 100%);
      -webkit-background-clip: text; color: transparent;
    }
    .header { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
    .brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .shield { width: 34px; height: 34px; flex-shrink: 0; filter: drop-shadow(0 0 10px rgba(249, 115, 22, 0.6)); }
    h1 {
      font-size: 16px; font-weight: 800; letter-spacing: 0.05em;
      background: linear-gradient(90deg, #ffffff 0%, #bae6fd 38%, #fde68a 70%, #fb923c 100%);
      -webkit-background-clip: text; color: transparent;
    }
    .sub-meta { font-size: 11px; color: #e0f2fe; margin-top: 2px; font-weight: 600; }
    .status {
      font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 8px; white-space: nowrap;
      background: ${status.active ? 'rgba(6, 78, 59, 0.45)' : 'rgba(127, 29, 29, 0.48)'};
      border: 1px solid ${status.active ? 'rgba(52, 211, 153, 0.72)' : 'rgba(248, 113, 113, 0.72)'};
      color: ${status.active ? '#6ee7b7' : '#fca5a5'};
    }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 9px; margin-bottom: 12px; }
    .stat {
      background: rgba(3, 6, 18, 0.42); border: 1px solid rgba(255, 255, 255, 0.38);
      backdrop-filter: none;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.36);
      border-radius: 11px; padding: 9px 11px;
    }
    .stat-label { font-size: 10px; color: #fde68a; margin-bottom: 3px; font-weight: 700; }
    .stat-value { font-size: 13.5px; font-weight: 800; color: #ffffff; font-variant-numeric: tabular-nums; }
    .stat-sub { font-size: 10px; color: #e0f2fe; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .bar-bg { height: 7px; background: rgba(3, 6, 18, 0.48); border: 1px solid rgba(255,255,255,0.34); border-radius: 999px; overflow: hidden; margin-bottom: 14px; }
    .bar-fill { height: 100%; width: ${pct}%; background: linear-gradient(90deg, #38bdf8, #fbbf24, #f97316); box-shadow: 0 0 12px rgba(249, 115, 22, 0.65); }
    .section-title { font-size: 10.5px; font-weight: 800; color: #fde68a; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 7px; }
    .actions { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 14px; }
    .btn {
      padding: 6px 10px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.4);
      background: rgba(3, 6, 18, 0.42); color: #f8fafc; text-decoration: none;
      backdrop-filter: none;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34);
      font-size: 11px; font-weight: 700; cursor: pointer; transition: all 0.15s ease; white-space: nowrap;
    }
    .btn:hover { border-color: rgba(245, 158, 11, 0.9); background: rgba(245, 158, 11, 0.32); color: #ffffff; }
    .btn-primary {
      background: linear-gradient(90deg, #f59e0b, #ea580c);
      border-color: rgba(253, 224, 71, 0.8); color: #fff;
      box-shadow: 0 6px 18px rgba(249, 115, 22, 0.42);
    }
    .btn-sky {
      background: rgba(14, 165, 233, 0.32); border-color: rgba(56, 189, 248, 0.72); color: #f0f9ff;
    }
    .qr-panel {
      display: none; margin-bottom: 14px; padding: 12px; border-radius: 12px;
      background: rgba(3, 6, 18, 0.45); border: 1px solid rgba(251, 191, 36, 0.62);
      align-items: center; gap: 14px; flex-wrap: wrap;
    }
    .qr-panel.open { display: flex; }
    .qr-img { width: 152px; height: 152px; border-radius: 10px; border: 2px solid rgba(251, 191, 36, 0.72); background: #f8fafc; padding: 4px; }
    .nodes { display: flex; flex-direction: column; gap: 7px; }
    .node-row {
      display: flex; align-items: center; gap: 9px;
      background: rgba(3, 6, 18, 0.40); border: 1px solid rgba(255, 255, 255, 0.38);
      backdrop-filter: none;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34);
      border-radius: 10px; padding: 8px 11px;
    }
    .node-index { font-size: 10.5px; color: #fde68a; font-weight: 800; font-variant-numeric: tabular-nums; flex-shrink: 0; }
    .proto-tag {
      font-size: 9.5px; font-weight: 800; padding: 2px 6px; border-radius: 5px; flex-shrink: 0; letter-spacing: 0.04em;
    }
    .proto-vless { background: rgba(14, 165, 233, 0.32); border: 1px solid rgba(56, 189, 248, 0.68); color: #e0f2fe; }
    .proto-trojan { background: rgba(245, 158, 11, 0.32); border: 1px solid rgba(251, 191, 36, 0.68); color: #fef3c7; }
    .node-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .node-name { font-size: 11px; font-weight: 700; color: #ffffff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .node-uri { font-size: 10px; color: #e0f2fe; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .copy-btn {
      background: rgba(245, 158, 11, 0.32); border: 1px solid rgba(251, 191, 36, 0.72);
      color: #fef3c7; padding: 4px 10px; border-radius: 6px; font-size: 10.5px; font-weight: 700; cursor: pointer; flex-shrink: 0;
    }
    .copy-btn:hover { background: rgba(245, 158, 11, 0.48); color: #ffffff; }
    .footer {
      margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(255, 255, 255, 0.3);
      font-size: 11px; color: #e0f2fe; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px;
    }
    .footer-links { display: flex; flex-wrap: wrap; gap: 12px; }
    .footer a { color: #fde68a; text-decoration: none; font-weight: 700; }
  </style>
</head>
<body>
  <div class="bg-stage">
    <img class="bg-art" src="/assets/aistudio/file_00000000bfb88210997f12d65063ae40_110f0c26.png" alt="" referrerpolicy="no-referrer" />
  </div>
  <canvas id="fwCanvas"></canvas>
  <div class="container">
    <div class="card">
      <div class="top-ribbon">
        <span class="ribbon-text">Coded by Pomp Net Mohammad Team</span>
        <span style="font-size:10px;color:#bae6fd;font-weight:700;">Advanced Crystal Subscription</span>
      </div>

      <div class="header">
        <div class="brand">
          <svg class="shield" viewBox="0 0 48 48" fill="none">
            <path d="M24 3L6 10.5V23.5C6 34.4 13.7 43.3 24 46C34.3 43.3 42 34.4 42 23.5V10.5L24 3Z" fill="#090D18" stroke="url(#subGold)" stroke-width="2.4"/>
            <path d="M24.2 12C24.2 12 31.8 18.4 31.8 25.4C31.8 29.8 28.4 33.4 24 33.4C19.6 33.4 16.2 29.8 16.2 25.4C16.2 22.1 18.1 19 20.1 17C20.2 19.3 21.5 20.4 22.3 20.6C21.6 17.5 22.7 14.3 24.2 12Z" fill="url(#subFlame)"/>
            <defs>
              <linearGradient id="subGold" x1="6" y1="3" x2="42" y2="46"><stop stop-color="#FDE68A"/><stop offset="0.5" stop-color="#F97316"/><stop offset="1" stop-color="#38BDF8"/></linearGradient>
              <linearGradient id="subFlame" x1="24" y1="12" x2="24" y2="33.4"><stop stop-color="#FEF08A"/><stop offset="0.5" stop-color="#FB923C"/><stop offset="1" stop-color="#EA580C"/></linearGradient>
            </defs>
          </svg>
          <div style="min-width:0;">
            <h1>${safeBrand}</h1>
            <div class="sub-meta">${safeName} · VLESS + Trojan Edge Portal · ${uris.length} Nodes</div>
          </div>
        </div>
        <div class="status">${status.active ? '● Active Subscription' : `○ Inactive (${escapeHtml(status.reason)})`}</div>
      </div>

      <div class="stats">
        <div class="stat">
          <div class="stat-label">Traffic Used · مصرف</div>
          <div class="stat-value">${escapeHtml(usedLabel)}</div>
          <div class="stat-sub">Remaining: ${escapeHtml(remainingLabel)}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Traffic Limit · سقف</div>
          <div class="stat-value">${escapeHtml(quotaLabel)}</div>
          <div class="stat-sub">${client.quotaBytes > 0 ? `${pct}% used` : 'Fair unlimited'}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Device Limit · دستگاه</div>
          <div class="stat-value">${client.maxConnections || 2} Devices</div>
          <div class="stat-sub">Multi-CDN Edge</div>
        </div>
        <div class="stat">
          <div class="stat-label">Expiration · انقضا</div>
          <div class="stat-value">${escapeHtml(expiryLabel)}</div>
          <div class="stat-sub">${daysLeft !== null ? `${daysLeft} days left` : 'No expiry'}</div>
        </div>
      </div>

      <div class="bar-bg"><div class="bar-fill"></div></div>

      <div class="section-title">One-Click App Import &amp; Formats</div>
      <div class="actions">
        <a class="btn btn-primary" href="${escapeHtml(v2rayNgDeepLink)}">Open in v2rayNG</a>
        <a class="btn btn-primary" href="${escapeHtml(hiddifyDeepLink)}">Open in Hiddify</a>
        <a class="btn" href="${safeBaseUrl}?format=v2rayng">Base64 Sub</a>
        <a class="btn" href="${safeBaseUrl}?format=vjson">Xray JSON (vJSON)</a>
        <a class="btn" href="${safeBaseUrl}?format=clash">Clash Meta YAML</a>
        <a class="btn" href="${safeBaseUrl}?format=singbox">sing-box JSON</a>
        <a class="btn btn-sky" href="https://t.me/proxy?server=${encodeURIComponent(db.settings.serverHost || 'pompnet.workers.dev')}&port=443&secret=ee${'0'.repeat(30)}1" target="_blank" rel="noreferrer">Telegram Proxy ✈️</a>
        <button class="btn" type="button" onclick="copyTextBtn(this, '${safeBaseUrl}', 'Copy Sub URL')">Copy Sub URL</button>
        <button class="btn" type="button" id="copyAllBtn" data-all="${allConfigsEncoded}" onclick="copyAllNodes(this)">Copy All Nodes</button>
        ${qrDataUrl ? '<button class="btn btn-sky" type="button" onclick="toggleQr()">QR Code</button>' : ''}
      </div>

      ${
        qrDataUrl
          ? `<div id="qrPanel" class="qr-panel">
        <img class="qr-img" src="${qrDataUrl}" alt="Subscription QR Code" />
        <div style="flex:1;min-width:180px;">
          <div style="font-size:12px;font-weight:700;color:#fde68a;margin-bottom:4px;">Scan Universal Subscription QR</div>
          <div style="font-size:11px;color:#e0f2fe;line-height:1.5;margin-bottom:6px;">Scan with v2rayNG, Hiddify, Streisand, or Shadowrocket to import all ${uris.length} live endpoints automatically.</div>
          <code style="font-size:10px;color:#bae6fd;word-break:break-all;">${safeBaseUrl}</code>
        </div>
      </div>`
          : ''
      }

      <div class="section-title">Active Edge Configurations (${uris.length})</div>
      <div class="nodes">${nodeBlocks || '<div class="stat" style="font-size:11px;color:#fca5a5;">No active configurations available for this subscription.</div>'}</div>

      <div class="footer">
        <div class="footer-links">
          <span>Channel: <a href="https://t.me/${safeChannelHandle}" target="_blank" rel="noreferrer">${safeChannel}</a></span>
          <span>Group: <a href="https://t.me/${safeGroupHandle}" target="_blank" rel="noreferrer">${safeGroup}</a></span>
          <span>Support: <a href="https://t.me/${safeSupportHandle}" target="_blank" rel="noreferrer">${safeSupport}</a></span>
        </div>
        <span style="color:#fde68a;font-weight:700;">POMP NET MOHAMMAD</span>
      </div>
    </div>
  </div>
  <script>
    function copyUri(btn) {
      navigator.clipboard.writeText(btn.getAttribute('data-uri') || '');
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = 'Copy'; }, 1500);
    }
    function copyTextBtn(btn, val, label) {
      navigator.clipboard.writeText(val);
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = label; }, 1500);
    }
    function copyAllNodes(btn) {
      navigator.clipboard.writeText(btn.getAttribute('data-all') || '');
      btn.textContent = 'Copied All';
      setTimeout(function () { btn.textContent = 'Copy All Nodes'; }, 1500);
    }
    function toggleQr() {
      var el = document.getElementById('qrPanel');
      if (el) el.classList.toggle('open');
    }
    (function initFireWater() {
      var c = document.getElementById('fwCanvas');
      if (!c || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
      var ctx = c.getContext('2d');
      if (!ctx) return;
      var w = 0, h = 0, t = 0;
      function resize() { w = c.width = window.innerWidth; h = c.height = window.innerHeight; }
      resize(); window.addEventListener('resize', resize);
      var embers = Array.from({length: 20}, function (_, i) {
        return { x: (i / 20) * 0.72 + Math.random() * 0.14, y: 0.35 + Math.random() * 0.55, vx: (Math.random() - 0.5) * 0.00025, vy: 0.00035 + Math.random() * 0.0005, r: 1.2 + Math.random() * 2.2, a: 0.35 + Math.random() * 0.4, p: Math.random() * 6.28 };
      });
      var drops = Array.from({length: 14}, function (_, i) {
        return { x: 0.1 + (i / 14) * 0.8 + Math.random() * 0.05, y: 0.72 + Math.random() * 0.25, vy: 0.00045 + Math.random() * 0.0005, r: 1 + Math.random() * 1.8, a: 0.28 + Math.random() * 0.3 };
      });
      function draw() {
        requestAnimationFrame(draw);
        t += 0.014;
        ctx.clearRect(0, 0, w, h);
        for (var i = 0; i < 3; i++) {
          var y0 = h * (0.81 + i * 0.055);
          ctx.beginPath();
          for (var x = 0; x <= w; x += 28) {
            var y = y0 + Math.sin(x * 0.006 + t * (0.8 + i * 0.25) + i) * (3 + i * 1.2);
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = i === 1 ? 'rgba(251, 191, 36, 0.24)' : 'rgba(56, 189, 248, 0.26)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        embers.forEach(function (e) {
          e.y -= e.vy; e.x += e.vx + Math.sin(t + e.p) * 0.00018;
          if (e.y < 0.08) { e.y = 0.82; e.x = 0.12 + Math.random() * 0.6; }
          var px = e.x * w, py = e.y * h;
          ctx.fillStyle = 'rgba(251, 146, 60, ' + (e.a * (0.7 + 0.3 * Math.sin(t * 2 + e.p))).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(px, py, e.r, 0, 6.28); ctx.fill();
        });
        drops.forEach(function (d) {
          d.y += d.vy;
          if (d.y > 0.99) { d.y = 0.68; d.x = 0.1 + Math.random() * 0.8; }
          ctx.fillStyle = 'rgba(125, 211, 252, ' + d.a.toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(d.x * w, d.y * h, d.r, 0, 6.28); ctx.fill();
        });
      }
      draw();
    })();
  </script>
</body>
</html>`;
}

function parseUuidFromBuffer(buf: Buffer): string {
  const hex = buf.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function parseSocksAddressNode(
  buf: Buffer,
  atypIndex: number,
): {addressRemote: string; nextIndex: number} | null {
  const atyp = buf[atypIndex];
  let idx = atypIndex + 1;
  let addressRemote = '';

  if (atyp === 1) {
    if (buf.length < idx + 4) return null;
    addressRemote = `${buf[idx]}.${buf[idx + 1]}.${buf[idx + 2]}.${buf[idx + 3]}`;
    idx += 4;
  } else if (atyp === 3) {
    if (buf.length < idx + 1) return null;
    const domainLen = buf[idx];
    idx += 1;
    if (buf.length < idx + domainLen) return null;
    addressRemote = buf.subarray(idx, idx + domainLen).toString('utf8');
    idx += domainLen;
  } else if (atyp === 4) {
    if (buf.length < idx + 16) return null;
    const parts: string[] = [];
    for (let i = 0; i < 8; i++) {
      parts.push(buf.readUInt16BE(idx + i * 2).toString(16));
    }
    addressRemote = parts.join(':');
    idx += 16;
  } else {
    return null;
  }

  return {addressRemote, nextIndex: idx};
}

function parseTunnelHandshakeNode(
  buf: Buffer,
  dbInstance: PanelDatabase,
): {
  ok: boolean;
  error?: string;
  protocol?: 'vless' | 'trojan';
  client?: VpnClient;
  vlessVersion?: number;
  isUdp?: boolean;
  portRemote?: number;
  addressRemote?: string;
  rawDataIndex?: number;
} {
  // Check Trojan handshake: 56-byte ASCII hex SHA-224 + \r\n (bytes 56 == 13, 57 == 10)
  if (buf.length >= 66 && buf[56] === 0x0d && buf[57] === 0x0a) {
    if (!dbInstance.settings.enableTrojan) {
      return {ok: false, error: 'Trojan protocol disabled'};
    }
    const receivedHash = buf.subarray(0, 56).toString('utf8').toLowerCase();
    const matched = dbInstance.clients.find(
      (c) =>
        c.protocol !== 'vless' &&
        crypto.createHash('sha224').update(c.uuid).digest('hex') === receivedHash,
    );
    if (!matched || !isClientActive(matched).active) {
      return {ok: false, error: 'Unauthorized Trojan credential'};
    }
    const cmd = buf[58];
    if (cmd !== 1 && cmd !== 3) {
      return {ok: false, error: `Unsupported Trojan command ${cmd}`};
    }
    const addr = parseSocksAddressNode(buf, 59);
    if (!addr || buf.length < addr.nextIndex + 4) {
      return {ok: false, error: 'Invalid Trojan target address'};
    }
    const portRemote = buf.readUInt16BE(addr.nextIndex);
    const rawDataIndex = addr.nextIndex + 4;
    return {
      ok: true,
      protocol: 'trojan',
      client: matched,
      isUdp: cmd === 3,
      portRemote,
      addressRemote: addr.addressRemote,
      rawDataIndex,
    };
  }

  // Otherwise parse VLESS binary header
  if (buf.length < 24) {
    return {ok: false, error: 'Invalid VLESS header length'};
  }
  if (!dbInstance.settings.enableVless) {
    return {ok: false, error: 'VLESS protocol disabled'};
  }
  const vlessVersion = buf[0];
  const uuid = parseUuidFromBuffer(buf.subarray(1, 17));
  const optLength = buf[17];
  const command = buf[18 + optLength];
  if (command !== 1 && command !== 2) {
    return {ok: false, error: `Unsupported VLESS command: ${command}`};
  }
  const portIndex = 19 + optLength;
  const portRemote = buf.readUInt16BE(portIndex);
  const addr = parseSocksAddressNode(buf, portIndex + 2);
  if (!addr || !addr.addressRemote) {
    return {ok: false, error: 'Invalid VLESS target address'};
  }

  const matched = dbInstance.clients.find(
    (c) => c.protocol !== 'trojan' && c.uuid.toLowerCase() === uuid.toLowerCase(),
  );
  if (!matched || !isClientActive(matched).active) {
    return {ok: false, error: 'Unauthorized or quota exceeded'};
  }

  return {
    ok: true,
    protocol: 'vless',
    client: matched,
    vlessVersion,
    isUdp: command === 2,
    portRemote,
    addressRemote: addr.addressRemote,
    rawDataIndex: addr.nextIndex,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({limit: '1mb'}));

  app.get('/health', (_req: Request, res: Response) => {
    const adminEnv = getEffectiveAdminEnv();
    res.json({
      ok: true,
      service: 'pomp-net-mohammad',
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      d1: {configured: false, reachable: false},
      kv: {configured: false},
      adminEnvConfigured: adminEnv.envLocked,
    });
  });

  app.get(['/portal', '/portal/'], (_req: Request, res: Response) => {
    res
      .status(200)
      .type('text/html; charset=utf-8')
      .send(
        buildCustomerPortalHtml({
          brandName: db.settings.brandName || 'POMP NET MOHAMMAD',
          telegramChannel: db.settings.telegramChannel,
          telegramGroup: db.settings.telegramGroup,
          telegramSupport: db.settings.telegramSupport,
          githubUrl: db.settings.githubUrl,
          storageLabel: 'Local Panel DB',
        }),
      );
  });

  app.get(['/sync/dash', '/sync/dash/'], (_req: Request, res: Response, next: NextFunction) => {
    if (process.env.NODE_ENV === 'production') {
      res.sendFile(path.resolve(process.cwd(), 'dist', 'index.html'));
      return;
    }
    next();
  });

  app.get('/api/public/brand', (_req: Request, res: Response) => {
    res.json({
      brandName: 'POMP NET MOHAMMAD',
      displayName: db.settings.brandName || 'POMP NET MOHAMMAD',
      telegramChannel: db.settings.telegramChannel,
      telegramGroup: db.settings.telegramGroup,
      telegramSupport: db.settings.telegramSupport,
      githubUrl: db.settings.githubUrl,
      xrayVersion: db.settings.xrayVersion,
    });
  });

  app.all('/pg-sub/:token', async (req: Request, res: Response) => {
    const subToken = (req.params.token || '').trim();
    const upstreamBase = (process.env.PASARGUARD_BASE_URL || 'https://mohammadpompnetpanel.paroond.ir:8000')
      .trim()
      .replace(/\/+$/, '');
    res.setHeader('x-pompnet-subscription-source', 'pasarguard');

    if (!subToken || subToken === 'POMP_NET_INVALID_CONNECTIVITY_TEST_TOKEN') {
      res.status(404).json({ok: false, error: 'Invalid connectivity test token', token: subToken});
      return;
    }

    try {
      const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
      const upstreamUrl = `${upstreamBase}/sub/${encodeURIComponent(subToken)}${qs}`;
      const upstreamRes = await fetch(upstreamUrl, {
        method: req.method,
        headers: {
          'User-Agent': req.headers['user-agent'] || 'PompNet-Subscription-Gateway/1.0',
          Accept: req.headers['accept'] || '*/*',
        },
      });
      res.status(upstreamRes.status);
      upstreamRes.headers.forEach((val, key) => {
        if (!['content-encoding', 'content-length', 'transfer-encoding'].includes(key.toLowerCase())) {
          res.setHeader(key, val);
        }
      });
      res.setHeader('x-pompnet-subscription-source', 'pasarguard');
      const buf = Buffer.from(await upstreamRes.arrayBuffer());
      res.send(buf);
    } catch {
      res.status(404).json({ok: false, error: 'Upstream PasarGuard gateway unreachable'});
    }
  });

  const tgPendingDeploy = new Map<string, {locationCode: string; expiresAt: number}>();

  const buildColorfulTelegramMenu = (isAdmin: boolean) => ({
    inline_keyboard: [
      [{text: '⚡ ساخت کانفیگ فوری | VLESS & Trojan', callback_data: 'btn:create_config', style: 'success'}],
      [{text: '🚀 دیپلوی پنل کلودفلر با توکن', callback_data: 'btn:cf_deploy_start', style: 'primary'}],
      [{text: '🌍 لوکیشن‌های کلودفلر (Clean IP)', callback_data: 'btn:locations', style: 'primary'}],
      ...(isAdmin
        ? [
            [
              {text: '📊 وضعیت سرور | Status', callback_data: 'btn:status', style: 'primary'},
              {text: '👥 کاربران | Users', callback_data: 'btn:users', style: 'primary'},
            ],
            [{text: '🛡️ ضد بلاک: تغییر UUID و آی‌پی', callback_data: 'btn:antiblock', style: 'danger'}],
            [{text: '🔗 دریافت همه کانفیگ‌ها', callback_data: 'btn:all_configs', style: 'success'}],
          ]
        : []),
    ],
  });

  const stripTelegramButtonStyles = (markup?: Record<string, unknown>): Record<string, unknown> | undefined => {
    if (!markup || !Array.isArray(markup.inline_keyboard)) return markup;
    return {
      ...markup,
      inline_keyboard: (markup.inline_keyboard as Array<Array<Record<string, unknown>>>).map((row) =>
        row.map(({style: _ignored, ...rest}) => rest),
      ),
    };
  };

  const sendTelegramRich = async (
    chatId: string,
    text: string,
    replyMarkup?: Record<string, unknown>,
  ): Promise<boolean> => {
    const cleanId = chatId.trim();
    if (!runtimeTelegramBotToken || !cleanId) return false;
    try {
      const payload = {
        chat_id: cleanId,
        text,
        parse_mode: 'HTML',
        ...(replyMarkup ? {reply_markup: replyMarkup} : {}),
      };
      let tgRes = await fetch(`https://api.telegram.org/bot${runtimeTelegramBotToken}/sendMessage`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(4500),
      });
      if (!tgRes.ok && replyMarkup) {
        tgRes = await fetch(`https://api.telegram.org/bot${runtimeTelegramBotToken}/sendMessage`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            ...payload,
            reply_markup: stripTelegramButtonStyles(replyMarkup),
          }),
          signal: AbortSignal.timeout(4500),
        });
      }
      return tgRes.ok;
    } catch {
      return false;
    }
  };

  const sendTelegramText = async (chatId: string, text: string): Promise<boolean> =>
    sendTelegramRich(chatId, text);

  const answerTelegramCallback = async (callbackQueryId: string, text?: string): Promise<void> => {
    if (!runtimeTelegramBotToken || !callbackQueryId) return;
    try {
      await fetch(`https://api.telegram.org/bot${runtimeTelegramBotToken}/answerCallbackQuery`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({callback_query_id: callbackQueryId, ...(text ? {text} : {})}),
        signal: AbortSignal.timeout(3500),
      });
    } catch {
      // Zero-lock fail-safe: ignore Telegram network/timeout errors
    }
  };

  const notifyTelegramAdmins = (text: string): void => {
    const botCfg = db.settings.telegramBot;
    if (!botCfg?.enabled || !runtimeTelegramBotToken) return;
    const ids = (botCfg.adminChatId || '')
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const id of ids) {
      void sendTelegramText(id, text).catch(() => {});
    }
  };

  interface TelegramUpdate {
    update_id?: number;
    message?: {chat?: {id?: number | string}; from?: {username?: string; first_name?: string}; text?: string};
    callback_query?: {
      id?: string;
      from?: {username?: string; first_name?: string};
      message?: {chat?: {id?: number | string}};
      data?: string;
    };
  }

  let webhookRegisteredRuntime = false;
  let telegramPollingActive = false;
  let telegramPollingGeneration = 0;

  const registerTelegramBotCommands = async (token: string): Promise<void> => {
    if (!token) return;
    try {
      await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          commands: [
            {command: 'start', description: 'منوی شیشه‌ای رنگی پمپ نت محمد'},
            {command: 'deploy', description: 'دیپلوی پنل جدید روی لوکیشن‌های کلودفلر'},
            {command: 'locations', description: 'تغییر لوکیشن واقعی و Clean IP پنل'},
            {command: 'antiblock', description: 'تعویض فوری UUID و آی‌پی ضد بلاک'},
            {command: 'new', description: 'ساخت کاربر و کانفیگ VLESS/Trojan'},
            {command: 'config', description: 'دریافت لینک‌های اتصال'},
            {command: 'sub', description: 'دریافت لینک اشتراک /sub'},
            {command: 'status', description: 'وضعیت لحظه‌ای ترافیک و لبه'},
            {command: 'users', description: 'لیست کاربران پنل'},
            {command: 'toggle', description: 'فعال/غیرفعال کردن کاربر'},
          ],
        }),
        signal: AbortSignal.timeout(4500),
      });
    } catch {
      // Fail-safe: never crash panel if Telegram API unreachable
    }
  };

  const processTelegramUpdate = async (update: TelegramUpdate): Promise<void> => {
    const botCfg = db.settings.telegramBot;
    if (!botCfg?.enabled || !runtimeTelegramBotToken) return;

    const callback = update.callback_query;
    if (callback?.id) {
      await answerTelegramCallback(callback.id);
    }

    const chatId = String(update.message?.chat?.id || callback?.message?.chat?.id || '').trim();
    const rawText = String(update.message?.text || '').trim();
    const action = callback?.data ? callback.data : rawText;
    if (!chatId || !action) return;

    const allowedAdmins = (botCfg.adminChatId || '')
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const isAdmin = allowedAdmins.length === 0 || allowedAdmins.includes(chatId);
    const allowPublic = Boolean(botCfg.allowPublicConfigCreation);

    const sendConfigBundle = async (client: VpnClient, headerTitle: string) => {
      const enabledNodes = db.nodes.filter((n) => n.enabled);
      const uris = buildClientUris(client, enabledNodes, db.settings.serverHost).slice(0, 2);
      const subUrl = `https://${db.settings.serverHost}/sub/${client.subToken}`;
      const uriLines =
        uris.length > 0
          ? `\n\n⚡ <b>Ready Configs:</b>\n${uris.map((u) => `<code>${escapeHtml(u)}</code>`).join('\n\n')}`
          : '';
      await sendTelegramText(
        chatId,
        `${headerTitle}\n🔗 <b>Subscription Link:</b>\n<code>${escapeHtml(subUrl)}</code>${uriLines}`,
      );
    };

    const buildLocationKeyboard = (prefix: string) => ({
      inline_keyboard: [
        ...Array.from({length: Math.ceil(CF_EDGE_LOCATIONS.length / 2)}, (_, r) =>
          CF_EDGE_LOCATIONS.slice(r * 2, r * 2 + 2).map((loc) => ({
            text: `${loc.flag} ${loc.cityFa}`,
            callback_data: `${prefix}:${loc.code}`,
            style: loc.tgStyle,
          })),
        ),
        [{text: '🔙 بازگشت به منوی اصلی', callback_data: '/start', style: 'danger'}],
      ],
    });

    const pending = tgPendingDeploy.get(chatId);
    if (pending && pending.expiresAt > Date.now() && !callback && !rawText.startsWith('/')) {
      const parts = rawText.split('|').map((s) => s.trim());
      const cfApiToken = parts[0] || '';
      const customWorker = parts[1] || '';
      if (cfApiToken.length < 16) {
        await sendTelegramRich(
          chatId,
          '⚠️ توکن کلودفلر معتبر نیست (حداقل ۱۶ کاراکتر). لطفاً توکن صحیح بفرستید یا انصراف بزنید.',
          {inline_keyboard: [[{text: '❌ انصراف', callback_data: 'btn:cf_deploy_cancel', style: 'danger'}]]},
        );
        return;
      }
      tgPendingDeploy.delete(chatId);
      const loc = findCloudflareLocation(pending.locationCode);
      await sendTelegramText(
        chatId,
        `⏳ <b>در حال دیپلوی واقعی پمپ نت محمد روی کلودفلر...</b>\n📍 لوکیشن: <b>${loc.flag} ${escapeHtml(loc.cityFa)} (${loc.code})</b>\n🌐 ProxyIP: <code>${escapeHtml(loc.proxyIp)}</code>`,
      );
      try {
        const deployed = await deployToCloudflareLive({
          cfApiToken,
          workerName: customWorker || `pompnet-${loc.code.toLowerCase()}-${crypto.randomBytes(2).toString('hex')}`,
          locationCode: loc.code,
          adminUser: 'ADMIN_tanel9990',
          adminPass: 'ADMIN_tanel999000',
          proxyIp: loc.proxyIp,
          wsPath: db.settings.wsPath,
          currentSettings: db.settings,
          currentClients: db.clients,
          currentNodes: db.nodes,
        });
        await sendTelegramRich(
          chatId,
          `🎉 <b>پنل اختصاصی پمپ نت محمد با موفقیت دیپلوی شد!</b>\n\n` +
            `📍 لوکیشن: <b>${loc.flag} ${escapeHtml(loc.cityFa)}</b>\n` +
            `🌐 آدرس پنل:\n<code>${escapeHtml(deployed.panelUrl)}</code>\n\n` +
            `🔐 نام کاربری: <code>${escapeHtml(deployed.adminUsername)}</code>\n` +
            `🔑 رمز عبور: <code>${escapeHtml(deployed.adminPassword)}</code>\n\n` +
            `🔗 لینک اشتراک آماده:\n<code>${escapeHtml(deployed.subExampleUrl)}</code>`,
          buildColorfulTelegramMenu(isAdmin),
        );
      } catch (err) {
        await sendTelegramRich(
          chatId,
          `❌ <b>خطا در دیپلوی کلودفلر:</b>\n<code>${escapeHtml(err instanceof Error ? err.message : 'Deployment error')}</code>`,
          buildColorfulTelegramMenu(isAdmin),
        );
      }
      return;
    }

    const isPublicAllowedCommand =
      action.startsWith('/start') ||
      action.startsWith('/menu') ||
      action.startsWith('/help') ||
      action.startsWith('/new') ||
      action.startsWith('/deploy') ||
      action === 'btn:create_config' ||
      action === 'btn:cf_deploy_start' ||
      action === 'btn:cf_deploy_cancel' ||
      action.startsWith('cf_loc:');

    if (!isAdmin && (!allowPublic || !isPublicAllowedCommand)) {
      await sendTelegramText(chatId, '⛔ Unauthorized chat ID. Only configured admins can run this command.');
      return;
    }

    if (action.startsWith('/start') || action.startsWith('/menu') || action.startsWith('/help')) {
      tgPendingDeploy.delete(chatId);
      const cmdSummary = isAdmin
        ? [
            '✨ <b>کنسول هوشمند پمپ نت محمد (همیشه آنلاین)</b>',
            '• /deploy — دیپلوی واقعی پنل روی لوکیشن‌های کلودفلر با توکن',
            '• /locations — تغییر لوکیشن و Clean IP پنل فعلی',
            '• /antiblock — تغییر فوری UUID، لینک اشتراک و Clean IP',
            '• /new &lt;name&gt; &lt;gb&gt; &lt;days&gt; — ساخت کاربر و کانفیگ فوری',
            '• /config &lt;name&gt; — دریافت لینک‌های VLESS / Trojan',
            '• /sub &lt;name&gt; — لینک اشتراک همه‌کاره',
            '• /toggle &lt;name&gt; — روشن/خاموش کردن کاربر',
            '• /status — وضعیت لحظه‌ای لبه و ترافیک',
          ].join('\n')
        : 'از دکمه‌های شیشه‌ای رنگی زیر برای ساخت کانفیگ یا دیپلوی پنل کلودفلر اختصاصی استفاده کنید:';
      await sendTelegramRich(
        chatId,
        `❤️ <b>${escapeHtml(db.settings.brandName)}</b>\n${cmdSummary}`,
        buildColorfulTelegramMenu(isAdmin),
      );
    } else if (action === 'btn:cf_deploy_cancel') {
      tgPendingDeploy.delete(chatId);
      await sendTelegramRich(chatId, '❌ عملیات دیپلوی لغو شد.', buildColorfulTelegramMenu(isAdmin));
    } else if (action === 'btn:cf_deploy_start' || action.startsWith('/deploy')) {
      await sendTelegramRich(
        chatId,
        '🌍 <b>انتخاب لوکیشن واقعی کلودفلر برای دیپلوی</b>\nلطفاً لوکیشن مورد نظر خود را از دکمه‌های شیشه‌ای زیر انتخاب کنید:',
        buildLocationKeyboard('cf_loc'),
      );
    } else if (action.startsWith('cf_loc:')) {
      const code = action.slice('cf_loc:'.length).trim();
      const loc = findCloudflareLocation(code);
      tgPendingDeploy.set(chatId, {locationCode: loc.code, expiresAt: Date.now() + 10 * 60 * 1000});
      await sendTelegramRich(
        chatId,
        `✅ لوکیشن <b>${loc.flag} ${escapeHtml(loc.cityFa)} (${loc.code})</b> انتخاب شد.\n` +
          `📡 ${escapeHtml(loc.ispHintFa)}\n` +
          `⚡ Clean IP: <code>${escapeHtml(loc.cleanIp)}</code>\n\n` +
          `🔑 حالا <b>Cloudflare API Token</b> خود را ارسال کنید:\n` +
          `<i>(اختیاری: برای نام دلخواه به شکل <code>TOKEN|my-panel</code> بفرستید)</i>`,
        {inline_keyboard: [[{text: '❌ انصراف', callback_data: 'btn:cf_deploy_cancel', style: 'danger'}]]},
      );
    } else if (action === 'btn:locations' || action.startsWith('/locations')) {
      await sendTelegramRich(
        chatId,
        `🌐 <b>لوکیشن فعلی پنل:</b> <code>${escapeHtml(db.settings.routing?.egressRegion || 'DE')}</code> · ProxyIP: <code>${escapeHtml(db.settings.proxyIp)}</code>\nلوکیشن جدید کلودفلر را انتخاب کنید:`,
        buildLocationKeyboard('set_loc'),
      );
    } else if (action.startsWith('set_loc:')) {
      const code = action.slice('set_loc:'.length).trim();
      const loc = findCloudflareLocation(code);
      db.settings.proxyIp = loc.proxyIp;
      db.settings.routing = {...db.settings.routing, egressRegion: loc.countryCode};
      db.nodes = db.nodes.map((n) => (n.tag !== 'Worker' ? {...n, address: loc.cleanIp} : n));
      appendLog('node', `Telegram Bot switched Cloudflare Edge to ${loc.code} (${loc.cleanIp})`);
      saveDatabase(db);
      await sendTelegramRich(
        chatId,
        `✅ <b>لوکیشن پنل با موفقیت تغییر کرد!</b>\n📍 <b>${loc.flag} ${escapeHtml(loc.cityFa)} (${loc.code})</b>\n⚡ Clean IP: <code>${escapeHtml(loc.cleanIp)}</code>`,
        buildColorfulTelegramMenu(isAdmin),
      );
    } else if (action === 'btn:status' || action.startsWith('/status')) {
      const m = computeMetrics();
      await sendTelegramRich(
        chatId,
        `📊 <b>${escapeHtml(db.settings.brandName)} Status</b>\n• Active Clients: <b>${m.activeClients}/${m.totalClients}</b>\n• Edge Nodes: <b>${m.enabledNodes}</b>\n• ProxyIP: <code>${escapeHtml(db.settings.proxyIp)}</code>\n• Traffic Used: <b>${formatBytes(m.totalTrafficBytes)}</b>\n• Kill Switch: <b>${db.settings.killSwitch ? 'ON 🔴' : 'OFF 🟢'}</b>`,
        buildColorfulTelegramMenu(isAdmin),
      );
    } else if (action === 'btn:users' || action.startsWith('/users')) {
      const list = db.clients
        .slice(0, 12)
        .map((c) => `• <code>${escapeHtml(c.name)}</code> — ${formatBytes(c.usedBytes)} (${isClientActive(c).reason})`)
        .join('\n');
      await sendTelegramText(chatId, `👥 <b>Clients:</b>\n${list || 'No clients yet'}`);
    } else if (action === 'btn:all_configs') {
      const first = db.clients[0];
      if (!first) {
        await sendTelegramText(chatId, '❌ هنوز کاربری وجود ندارد.');
      } else {
        await sendConfigBundle(first, `🔥 <b>${escapeHtml(first.name)} — All Edge Links</b>`);
      }
    } else if (action === 'btn:antiblock' || action.startsWith('/antiblock')) {
      const query = action.startsWith('/antiblock') ? action.split(/\s+/).slice(1).join(' ').toLowerCase() : '';
      const target = query ? db.clients.find((c) => c.name.toLowerCase().includes(query)) : db.clients[0];
      const currentCode = db.settings.routing?.egressRegion || 'DE';
      const curIdx = CF_EDGE_LOCATIONS.findIndex((l) => l.countryCode === currentCode || l.code === currentCode);
      const nextLoc = CF_EDGE_LOCATIONS[(curIdx + 1) % CF_EDGE_LOCATIONS.length] || CF_EDGE_LOCATIONS[0];
      db.settings.proxyIp = nextLoc.proxyIp;
      db.settings.routing = {...db.settings.routing, egressRegion: nextLoc.countryCode};
      db.nodes = db.nodes.map((n) => (n.tag !== 'Worker' ? {...n, address: nextLoc.cleanIp} : n));
      if (target) {
        target.uuid = crypto.randomUUID();
        target.subToken = `pm_${crypto.randomBytes(9).toString('base64url')}`;
        appendLog('node', `Telegram Anti-Block rotated UUID/Sub & Edge to ${nextLoc.code} (${nextLoc.cleanIp}) for "${target.name}"`);
        saveDatabase(db);
        await sendConfigBundle(
          target,
          `🛡️ <b>حالت ضد بلاک فعال شد!</b>\n` +
            `• کاربر: <b>${escapeHtml(target.name)}</b>\n` +
            `• UUID جدید: <code>${escapeHtml(target.uuid)}</code>\n` +
            `• لوکیشن/آی‌پی جدید: <b>${nextLoc.flag} ${escapeHtml(nextLoc.cityFa)}</b> (<code>${escapeHtml(nextLoc.cleanIp)}</code>)`,
        );
      } else {
        appendLog('node', `Telegram Anti-Block switched Edge to ${nextLoc.code} (${nextLoc.cleanIp})`);
        saveDatabase(db);
        await sendTelegramRich(
          chatId,
          `🛡️ <b>آی‌پی و لوکیشن ضد بلاک تغییر کرد!</b>\n📍 <b>${nextLoc.flag} ${escapeHtml(nextLoc.cityFa)}</b>\n⚡ Clean IP: <code>${escapeHtml(nextLoc.cleanIp)}</code>`,
          buildColorfulTelegramMenu(isAdmin),
        );
      }
    } else if (action === 'btn:create_config' || action.startsWith('/new')) {
      const parts = action.startsWith('/new') ? action.split(/\s+/) : [];
      const senderTag =
        update.message?.from?.username ||
        callback?.from?.username ||
        `TG_${chatId.slice(-4)}`;
      const defaultName = `TG_${senderTag}_${crypto.randomBytes(2).toString('hex')}`;
      const name = (parts[1] || defaultName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 32);
      const quotaGb = isAdmin
        ? Math.max(0, Number(parts[2]) || 50)
        : Math.max(1, Math.min(500, botCfg.trialQuotaGb ?? 10));
      const days = isAdmin
        ? Math.max(1, Number(parts[3]) || 30)
        : Math.max(1, Math.min(365, botCfg.trialDays ?? 7));

      const newClient: VpnClient = {
        id: `cli_${crypto.randomBytes(5).toString('hex')}`,
        name,
        uuid: crypto.randomUUID(),
        subToken: `pm_${crypto.randomBytes(9).toString('base64url')}`,
        enabled: true,
        quotaBytes: Math.round(quotaGb * 1024 ** 3),
        usedBytes: 0,
        uploadBytes: 0,
        downloadBytes: 0,
        expiresAt: new Date(Date.now() + days * 86400 * 1000).toISOString(),
        maxConnections: isAdmin ? 3 : 2,
        createdAt: new Date().toISOString(),
        lastSeenAt: null,
        note: isAdmin ? 'Created via Personal Telegram Bot' : `Bot Self-Service (${chatId})`,
        protocol: 'both',
      };
      db.clients.unshift(newClient);
      appendLog('client', `Telegram Bot created client "${name}"`);
      saveDatabase(db);
      await sendConfigBundle(
        newClient,
        `✅ Created <b>${escapeHtml(name)}</b> (${quotaGb} GB / ${days}d)`,
      );
    } else if (action.startsWith('/config')) {
      const query = action.split(/\s+/).slice(1).join(' ').toLowerCase();
      const found = query ? db.clients.find((c) => c.name.toLowerCase().includes(query)) : db.clients[0];
      if (!found) {
        await sendTelegramText(chatId, '❌ Client not found.');
      } else {
        await sendConfigBundle(found, `⚙️ <b>${escapeHtml(found.name)}</b>`);
      }
    } else if (action.startsWith('/sub')) {
      const query = action.split(/\s+/).slice(1).join(' ').toLowerCase();
      const found = query ? db.clients.find((c) => c.name.toLowerCase().includes(query)) : db.clients[0];
      if (!found) {
        await sendTelegramText(chatId, '❌ Client not found.');
      } else {
        await sendTelegramText(
          chatId,
          `🔗 <b>${escapeHtml(found.name)}</b>\n<code>https://${escapeHtml(db.settings.serverHost)}/sub/${escapeHtml(found.subToken)}</code>`,
        );
      }
    } else if (action.startsWith('/toggle')) {
      const query = action.split(/\s+/).slice(1).join(' ').toLowerCase();
      const found = query ? db.clients.find((c) => c.name.toLowerCase().includes(query)) : undefined;
      if (!found) {
        await sendTelegramText(chatId, '❌ Specify client name: /toggle &lt;name&gt;');
      } else {
        found.enabled = !found.enabled;
        appendLog('client', `Telegram Bot toggled "${found.name}" (${found.enabled ? 'ON' : 'OFF'})`);
        saveDatabase(db);
        await sendTelegramText(
          chatId,
          `🔁 Client <b>${escapeHtml(found.name)}</b> is now <b>${found.enabled ? 'ENABLED ✅' : 'DISABLED ⛔'}</b>`,
        );
      }
    }
  };

  const stopTelegramPolling = () => {
    telegramPollingGeneration++;
    telegramPollingActive = false;
  };

  const startTelegramPolling = () => {
    const gen = ++telegramPollingGeneration;
    if (!db.settings.telegramBot?.enabled || !runtimeTelegramBotToken || webhookRegisteredRuntime) {
      telegramPollingActive = false;
      return;
    }
    telegramPollingActive = true;
    void (async () => {
      try {
        await fetch(`https://api.telegram.org/bot${runtimeTelegramBotToken}/deleteWebhook`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({drop_pending_updates: false}),
          signal: AbortSignal.timeout(4500),
        });
      } catch {
        // Ignore transient network errors
      }
      let offset = 0;
      while (
        gen === telegramPollingGeneration &&
        db.settings.telegramBot?.enabled &&
        runtimeTelegramBotToken &&
        !webhookRegisteredRuntime
      ) {
        try {
          const pollRes = await fetch(`https://api.telegram.org/bot${runtimeTelegramBotToken}/getUpdates`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({offset, timeout: 10, allowed_updates: ['message', 'callback_query']}),
            signal: AbortSignal.timeout(15000),
          });
          if (!pollRes.ok) {
            await new Promise((r) => setTimeout(r, 3000));
            continue;
          }
          const payload = (await pollRes.json().catch(() => ({}))) as {
            ok?: boolean;
            result?: TelegramUpdate[];
          };
          if (payload.ok && Array.isArray(payload.result)) {
            for (const upd of payload.result) {
              if (typeof upd.update_id === 'number' && upd.update_id >= offset) {
                offset = upd.update_id + 1;
              }
              await processTelegramUpdate(upd).catch(() => {});
            }
          }
        } catch {
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
      if (gen === telegramPollingGeneration) {
        telegramPollingActive = false;
      }
    })();
  };

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const adminEnv = getEffectiveAdminEnv();
    res.json({
      needsSetup: !adminEnv.envLocked && db.admin.isDefault,
      envLocked: adminEnv.envLocked,
    });
  });

  app.get('/api/auth/session', (req: Request, res: Response) => {
    const resolved = resolveAuthenticatedSession(req);
    const https = isRequestHttps(req);
    if (!resolved) {
      res.setHeader('Set-Cookie', makeClearCookieHeader(https));
      res.status(401).json({authenticated: false});
      return;
    }
    const adminEnv = getEffectiveAdminEnv();
    if (resolved.identity.role === 'customer' && resolved.identity.customerId) {
      ensureCustomerAndSessionArrays();
      const customer = db.customers!.find((c) => c.id === resolved.identity.customerId);
      if (!customer || customer.status !== 'active') {
        res.setHeader('Set-Cookie', makeClearCookieHeader(https));
        res.status(401).json({authenticated: false});
        return;
      }
      res.json({
        authenticated: true,
        token: resolved.token,
        username: customer.username,
        role: 'customer',
        customerId: customer.id,
        status: customer.status,
        usingDefaultCredentials: false,
      });
      return;
    }
    res.json({
      authenticated: true,
      token: resolved.token,
      username: adminEnv.envUser || resolved.identity.sub,
      role: 'admin',
      usingDefaultCredentials: !adminEnv.envLocked && db.admin.isDefault,
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const originHeader = String(req.headers.origin || '');
    const authHeader = String(req.headers.authorization || '');
    const hasBearer = authHeader.startsWith('Bearer ');
    const expectedHost = req.get('x-forwarded-host') || req.get('host') || '';
    if (!hasBearer && originHeader && expectedHost) {
      try {
        if (new URL(originHeader).host !== expectedHost) {
          res.status(403).json({error: 'Forbidden'});
          return;
        }
      } catch {
        res.status(403).json({error: 'Forbidden'});
        return;
      }
    }
    const tokens = new Set<string>();
    if (hasBearer) tokens.add(authHeader.slice(7).trim());
    const cookieTok = readCookieNode(req, 'pompnet_session');
    if (cookieTok) tokens.add(cookieTok);
    for (const tok of tokens) {
      const parsed = verifyToken(tok);
      if (parsed?.jti) revokeSessionByJti(parsed.jti);
    }
    res.setHeader('Set-Cookie', makeClearCookieHeader(isRequestHttps(req)));
    res.json({loggedOut: true});
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = req.body as {username?: unknown; password?: unknown; rememberMe?: unknown};
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const remember = body.rememberMe !== false;

    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      res.status(400).json({error: 'Username must be 3-32 characters (letters, numbers, ., _, -).'});
      return;
    }
    if (password.length < 6 || password.length > 64) {
      res.status(400).json({error: 'Password must be between 6 and 64 characters.'});
      return;
    }

    ensureCustomerAndSessionArrays();
    const adminEnv = getEffectiveAdminEnv();
    const reservedAdmin = (adminEnv.envUser || db.admin.username).toLowerCase();
    if (username.toLowerCase() === reservedAdmin || username.toLowerCase() === 'admin_tanel9990') {
      res.status(409).json({error: 'Username is already taken.'});
      return;
    }
    if (db.customers!.some((c) => c.username.toLowerCase() === username.toLowerCase())) {
      res.status(409).json({error: 'Username is already taken.'});
      return;
    }

    const creds = hashPassword(password);
    const nowIso = new Date().toISOString();
    const customer: StoredCustomer = {
      id: `cus_${crypto.randomBytes(6).toString('hex')}`,
      username,
      passwordSalt: creds.salt,
      passwordHash: creds.hash,
      status: 'active',
      note: '',
      createdAt: nowIso,
      lastLoginAt: nowIso,
    };
    db.customers!.unshift(customer);
    appendLog('client', `Customer account registered: "${customer.username}"`);
    saveDatabase(db);

    const token = signToken(customer.username, 'customer', customer.id);
    res.setHeader('Set-Cookie', makeSessionCookieHeader(token, isRequestHttps(req), remember));
    res.status(201).json({
      token,
      username: customer.username,
      role: 'customer',
      customerId: customer.id,
      status: customer.status,
      customer: sanitizeCustomer(customer),
    });
  });

  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const adminEnv = getEffectiveAdminEnv();
    if (adminEnv.envLocked || !db.admin.isDefault) {
      res.status(403).json({error: 'Initial admin setup has already been completed.'});
      return;
    }

    const body = req.body as {username?: unknown; password?: unknown; rememberMe?: unknown};
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const remember = body.rememberMe !== false;

    if (username.length < 3 || username.length > 32) {
      res.status(400).json({error: 'Username must be between 3 and 32 characters'});
      return;
    }
    if (password.length < 4 || password.length > 64) {
      res.status(400).json({error: 'Password must be between 4 and 64 characters'});
      return;
    }

    const nextCreds = hashPassword(password);
    db.admin = {
      username,
      salt: nextCreds.salt,
      passwordHash: nextCreds.hash,
      isDefault: false,
    };
    appendLog('auth', `Initial admin credentials configured for "${username}"`);
    saveDatabase(db);

    const token = signToken(username, 'admin', null);
    res.setHeader('Set-Cookie', makeSessionCookieHeader(token, isRequestHttps(req), remember));
    res.json({
      token,
      username,
      role: 'admin',
      usingDefaultCredentials: false,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as {username?: unknown; password?: unknown; rememberMe?: unknown};
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const remember = body.rememberMe !== false;

    if (!username || !password) {
      res.status(400).json({error: 'Username and password are required'});
      return;
    }

    const adminEnv = getEffectiveAdminEnv();
    let adminAuthenticated = false;
    let effectiveUser = db.admin.username;

    if (adminEnv.envLocked) {
      adminAuthenticated =
        safeCompareString(username, adminEnv.envUser) &&
        safeCompareString(password, adminEnv.envPass);
      effectiveUser = adminEnv.envUser;
    } else {
      adminAuthenticated =
        safeCompareString(username, db.admin.username) &&
        verifyPassword(password, db.admin.salt, db.admin.passwordHash);
    }

    if (adminAuthenticated) {
      appendLog('auth', `Admin "${effectiveUser}" signed in`);
      saveDatabase(db);

      if (db.settings.telegramBot?.notifyLogins) {
        notifyTelegramAdmins(
          `🔐 <b>${escapeHtml(db.settings.brandName)}</b>\nAdmin signed in: <code>${escapeHtml(effectiveUser)}</code>`,
        );
      }

      const token = signToken(effectiveUser, 'admin', null);
      const https = isRequestHttps(req);
      res.setHeader('Set-Cookie', makeSessionCookieHeader(token, https, remember));
      res.json({
        token,
        username: effectiveUser,
        role: 'admin',
        usingDefaultCredentials: !adminEnv.envLocked && db.admin.isDefault,
      });
      return;
    }

    ensureCustomerAndSessionArrays();
    const customer = db.customers!.find((c) => c.username.toLowerCase() === username.toLowerCase());
    if (customer) {
      if (!verifyPassword(password, customer.passwordSalt, customer.passwordHash)) {
        res.status(401).json({error: 'Invalid username or password'});
        return;
      }
      if (customer.status !== 'active') {
        res.status(403).json({error: 'Your account has been disabled by the administrator.'});
        return;
      }
      customer.lastLoginAt = new Date().toISOString();
      saveDatabase(db);
      const token = signToken(customer.username, 'customer', customer.id);
      res.setHeader('Set-Cookie', makeSessionCookieHeader(token, isRequestHttps(req), remember));
      res.json({
        token,
        username: customer.username,
        role: 'customer',
        customerId: customer.id,
        status: customer.status,
        usingDefaultCredentials: false,
      });
      return;
    }

    res.status(401).json({error: 'Invalid username or password'});
  });

  app.get('/api/customer/me', requireAnySession, (req: Request, res: Response) => {
    const user = (req as Request & {sessionUser?: SessionIdentity}).sessionUser;
    if (!user) {
      res.status(401).json({error: 'Authentication required'});
      return;
    }
    if (user.role === 'customer' && user.customerId) {
      ensureCustomerAndSessionArrays();
      const customer = db.customers!.find((c) => c.id === user.customerId);
      if (!customer) {
        res.status(404).json({error: 'Account not found'});
        return;
      }
      if (customer.status !== 'active') {
        res.status(403).json({error: 'Account is disabled'});
        return;
      }
      res.json({profile: sanitizeCustomer(customer)});
      return;
    }
    const adminEnv = getEffectiveAdminEnv();
    res.json({
      profile: {
        id: 'admin',
        username: adminEnv.envUser || user.sub,
        role: 'admin',
        status: 'active',
        createdAt: null,
        lastLoginAt: null,
      },
    });
  });

  app.get('/api/admin/customers', requireAuth, (_req: Request, res: Response) => {
    ensureCustomerAndSessionArrays();
    res.json({customers: db.customers!.map(sanitizeCustomer)});
  });

  app.patch('/api/admin/customers/:id', requireAuth, (req: Request, res: Response) => {
    ensureCustomerAndSessionArrays();
    const target = db.customers!.find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({error: 'Customer not found'});
      return;
    }
    const body = req.body as {status?: unknown; note?: unknown};
    if (body.status === 'active' || body.status === 'disabled') {
      target.status = body.status;
      if (body.status === 'disabled') {
        revokeCustomerSessionsNode(target.id);
      }
    }
    if (typeof body.note === 'string') {
      target.note = body.note.slice(0, 160);
    }
    appendLog('client', `Customer "${target.username}" status set to ${target.status}`);
    saveDatabase(db);
    res.json({customer: sanitizeCustomer(target)});
  });

  app.get('/api/panel/bootstrap', requireAuth, (_req: Request, res: Response) => {
    const adminEnv = getEffectiveAdminEnv();
    res.json({
      settings: db.settings,
      clients: db.clients,
      nodes: db.nodes,
      logs: db.logs,
      metrics: computeMetrics(),
      usingDefaultCredentials: !adminEnv.envLocked && db.admin.isDefault,
      adminUsername: adminEnv.envUser || db.admin.username,
    });
  });

  app.post('/api/panel/credentials', requireAuth, (req: Request, res: Response) => {
    const body = req.body as {
      currentPassword?: unknown;
      newUsername?: unknown;
      newPassword?: unknown;
    };
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newUsername = typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (getEffectiveAdminEnv().envLocked) {
      res.status(400).json({
        error: 'Credentials are locked to environment variables ADMIN_USER / ADMIN_PASS / POMP_ADMIN_KEY.',
      });
      return;
    }

    if (!verifyPassword(currentPassword, db.admin.salt, db.admin.passwordHash)) {
      res.status(403).json({error: 'Current password is incorrect'});
      return;
    }
    if (newUsername.length < 3 || newUsername.length > 32) {
      res.status(400).json({error: 'Username must be between 3 and 32 characters'});
      return;
    }
    if (newPassword.length < 4 || newPassword.length > 64) {
      res.status(400).json({error: 'New password must be between 4 and 64 characters'});
      return;
    }

    const nextCreds = hashPassword(newPassword);
    db.admin = {
      username: newUsername,
      salt: nextCreds.salt,
      passwordHash: nextCreds.hash,
      isDefault: newUsername === 'ADMIN_tanel9990' && newPassword === 'ADMIN_tanel999000',
    };
    appendLog('auth', `Admin credentials updated to "${newUsername}"`);
    saveDatabase(db);

    const token = signToken(db.admin.username, 'admin', null);
    res.setHeader('Set-Cookie', makeSessionCookieHeader(token, isRequestHttps(req), true));
    res.json({
      token,
      username: db.admin.username,
      role: 'admin',
      usingDefaultCredentials: db.admin.isDefault,
    });
  });

  app.post('/api/clients', requireAuth, (req: Request, res: Response) => {
    const body = req.body as Partial<VpnClient> & {quotaGb?: number; expiryDays?: number | null};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 48) {
      res.status(400).json({error: 'Client name is required (max 48 chars)'});
      return;
    }

    const quotaGb = typeof body.quotaGb === 'number' && body.quotaGb >= 0 ? body.quotaGb : 50;
    const expiryDays =
      body.expiryDays === null
        ? null
        : typeof body.expiryDays === 'number' && body.expiryDays > 0
          ? body.expiryDays
          : 30;
    const uuid =
      typeof body.uuid === 'string' && /^[0-9a-f-]{36}$/i.test(body.uuid.trim())
        ? body.uuid.trim().toLowerCase()
        : crypto.randomUUID();
    const protocol =
      body.protocol === 'vless' || body.protocol === 'trojan' || body.protocol === 'both'
        ? body.protocol
        : 'both';

    const newClient: VpnClient = {
      id: `cli_${crypto.randomBytes(5).toString('hex')}`,
      name,
      uuid,
      subToken: `pm_${crypto.randomBytes(9).toString('base64url')}`,
      enabled: body.enabled !== false,
      quotaBytes: Math.round(quotaGb * 1024 ** 3),
      usedBytes: 0,
      uploadBytes: 0,
      downloadBytes: 0,
      expiresAt: expiryDays ? new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString() : null,
      maxConnections:
        typeof body.maxConnections === 'number' && body.maxConnections > 0
          ? Math.min(50, Math.round(body.maxConnections))
          : 2,
      createdAt: new Date().toISOString(),
      lastSeenAt: null,
      note: typeof body.note === 'string' ? body.note.slice(0, 120) : '',
      protocol,
    };

    db.clients.unshift(newClient);
    appendLog('client', `Created client "${newClient.name}" (${protocol.toUpperCase()})`);
    saveDatabase(db);
    if (db.settings.telegramBot?.notifyNewClients) {
      notifyTelegramAdmins(
        `➕ <b>${escapeHtml(db.settings.brandName)}</b>\nNew client created: <b>${escapeHtml(newClient.name)}</b> (${quotaGb || 'Unlimited'} GB)`,
      );
    }
    res.status(201).json({client: newClient, logs: db.logs, metrics: computeMetrics()});
  });

  app.patch('/api/clients/:id', requireAuth, (req: Request, res: Response) => {
    const idx = db.clients.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({error: 'Client not found'});
      return;
    }

    const current = db.clients[idx];
    const body = req.body as Partial<VpnClient> & {
      quotaGb?: number;
      extendDays?: number;
      resetTraffic?: boolean;
      regenerateToken?: boolean;
      regenerateUuid?: boolean;
      uuid?: string;
    };

    if (typeof body.name === 'string' && body.name.trim()) {
      current.name = body.name.trim().slice(0, 48);
    }
    if (typeof body.enabled === 'boolean') current.enabled = body.enabled;
    if (typeof body.quotaGb === 'number' && body.quotaGb >= 0) {
      current.quotaBytes = Math.round(body.quotaGb * 1024 ** 3);
    }
    if (typeof body.maxConnections === 'number' && body.maxConnections >= 1) {
      current.maxConnections = Math.min(50, Math.round(body.maxConnections));
    }
    if (typeof body.note === 'string') current.note = body.note.slice(0, 120);
    if (body.protocol === 'vless' || body.protocol === 'trojan' || body.protocol === 'both') {
      current.protocol = body.protocol;
    }
    if (body.expiresAt !== undefined) current.expiresAt = body.expiresAt;
    if (typeof body.extendDays === 'number' && body.extendDays > 0) {
      const base = current.expiresAt ? Math.max(Date.now(), new Date(current.expiresAt).getTime()) : Date.now();
      current.expiresAt = new Date(base + body.extendDays * 24 * 60 * 60 * 1000).toISOString();
    }
    if (body.resetTraffic) {
      current.usedBytes = 0;
      current.uploadBytes = 0;
      current.downloadBytes = 0;
    }
    if (body.regenerateToken) {
      current.subToken = `pm_${crypto.randomBytes(9).toString('base64url')}`;
    }
    if (body.regenerateUuid) {
      current.uuid = crypto.randomUUID();
    } else if (
      typeof body.uuid === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.uuid.trim())
    ) {
      current.uuid = body.uuid.trim().toLowerCase();
    }

    db.clients[idx] = current;
    appendLog('client', `Updated client "${current.name}"`);
    saveDatabase(db);
    res.json({client: current, logs: db.logs, metrics: computeMetrics()});
  });

  app.delete('/api/clients/:id', requireAuth, (req: Request, res: Response) => {
    const target = db.clients.find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({error: 'Client not found'});
      return;
    }
    db.clients = db.clients.filter((c) => c.id !== req.params.id);
    appendLog('client', `Deleted client "${target.name}"`);
    saveDatabase(db);
    res.json({deleted: true, logs: db.logs, metrics: computeMetrics()});
  });

  app.post('/api/nodes', requireAuth, (req: Request, res: Response) => {
    const body = req.body as Partial<ProxyNode>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const address = typeof body.address === 'string' ? body.address.trim() : '';

    if (!name || !address) {
      res.status(400).json({error: 'Node name and address/clean IP are required'});
      return;
    }

    const allowedTransports: NodeTransport[] = ['ws', 'grpc', 'xhttp'];
    const allowedTags: NodeTag[] = [
      'Cloudflare',
      'Worker',
      'Direct',
      'MCI',
      'Irancell',
      'Rightel',
      'Wi-Fi',
      'Trojan',
    ];
    const allowedFps: TlsFingerprint[] = ['chrome', 'firefox', 'safari', 'ios', 'randomized'];
    const allowedProtos: ProxyProtocol[] = ['vless', 'trojan'];

    const node: ProxyNode = {
      id: `node_${crypto.randomBytes(5).toString('hex')}`,
      name: name.slice(0, 48),
      address: address.slice(0, 128),
      port: typeof body.port === 'number' && body.port > 0 && body.port <= 65535 ? body.port : 443,
      tls: body.tls !== false,
      sni: typeof body.sni === 'string' && body.sni.trim() ? body.sni.trim() : db.settings.serverHost,
      host: typeof body.host === 'string' && body.host.trim() ? body.host.trim() : db.settings.serverHost,
      path: typeof body.path === 'string' && body.path.trim() ? body.path.trim() : db.settings.wsPath,
      transport: allowedTransports.includes(body.transport as NodeTransport)
        ? (body.transport as NodeTransport)
        : 'ws',
      fingerprint: allowedFps.includes(body.fingerprint as TlsFingerprint)
        ? (body.fingerprint as TlsFingerprint)
        : 'chrome',
      alpn: typeof body.alpn === 'string' ? body.alpn : 'h2,http/1.1',
      enabled: body.enabled !== false,
      tag: allowedTags.includes(body.tag as NodeTag) ? (body.tag as NodeTag) : 'Cloudflare',
      protocol: allowedProtos.includes(body.protocol as ProxyProtocol)
        ? (body.protocol as ProxyProtocol)
        : 'vless',
    };

    db.nodes.push(node);
    appendLog('node', `Added ${node.protocol?.toUpperCase()} node "${node.name}" (${node.address}:${node.port})`);
    saveDatabase(db);
    res.status(201).json({node, logs: db.logs, metrics: computeMetrics()});
  });

  app.post('/api/nodes/bulk-cloudflare', requireAuth, (req: Request, res: Response) => {
    const body = req.body as {ips?: unknown; port?: unknown; prefix?: unknown; protocol?: unknown};
    const rawIps = typeof body.ips === 'string' ? body.ips : '';
    const port = typeof body.port === 'number' && body.port > 0 && body.port <= 65535 ? body.port : 443;
    const prefix =
      typeof body.prefix === 'string' && body.prefix.trim()
        ? body.prefix.trim()
        : '🔥 Pomp Net Mohammad · CF';
    const proto: ProxyProtocol = body.protocol === 'trojan' ? 'trojan' : 'vless';

    const addresses = rawIps
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.length <= 128)
      .slice(0, 20);

    if (addresses.length === 0) {
      res.status(400).json({error: 'Provide at least one Clean IP or domain'});
      return;
    }

    const created: ProxyNode[] = addresses.map((addr, idx) => ({
      id: `node_${crypto.randomBytes(5).toString('hex')}`,
      name: `${prefix}-${idx + 1}`,
      address: addr,
      port,
      tls: port !== 80 && port !== 8080 && port !== 8880,
      sni: db.settings.serverHost,
      host: db.settings.serverHost,
      path: db.settings.wsPath,
      transport: 'ws',
      fingerprint: 'chrome',
      alpn: 'h2,http/1.1',
      enabled: true,
      tag: 'Cloudflare',
      protocol: proto,
    }));

    db.nodes.push(...created);
    appendLog('node', `Generated ${created.length} Cloudflare ${proto.toUpperCase()} nodes`);
    saveDatabase(db);
    res.status(201).json({nodes: created, logs: db.logs, metrics: computeMetrics()});
  });

  app.post('/api/nodes/apply-clean-ip', requireAuth, (req: Request, res: Response) => {
    const body = req.body as {cleanIp?: unknown};
    const cleanIp = typeof body.cleanIp === 'string' ? body.cleanIp.trim() : '';
    if (!cleanIp || cleanIp.length > 128) {
      res.status(400).json({error: 'Valid Clean IP or domain is required'});
      return;
    }
    let updatedCount = 0;
    db.nodes = db.nodes.map((node) => {
      if (node.tag === 'Worker') return node;
      updatedCount += 1;
      return {...node, address: cleanIp};
    });
    appendLog('node', `Applied Clean IP "${cleanIp}" across ${updatedCount} edge nodes`);
    saveDatabase(db);
    res.json({nodes: db.nodes, updatedCount, logs: db.logs, metrics: computeMetrics()});
  });

  app.patch('/api/nodes/:id', requireAuth, (req: Request, res: Response) => {
    const idx = db.nodes.findIndex((n) => n.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({error: 'Node not found'});
      return;
    }
    const body = req.body as Partial<ProxyNode>;
    const current = db.nodes[idx];
    if (typeof body.enabled === 'boolean') current.enabled = body.enabled;
    if (typeof body.name === 'string' && body.name.trim()) current.name = body.name.trim();
    if (typeof body.address === 'string' && body.address.trim()) current.address = body.address.trim();
    if (typeof body.port === 'number' && body.port > 0 && body.port <= 65535) current.port = body.port;
    if (body.protocol === 'vless' || body.protocol === 'trojan') current.protocol = body.protocol;
    db.nodes[idx] = current;
    saveDatabase(db);
    res.json({node: current, logs: db.logs, metrics: computeMetrics()});
  });

  app.delete('/api/nodes/:id', requireAuth, (req: Request, res: Response) => {
    const target = db.nodes.find((n) => n.id === req.params.id);
    if (!target) {
      res.status(404).json({error: 'Node not found'});
      return;
    }
    db.nodes = db.nodes.filter((n) => n.id !== req.params.id);
    appendLog('node', `Removed node "${target.name}"`);
    saveDatabase(db);
    res.json({deleted: true, logs: db.logs, metrics: computeMetrics()});
  });

  app.patch('/api/settings', requireAuth, (req: Request, res: Response) => {
    const body = req.body as Partial<PanelSettings>;
    if (typeof body.brandName === 'string' && body.brandName.trim()) {
      db.settings.brandName = body.brandName.trim().slice(0, 48);
    }
    if (typeof body.serverHost === 'string' && body.serverHost.trim()) {
      db.settings.serverHost = body.serverHost.trim().slice(0, 128);
    }
    if (typeof body.inboundPort === 'number' && body.inboundPort > 0 && body.inboundPort <= 65535) {
      db.settings.inboundPort = body.inboundPort;
    }
    if (typeof body.wsPath === 'string' && body.wsPath.trim()) {
      db.settings.wsPath = body.wsPath.startsWith('/') ? body.wsPath.trim() : `/${body.wsPath.trim()}`;
    }
    if (typeof body.panelPath === 'string') {
      db.settings.panelPath = body.panelPath.trim().replace(/^\/+/, '');
    }
    if (typeof body.camouflageUrl === 'string' && body.camouflageUrl.trim().startsWith('http')) {
      db.settings.camouflageUrl = body.camouflageUrl.trim();
    }
    if (typeof body.killSwitch === 'boolean') {
      db.settings.killSwitch = body.killSwitch;
    }
    if (typeof body.proxyIp === 'string') {
      db.settings.proxyIp = body.proxyIp.trim();
    }
    if (typeof body.enableVless === 'boolean') db.settings.enableVless = body.enableVless;
    if (typeof body.enableTrojan === 'boolean') db.settings.enableTrojan = body.enableTrojan;
    if (typeof body.wsEarlyData === 'boolean') db.settings.wsEarlyData = body.wsEarlyData;
    if (typeof body.muxEnabled === 'boolean') db.settings.muxEnabled = body.muxEnabled;
    if (typeof body.muxConcurrency === 'number' && body.muxConcurrency >= 1 && body.muxConcurrency <= 32) {
      db.settings.muxConcurrency = Math.round(body.muxConcurrency);
    }
    const allowedFps: TlsFingerprint[] = ['chrome', 'firefox', 'safari', 'ios', 'randomized'];
    if (allowedFps.includes(body.defaultFingerprint as TlsFingerprint)) {
      db.settings.defaultFingerprint = body.defaultFingerprint as TlsFingerprint;
    }
    if (typeof body.defaultAlpn === 'string' && body.defaultAlpn.trim()) {
      db.settings.defaultAlpn = body.defaultAlpn.trim().slice(0, 48);
    }
    if (typeof body.tlsMask === 'string' && body.tlsMask.trim()) {
      db.settings.tlsMask = body.tlsMask.trim().slice(0, 32);
    }
    if (body.fragment && typeof body.fragment === 'object') {
      db.settings.fragment = {
        enabled: Boolean(body.fragment.enabled),
        packets: String(body.fragment.packets || 'tlshello').slice(0, 24),
        length: String(body.fragment.length || '100-200').slice(0, 24),
        interval: String(body.fragment.interval || '10-20').slice(0, 24),
      };
    }
    if (body.routing && typeof body.routing === 'object') {
      db.settings.routing = {
        remoteDns: String(body.routing.remoteDns || 'https://1.1.1.1/dns-query').slice(0, 128),
        bypassIran: Boolean(body.routing.bypassIran),
        blockAds: Boolean(body.routing.blockAds),
        aiRouting: body.routing.aiRouting !== false,
        warpEnabled: Boolean(body.routing.warpEnabled),
        warpLicenseKey: String(body.routing.warpLicenseKey || '').slice(0, 64),
        egressRegion: String(body.routing.egressRegion || 'auto').slice(0, 32),
      };
    }
    if (typeof body.telegramChannel === 'string' && body.telegramChannel.trim()) {
      db.settings.telegramChannel = body.telegramChannel.trim();
    }
    if (typeof body.telegramGroup === 'string' && body.telegramGroup.trim()) {
      db.settings.telegramGroup = body.telegramGroup.trim();
    }
    if (typeof body.telegramSupport === 'string' && body.telegramSupport.trim()) {
      db.settings.telegramSupport = body.telegramSupport.trim();
    }
    if (typeof body.githubUrl === 'string' && body.githubUrl.trim()) {
      const candidate = body.githubUrl.trim();
      if (candidate.startsWith('https://') || candidate.startsWith('http://')) {
        db.settings.githubUrl = candidate;
      }
    }
    if (body.chainProxy && typeof body.chainProxy === 'object') {
      db.settings.chainProxy = {
        enabled: Boolean(body.chainProxy.enabled),
        type: body.chainProxy.type === 'http' ? 'http' : 'socks5',
        server: String(body.chainProxy.server || '').trim().slice(0, 128),
        port:
          typeof body.chainProxy.port === 'number' && body.chainProxy.port > 0 && body.chainProxy.port <= 65535
            ? Math.round(body.chainProxy.port)
            : 1080,
        username: String(body.chainProxy.username || '').trim().slice(0, 64),
        password: String(body.chainProxy.password || '').slice(0, 64),
      };
    }
    if (body.githubMirror && typeof body.githubMirror === 'object') {
      db.settings.githubMirror = {
        repo: String(body.githubMirror.repo || '').trim().slice(0, 128),
        branch: String(body.githubMirror.branch || 'main').trim().slice(0, 64),
        lastSyncedAt: db.settings.githubMirror?.lastSyncedAt || null,
      };
    }
    if (typeof body.xrayRunning === 'boolean') db.settings.xrayRunning = body.xrayRunning;
    if (typeof body.railwayMonthlyCreditUsd === 'number' && body.railwayMonthlyCreditUsd >= 0) {
      db.settings.railwayMonthlyCreditUsd = body.railwayMonthlyCreditUsd;
    }
    if (typeof body.railwayUsedCreditUsd === 'number' && body.railwayUsedCreditUsd >= 0) {
      db.settings.railwayUsedCreditUsd = body.railwayUsedCreditUsd;
    }
    if (typeof body.announcementTitle === 'string') {
      db.settings.announcementTitle = body.announcementTitle.trim().slice(0, 140);
      db.settings.announcementUpdatedAt = new Date().toISOString();
    }
    if (typeof body.announcementBody === 'string') {
      db.settings.announcementBody = body.announcementBody.trim().slice(0, 2000);
      db.settings.announcementUpdatedAt = new Date().toISOString();
    }

    appendLog('system', 'Updated panel / Fragment / routing settings');
    saveDatabase(db);
    res.json({settings: db.settings, logs: db.logs, metrics: computeMetrics()});
  });

  app.get('/api/xray/config', requireAuth, (_req: Request, res: Response) => {
    const activeClients = db.clients
      .filter((c) => isClientActive(c).active)
      .map((c) => ({id: c.uuid, email: `${c.name}@pompnet`, level: 0}));

    const outbounds: Array<Record<string, unknown>> = [
      {
        protocol: 'freedom',
        tag: 'direct',
        ...(db.settings.fragment.enabled
          ? {
              settings: {
                fragment: {
                  packets: db.settings.fragment.packets,
                  length: db.settings.fragment.length,
                  interval: db.settings.fragment.interval,
                },
              },
            }
          : {}),
      },
      {protocol: 'blackhole', tag: 'block'},
    ];

    res.json({
      log: {loglevel: 'warning'},
      inbounds: [
        {
          listen: '127.0.0.1',
          port: db.settings.inboundPort,
          protocol: 'vless',
          settings: {clients: activeClients, decryption: 'none'},
          streamSettings: {
            network: 'ws',
            security: 'none',
            wsSettings: {path: db.settings.wsPath},
          },
          sniffing: {enabled: true, destOverride: ['http', 'tls', 'quic']},
        },
      ],
      outbounds,
    });
  });

  app.get('/api/panel/export', requireAuth, (_req: Request, res: Response) => {
    res.json({
      exportedAt: new Date().toISOString(),
      brand: db.settings.brandName,
      settings: db.settings,
      clients: db.clients,
      nodes: db.nodes,
    });
  });

  app.post('/api/panel/import', requireAuth, (req: Request, res: Response) => {
    const body = req.body as {
      clients?: VpnClient[];
      nodes?: ProxyNode[];
      settings?: Partial<PanelSettings>;
    };
    if (Array.isArray(body.clients)) {
      db.clients = body.clients.slice(0, 500);
    }
    if (Array.isArray(body.nodes)) {
      db.nodes = body.nodes.slice(0, 100);
    }
    if (body.settings && typeof body.settings === 'object') {
      db.settings = {
        ...db.settings,
        ...body.settings,
        telegramBot: db.settings.telegramBot,
      };
    }
    appendLog('system', 'Restored panel configuration from JSON backup');
    saveDatabase(db);
    res.json({
      ok: true,
      settings: db.settings,
      clients: db.clients,
      nodes: db.nodes,
      logs: db.logs,
      metrics: computeMetrics(),
    });
  });

  app.post('/api/deploy/cloudflare', requireAuth, async (req: Request, res: Response) => {
    const body = req.body as {
      cfApiToken?: unknown;
      cfAccountId?: unknown;
      workerName?: unknown;
      locationCode?: unknown;
      adminUser?: unknown;
      adminPass?: unknown;
      proxyIp?: unknown;
      wsPath?: unknown;
      telegramBotToken?: unknown;
      telegramAdminId?: unknown;
    };
    const cfApiToken = typeof body.cfApiToken === 'string' ? body.cfApiToken.trim() : '';
    const cfAccountId = typeof body.cfAccountId === 'string' ? body.cfAccountId.trim() : '';
    const locationCode = typeof body.locationCode === 'string' && body.locationCode.trim() ? body.locationCode.trim() : undefined;
    const loc = findCloudflareLocation(locationCode);
    const workerName =
      typeof body.workerName === 'string' && body.workerName.trim()
        ? body.workerName.trim()
        : `pompnet-${loc.code.toLowerCase()}`;
    const adminUser =
      typeof body.adminUser === 'string' && body.adminUser.trim()
        ? body.adminUser.trim()
        : 'ADMIN_tanel9990';
    const adminPass =
      typeof body.adminPass === 'string' && body.adminPass.trim()
        ? body.adminPass
        : 'ADMIN_tanel999000';
    const proxyIp = typeof body.proxyIp === 'string' && body.proxyIp.trim() ? body.proxyIp.trim() : loc.proxyIp;
    const wsPath = typeof body.wsPath === 'string' && body.wsPath.trim() ? body.wsPath.trim() : db.settings.wsPath;
    const telegramBotToken =
      typeof body.telegramBotToken === 'string' && body.telegramBotToken.trim()
        ? body.telegramBotToken.trim()
        : runtimeTelegramBotToken || '';
    const telegramAdminId =
      typeof body.telegramAdminId === 'string' && body.telegramAdminId.trim()
        ? body.telegramAdminId.trim()
        : db.settings.telegramBot?.adminChatId || '';

    try {
      const result = await deployToCloudflareLive({
        cfApiToken,
        cfAccountId,
        workerName,
        locationCode,
        adminUser,
        adminPass,
        proxyIp,
        wsPath,
        telegramBotToken,
        telegramAdminId,
        currentSettings: db.settings,
        currentClients: db.clients,
        currentNodes: db.nodes,
      });
      appendLog('system', `Live deployed to Cloudflare Workers (${result.panelUrl})`);
      saveDatabase(db);
      res.json(result);
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Cloudflare deployment failed'});
    }
  });

  app.post('/api/deploy/github', requireAuth, async (req: Request, res: Response) => {
    const body = req.body as {
      ghToken?: unknown;
      cfApiToken?: unknown;
      cfAccountId?: unknown;
      repoName?: unknown;
      workerName?: unknown;
      adminUser?: unknown;
      adminPass?: unknown;
      proxyIp?: unknown;
      wsPath?: unknown;
      telegramBotToken?: unknown;
      telegramAdminId?: unknown;
    };
    const ghToken = typeof body.ghToken === 'string' ? body.ghToken : '';
    const cfApiToken = typeof body.cfApiToken === 'string' ? body.cfApiToken : '';
    const cfAccountId = typeof body.cfAccountId === 'string' ? body.cfAccountId : '';
    const repoName = typeof body.repoName === 'string' ? body.repoName : 'pomp-net-mohammad';
    const workerName = typeof body.workerName === 'string' ? body.workerName : 'pomp-net-mohammad';
    const adminUser = typeof body.adminUser === 'string' ? body.adminUser : '';
    const adminPass = typeof body.adminPass === 'string' ? body.adminPass : '';
    const proxyIp = typeof body.proxyIp === 'string' ? body.proxyIp : db.settings.proxyIp;
    const wsPath = typeof body.wsPath === 'string' ? body.wsPath : db.settings.wsPath;
    const telegramBotToken = typeof body.telegramBotToken === 'string' ? body.telegramBotToken.trim() : '';
    const telegramAdminId = typeof body.telegramAdminId === 'string' ? body.telegramAdminId.trim() : '';

    try {
      const result = await deployToGitHubLive({
        ghToken,
        cfApiToken,
        cfAccountId,
        repoName,
        workerName,
        adminUser,
        adminPass,
        proxyIp,
        wsPath,
        telegramBotToken,
        telegramAdminId,
        currentSettings: db.settings,
        currentClients: db.clients,
        currentNodes: db.nodes,
      });
      appendLog('system', `Pushed source & triggered GitHub Actions deploy (${result.githubRepoUrl})`);
      saveDatabase(db);
      res.json(result);
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'GitHub deployment failed'});
    }
  });

  app.get('/api/deploy/single-worker', requireAuth, async (_req: Request, res: Response) => {
    try {
      const code = await buildSingleWorkerBundle(db.settings);
      res.json({filename: '_worker.js', code});
    } catch (err) {
      res.status(500).json({error: err instanceof Error ? err.message : 'Failed to compile _worker.js'});
    }
  });

  app.post('/api/deploy/github-mirror', requireAuth, async (req: Request, res: Response) => {
    const body = req.body as {ghToken?: unknown; repo?: unknown; branch?: unknown};
    const ghToken = typeof body.ghToken === 'string' ? body.ghToken : '';
    const repo = typeof body.repo === 'string' ? body.repo : db.settings.githubMirror?.repo || '';
    const branch = typeof body.branch === 'string' ? body.branch : db.settings.githubMirror?.branch || 'main';
    const enabledNodes = db.nodes.filter((n) => n.enabled);
    const activeClients = db.clients.filter((c) => isClientActive(c).active);
    const entries = activeClients.map((client) => {
      const uris = buildClientUris(client, enabledNodes, db.settings.serverHost);
      return {
        clientName: client.name,
        subToken: client.subToken,
        base64Payload: Buffer.from(uris.join('\n'), 'utf8').toString('base64'),
      };
    });

    try {
      const result = await publishGitHubSubMirror({ghToken, repo, branch, entries});
      db.settings.githubMirror = {
        repo: result.repo,
        branch: result.branch,
        lastSyncedAt: result.syncedAt,
      };
      appendLog('system', `Synced ${result.mirrors.length} failover sub links to GitHub (${result.repo})`);
      saveDatabase(db);
      res.json({...result, settings: db.settings});
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'GitHub mirror sync failed'});
    }
  });

  app.post('/api/telegram/setup', requireAuth, async (req: Request, res: Response) => {
    const body = req.body as {
      enabled?: unknown;
      botToken?: unknown;
      adminChatId?: unknown;
      notifyLogins?: unknown;
      notifyNewClients?: unknown;
      allowPublicConfigCreation?: unknown;
      trialQuotaGb?: unknown;
      trialDays?: unknown;
      webhookBaseUrl?: unknown;
    };
    const newToken = typeof body.botToken === 'string' ? body.botToken.trim() : '';
    if (newToken && !newToken.includes('...')) {
      runtimeTelegramBotToken = newToken;
      persistTelegramToken(newToken);
    }

    const currentBot = db.settings.telegramBot!;
    const webhookSecret = currentBot.webhookSecret || crypto.randomBytes(12).toString('hex');
    const trialQuotaGb =
      typeof body.trialQuotaGb === 'number' && Number.isFinite(body.trialQuotaGb)
        ? Math.max(1, Math.min(500, Math.round(body.trialQuotaGb)))
        : (currentBot.trialQuotaGb ?? 10);
    const trialDays =
      typeof body.trialDays === 'number' && Number.isFinite(body.trialDays)
        ? Math.max(1, Math.min(365, Math.round(body.trialDays)))
        : (currentBot.trialDays ?? 7);

    db.settings.telegramBot = {
      enabled: Boolean(body.enabled),
      botTokenSet: Boolean(runtimeTelegramBotToken),
      botTokenPreview: runtimeTelegramBotToken ? `${runtimeTelegramBotToken.slice(0, 6)}...` : '',
      adminChatId:
        typeof body.adminChatId === 'string' ? body.adminChatId.trim().slice(0, 128) : currentBot.adminChatId,
      webhookSecret,
      notifyLogins: typeof body.notifyLogins === 'boolean' ? body.notifyLogins : currentBot.notifyLogins,
      notifyNewClients:
        typeof body.notifyNewClients === 'boolean' ? body.notifyNewClients : currentBot.notifyNewClients,
      allowPublicConfigCreation:
        typeof body.allowPublicConfigCreation === 'boolean'
          ? body.allowPublicConfigCreation
          : Boolean(currentBot.allowPublicConfigCreation),
      trialQuotaGb,
      trialDays,
    };

    let webhookRegistered = false;
    const baseUrl =
      typeof body.webhookBaseUrl === 'string' && body.webhookBaseUrl.startsWith('https://')
        ? body.webhookBaseUrl.replace(/\/+$/, '')
        : '';

    const isPublicHttps =
      baseUrl.startsWith('https://') &&
      !baseUrl.includes('localhost') &&
      !baseUrl.includes('127.0.0.1') &&
      !baseUrl.includes('ais-dev-') &&
      !baseUrl.includes('ais-pre-');

    if (db.settings.telegramBot.enabled && runtimeTelegramBotToken) {
      void registerTelegramBotCommands(runtimeTelegramBotToken);
      if (isPublicHttps) {
        const hookUrl = `${baseUrl}/api/telegram/webhook/${webhookSecret}`;
        try {
          const hookRes = await fetch(`https://api.telegram.org/bot${runtimeTelegramBotToken}/setWebhook`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({url: hookUrl}),
            signal: AbortSignal.timeout(4500),
          });
          webhookRegistered = hookRes.ok;
        } catch {
          webhookRegistered = false;
        }
      }
    }

    webhookRegisteredRuntime = webhookRegistered;
    if (db.settings.telegramBot.enabled && runtimeTelegramBotToken && !webhookRegistered) {
      startTelegramPolling();
    } else {
      stopTelegramPolling();
    }

    appendLog('system', 'Updated personal Telegram Bot configuration');
    saveDatabase(db);
    res.json({
      settings: db.settings,
      webhookRegistered,
      pollingActive: telegramPollingActive,
      logs: db.logs,
    });
  });

  app.get('/api/telegram/status', requireAuth, async (_req: Request, res: Response) => {
    const botCfg = db.settings.telegramBot;
    const configured = Boolean(runtimeTelegramBotToken);
    const enabled = Boolean(botCfg?.enabled);
    if (!configured) {
      res.json({
        configured: false,
        enabled,
        pollingActive: false,
        webhookRegistered: false,
        botUsername: '',
        firstName: '',
        webhookUrl: '',
        pendingUpdateCount: 0,
      });
      return;
    }
    try {
      const [meRes, hookRes] = await Promise.all([
        fetch(`https://api.telegram.org/bot${runtimeTelegramBotToken}/getMe`, {
          signal: AbortSignal.timeout(4500),
        }),
        fetch(`https://api.telegram.org/bot${runtimeTelegramBotToken}/getWebhookInfo`, {
          signal: AbortSignal.timeout(4500),
        }),
      ]);
      const meJson = (await meRes.json().catch(() => ({}))) as {
        ok?: boolean;
        result?: {username?: string; first_name?: string};
      };
      const hookJson = (await hookRes.json().catch(() => ({}))) as {
        ok?: boolean;
        result?: {url?: string; pending_update_count?: number; last_error_message?: string};
      };
      const webhookUrl = hookJson.result?.url || '';
      res.json({
        configured: true,
        enabled,
        pollingActive: telegramPollingActive,
        webhookRegistered: Boolean(webhookUrl),
        botUsername: meJson.result?.username || '',
        firstName: meJson.result?.first_name || '',
        webhookUrl,
        pendingUpdateCount: hookJson.result?.pending_update_count || 0,
        error: !meRes.ok ? 'Telegram token rejected by Bot API' : hookJson.result?.last_error_message || '',
      });
    } catch {
      res.json({
        configured: true,
        enabled,
        pollingActive: telegramPollingActive,
        webhookRegistered: webhookRegisteredRuntime,
        botUsername: '',
        firstName: '',
        webhookUrl: '',
        pendingUpdateCount: 0,
        error: 'Unable to reach Telegram API right now (panel remains always-on)',
      });
    }
  });

  app.post('/api/telegram/test', requireAuth, async (_req: Request, res: Response) => {
    const rawIds = db.settings.telegramBot?.adminChatId || '';
    const firstChatId = rawIds
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)[0];
    if (!runtimeTelegramBotToken || !firstChatId) {
      res.status(400).json({error: 'Configure Bot Token and Admin Chat ID first'});
      return;
    }
    const ok = await sendTelegramText(
      firstChatId,
      `❤️ <b>${escapeHtml(db.settings.brandName)}</b>\n✅ Telegram Bot connected successfully!\n• Active Clients: ${db.clients.filter((c) => isClientActive(c).active).length}\n• Nodes: ${db.nodes.filter((n) => n.enabled).length}`,
    );
    if (!ok) {
      res.status(400).json({error: 'Telegram API rejected message or timed out. Panel remains unlocked.'});
      return;
    }
    res.json({sent: true});
  });

  app.post('/api/telegram/send-menu', requireAuth, async (_req: Request, res: Response) => {
    const rawIds = db.settings.telegramBot?.adminChatId || '';
    const firstChatId = rawIds
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)[0];
    if (!runtimeTelegramBotToken || !firstChatId) {
      res.status(400).json({error: 'Configure Bot Token and Admin Chat ID first'});
      return;
    }
    const ok = await sendTelegramRich(
      firstChatId,
      `🎨 <b>منوی شیشه‌ای رنگی ${escapeHtml(db.settings.brandName)}</b>\nدکمه‌های زیر همیشه آنلاین هستند و روی کلودفلر بدون قطعی کار می‌کنند:`,
      buildColorfulTelegramMenu(true),
    );
    if (!ok) {
      res.status(400).json({error: 'Telegram rejected menu or timed out. Panel remains online.'});
      return;
    }
    res.json({sent: true});
  });

  app.post('/api/cloudflare/apply-location', requireAuth, (req: Request, res: Response) => {
    const body = req.body as {locationCode?: unknown};
    const loc = findCloudflareLocation(typeof body.locationCode === 'string' ? body.locationCode : '');
    db.settings.proxyIp = loc.proxyIp;
    db.settings.routing = {...db.settings.routing, egressRegion: loc.countryCode};
    db.nodes = db.nodes.map((n) => (n.tag !== 'Worker' ? {...n, address: loc.cleanIp} : n));
    appendLog('node', `Switched Cloudflare Edge location to ${loc.flag} ${loc.code} (${loc.cleanIp})`);
    saveDatabase(db);
    res.json({
      ok: true,
      location: loc,
      settings: db.settings,
      nodes: db.nodes,
      logs: db.logs,
      metrics: computeMetrics(),
    });
  });

  app.post('/api/telegram/webhook/:secret', async (req: Request, res: Response) => {
    try {
      const expectedSecret = db.settings.telegramBot?.webhookSecret || '';
      if (!expectedSecret || !safeCompareString(String(req.params.secret || ''), expectedSecret)) {
        res.status(403).json({error: 'Forbidden'});
        return;
      }
      await processTelegramUpdate(req.body as TelegramUpdate);
      res.json({ok: true});
    } catch {
      res.json({ok: true});
    }
  });

  app.get('/sub/:token', async (req: Request, res: Response) => {
    const token = String(req.params.token || '').trim();
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(token)) {
      res.status(404).send('Subscription not found');
      return;
    }

    const client = db.clients.find((c) => c.subToken === token);
    if (!client) {
      res.status(404).send('Subscription not found');
      return;
    }

    const status = isClientActive(client);
    const enabledNodes = db.nodes.filter((n) => n.enabled);
    const uris = status.active ? buildClientUris(client, enabledNodes, db.settings.serverHost) : [];

    const expireUnix = client.expiresAt
      ? Math.floor(new Date(client.expiresAt).getTime() / 1000)
      : 0;
    res.setHeader(
      'Subscription-Userinfo',
      `upload=${client.uploadBytes}; download=${client.downloadBytes}; total=${client.quotaBytes}; expire=${expireUnix}`,
    );
    res.setHeader('Profile-Title', `base64:${Buffer.from(`${db.settings.brandName} · ${client.name}`).toString('base64')}`);
    res.setHeader('Profile-Update-Interval', '6');

    const format = String(req.query.format || req.query.flag || '').toLowerCase();
    const ua = String(req.headers['user-agent'] || '').toLowerCase();

    if (format === 'vjson' || format === 'xray' || format === 'xray-json') {
      res.type('application/json; charset=utf-8').send(buildVjsonConfig(client, enabledNodes, db.settings.serverHost));
      return;
    }

    if (format === 'clash' || (!format && (ua.includes('clash') || ua.includes('mihomo') || ua.includes('stash')))) {
      res.type('text/yaml; charset=utf-8').send(buildClashYaml(client, enabledNodes, db.settings.serverHost));
      return;
    }

    if (
      format === 'singbox' ||
      format === 'sing-box' ||
      (!format && (ua.includes('sing-box') || ua.includes('sfa') || ua.includes('sfi')))
    ) {
      res.type('application/json; charset=utf-8').send(buildSingBoxJson(client, enabledNodes, db.settings.serverHost));
      return;
    }

    if (format === 'raw') {
      res.type('text/plain; charset=utf-8').send(uris.join('\n'));
      return;
    }

    if (
      format === 'v2rayng' ||
      format === 'base64' ||
      (!format &&
        (ua.includes('v2ray') ||
          ua.includes('nekoray') ||
          ua.includes('shadowrocket') ||
          ua.includes('hiddify') ||
          ua.includes('streisand') ||
          ua.includes('karing') ||
          ua.includes('curl')))
    ) {
      res.type('text/plain; charset=utf-8').send(Buffer.from(uris.join('\n'), 'utf8').toString('base64'));
      return;
    }

    const proto = req.protocol || 'https';
    const host = req.get('host') || db.settings.serverHost;
    const baseSubUrl = `${proto}://${host}/sub/${encodeURIComponent(client.subToken)}`;
    const qrDataUrl = await QRCode.toDataURL(baseSubUrl, {
      width: 220,
      margin: 1,
      color: {dark: '#070b16', light: '#f8fafc'},
    }).catch(() => '');
    res.type('text/html; charset=utf-8').send(renderClientSubscriptionHtml(client, uris, baseSubUrl, qrDataUrl));
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({noServer: true});

  httpServer.on('upgrade', (req, socket, head) => {
    const rawUrl = req.url || '/';
    const parsedPath = rawUrl.split('?')[0];
    const wsPath = db.settings.wsPath || '/pompnet-ws';

    if (
      parsedPath === wsPath ||
      parsedPath.startsWith(`${wsPath}/`) ||
      rawUrl.startsWith(wsPath) ||
      parsedPath === '/pompnet-ws' ||
      parsedPath === '/ws'
    ) {
      if (!db.settings.xrayRunning || db.settings.killSwitch) {
        socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws: any) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (ws: any) => {
    let targetSocket: net.Socket | null = null;
    let authenticatedClient: VpnClient | null = null;
    let isUdpDnsSession = false;
    let udpVlessHeaderSent = false;
    let vlessResponseHeader: Buffer = Buffer.from([0, 0]);
    let bytesReceived = 0;
    let bytesSent = 0;

    const cleanup = () => {
      if (targetSocket) {
        try {
          targetSocket.destroy();
        } catch {
          // ignore
        }
        targetSocket = null;
      }
      if (authenticatedClient) {
        authenticatedClient.usedBytes += bytesReceived + bytesSent;
        authenticatedClient.uploadBytes += bytesReceived;
        authenticatedClient.downloadBytes += bytesSent;
        authenticatedClient.lastSeenAt = new Date().toISOString();
        saveDatabase(db);
        authenticatedClient = null;
      }
    };

    const handleUdpDns = async (rawBuf: Buffer) => {
      let offset = 0;
      while (offset + 2 <= rawBuf.length) {
        const dnsLen = rawBuf.readUInt16BE(offset);
        offset += 2;
        if (dnsLen === 0 || offset + dnsLen > rawBuf.length) break;
        const dnsQuery = rawBuf.subarray(offset, offset + dnsLen);
        offset += dnsLen;
        try {
          const dohRes = await fetch('https://1.1.1.1/dns-query', {
            method: 'POST',
            headers: {'Content-Type': 'application/dns-message', Accept: 'application/dns-message'},
            body: dnsQuery as unknown as BodyInit,
          });
          if (dohRes.ok && ws.readyState === 1) {
            const ans = Buffer.from(await dohRes.arrayBuffer());
            bytesSent += ans.length;
            const lenPrefix = Buffer.allocUnsafe(2);
            lenPrefix.writeUInt16BE(ans.length, 0);
            if (!udpVlessHeaderSent) {
              udpVlessHeaderSent = true;
              ws.send(Buffer.concat([vlessResponseHeader, lenPrefix, ans]));
            } else {
              ws.send(Buffer.concat([lenPrefix, ans]));
            }
          }
        } catch {
          // ignore DoH error
        }
      }
    };

    ws.on('message', (data: unknown) => {
      const chunk = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
      bytesReceived += chunk.length;

      if (isUdpDnsSession) {
        void handleUdpDns(chunk);
        return;
      }

      if (!targetSocket) {
        const parsed = parseTunnelHandshakeNode(chunk, db);
        if (!parsed.ok || !parsed.client || !parsed.addressRemote || !parsed.portRemote) {
          try {
            ws.close(1008, parsed.error || 'Invalid handshake');
          } catch {
            // ignore
          }
          return;
        }

        authenticatedClient = parsed.client;
        const isVless = parsed.protocol === 'vless';
        vlessResponseHeader = Buffer.from([parsed.vlessVersion || 0, 0]);
        const firstPayload = chunk.subarray(parsed.rawDataIndex || 0);

        if (parsed.isUdp && parsed.portRemote === 53) {
          isUdpDnsSession = true;
          udpVlessHeaderSent = !isVless;
          if (firstPayload.length > 0) {
            void handleUdpDns(firstPayload);
          } else if (isVless && !udpVlessHeaderSent) {
            udpVlessHeaderSent = true;
            ws.send(vlessResponseHeader);
          }
          return;
        }

        try {
          const clientSock = net.connect(parsed.portRemote, parsed.addressRemote, () => {
            if (isVless && ws.readyState === 1) {
              ws.send(vlessResponseHeader);
            }
            if (firstPayload.length > 0) {
              clientSock.write(firstPayload);
            }
          });

          clientSock.on('data', (remoteData: Buffer) => {
            bytesSent += remoteData.length;
            if (ws.readyState === 1) {
              ws.send(remoteData);
            }
          });

          clientSock.on('error', () => {
            cleanup();
            try {
              ws.close(1011, 'Upstream TCP error');
            } catch {
              // ignore
            }
          });

          clientSock.on('close', () => {
            cleanup();
            try {
              ws.close(1000);
            } catch {
              // ignore
            }
          });

          targetSocket = clientSock;
        } catch {
          cleanup();
          try {
            ws.close(1011, 'Connection failed');
          } catch {
            // ignore
          }
        }
      } else {
        if (targetSocket.writable) {
          targetSocket.write(chunk);
        }
      }
    });

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[Pomp Net Mohammad] Panel server listening on http://0.0.0.0:${PORT}`);

    const botCfg = db.settings.telegramBot;
    const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (botCfg?.enabled && runtimeTelegramBotToken) {
      void registerTelegramBotCommands(runtimeTelegramBotToken);
      const hasPublicUrl =
        Boolean(botCfg.webhookSecret) &&
        appUrl.startsWith('https://') &&
        !appUrl.includes('MY_APP_URL') &&
        !appUrl.includes('localhost') &&
        !appUrl.includes('127.0.0.1') &&
        !appUrl.includes('ais-dev-') &&
        !appUrl.includes('ais-pre-');
      if (hasPublicUrl) {
        const hookUrl = `${appUrl}/api/telegram/webhook/${botCfg.webhookSecret}`;
        void fetch(`https://api.telegram.org/bot${runtimeTelegramBotToken}/setWebhook`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({url: hookUrl}),
          signal: AbortSignal.timeout(4500),
        })
          .then((r) => {
            webhookRegisteredRuntime = r.ok;
            if (!r.ok) startTelegramPolling();
          })
          .catch(() => {
            webhookRegisteredRuntime = false;
            startTelegramPolling();
          });
      } else {
        startTelegramPolling();
      }
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start Pomp Net Mohammad server:', err);
  process.exit(1);
});
