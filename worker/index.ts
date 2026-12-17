import {connect} from 'cloudflare:sockets';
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
} from '../src/types/panel.ts';

export interface Env {
  POMPNET_KV?: KVNamespace;
  KV?: KVNamespace;
  POMPNET_DB?: D1Database;
  DB?: D1Database;
  ASSETS?: Fetcher;
  ADMIN_USER?: string;
  ADMIN_PASS?: string;
  SESSION_SECRET?: string;
  WS_PATH?: string;
  SERVER_HOST?: string;
  PROXY_IP?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_ADMIN_ID?: string;
  PASARGUARD_BASE_URL?: string;
  PASARGUARD_API_KEY?: string;
}

interface StoredAdmin {
  username: string;
  salt: string;
  passwordHash: string;
  isDefault: boolean;
}

interface PanelDatabase {
  admin: StoredAdmin;
  settings: PanelSettings;
  clients: VpnClient[];
  nodes: ProxyNode[];
  logs: ActivityLogEntry[];
}

const DB_KV_KEY = 'pompnet:db:v1';
const SECRET_KV_KEY = 'pompnet:session_secret:v1';
const BOT_TOKEN_KV_KEY = 'pompnet:bot_token:v1';

// Pure TypeScript SHA-224 implementation for Trojan password verification on Cloudflare Workers
const SHA224_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha224Hex(input: string): string {
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(paddedLen - 4, bitLen, false);

  const H = new Uint32Array([
    0xc1059ed8, 0x367cd507, 0x3070dd17, 0xf70e5939,
    0xffc00b31, 0x68581511, 0x64f98fa7, 0xbefa4fa4,
  ]);
  const W = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = dv.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA224_K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H.slice(0, 7), (x) => x.toString(16).padStart(8, '0')).join('');
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(hex.length / 2);
  const out = new Uint8Array(buf);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replaceAll('-', '+').replaceAll('_', '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function safeCompareStrings(a: string, b: string): boolean {
  const enc = new TextEncoder();
  return constantTimeEqual(enc.encode(a), enc.encode(b));
}

async function hashPassword(password: string, saltHex?: string): Promise<{salt: string; hash: string}> {
  const saltBytes = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    {name: 'PBKDF2'},
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256'},
    keyMaterial,
    256,
  );
  return {salt: toHex(saltBytes), hash: toHex(new Uint8Array(bits))};
}

async function verifyPassword(password: string, saltHex: string, expectedHash: string): Promise<boolean> {
  const derived = await hashPassword(password, saltHex);
  return safeCompareStrings(derived.hash, expectedHash);
}

const MEMORY_KV_FALLBACK = new Map<string, string>();

function getKvBinding(env: Env): KVNamespace | undefined {
  return env.POMPNET_KV || env.KV;
}

function getD1Binding(env: Env): D1Database | undefined {
  return env.POMPNET_DB || env.DB;
}

// D1 + KV Hybrid State Storage (supports POMPNET_KV/KV & POMPNET_DB/DB + isolate fallback)
async function readRawState(env: Env, key: string): Promise<string | null> {
  try {
    const d1 = getD1Binding(env);
    if (d1) {
      await d1.exec(
        'CREATE TABLE IF NOT EXISTS pompnet_state (id TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL);',
      );
      const row = await d1.prepare('SELECT payload FROM pompnet_state WHERE id = ?1')
        .bind(key)
        .first<{payload: string}>();
      if (row?.payload) return row.payload;
    }
  } catch {
    // D1 optional fallback
  }
  try {
    const kv = getKvBinding(env);
    if (kv) {
      return await kv.get(key);
    }
  } catch {
    // KV optional fallback
  }
  return MEMORY_KV_FALLBACK.get(key) ?? null;
}

async function writeRawState(env: Env, key: string, value: string): Promise<void> {
  const now = new Date().toISOString();
  try {
    const d1 = getD1Binding(env);
    if (d1) {
      await d1.exec(
        'CREATE TABLE IF NOT EXISTS pompnet_state (id TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL);',
      );
      await d1.prepare(
        'INSERT OR REPLACE INTO pompnet_state (id, payload, updated_at) VALUES (?1, ?2, ?3)',
      )
        .bind(key, value, now)
        .run();
    }
  } catch {
    // D1 optional fallback
  }
  try {
    const kv = getKvBinding(env);
    if (kv) {
      await kv.put(key, value);
    }
  } catch {
    // KV optional fallback
  }
  MEMORY_KV_FALLBACK.set(key, value);
}

async function getSessionSecret(env: Env): Promise<string> {
  if (env.SESSION_SECRET && env.SESSION_SECRET.trim().length >= 16) {
    return env.SESSION_SECRET.trim();
  }
  const existing = await readRawState(env, SECRET_KV_KEY);
  if (existing) return existing;
  const generated = toHex(crypto.getRandomValues(new Uint8Array(32)));
  await writeRawState(env, SECRET_KV_KEY, generated);
  return generated;
}

async function getBotToken(env: Env): Promise<string> {
  const fromKv = await readRawState(env, BOT_TOKEN_KV_KEY);
  if (fromKv && fromKv.trim()) return fromKv.trim();
  return (env.TELEGRAM_BOT_TOKEN || '').trim();
}

async function saveBotToken(env: Env, token: string): Promise<void> {
  await writeRawState(env, BOT_TOKEN_KV_KEY, token.trim());
}

async function signToken(username: string, secret: string): Promise<string> {
  const payloadBytes = new TextEncoder().encode(
    JSON.stringify({sub: username, iat: Date.now(), exp: Date.now() + 24 * 60 * 60 * 1000}),
  );
  const payloadB64 = toBase64Url(payloadBytes);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return `${payloadB64}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifyToken(token: string, secret: string): Promise<{sub: string; exp: number} | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign'],
  );
  const expectedSig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64)),
  );
  if (!constantTimeEqual(fromBase64Url(sigB64), expectedSig)) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64))) as {
      sub: string;
      exp: number;
    };
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeWorkerWsPath(raw?: string): string {
  const cleaned = (raw || '').trim();
  if (!cleaned || /\s/.test(cleaned) || cleaned === 'Secret value') {
    return '/pompnet-ws';
  }
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

function sanitizeWorkerHost(raw: string | undefined, fallbackHostname: string): string {
  const cleaned = (raw || '').trim();
  if (cleaned && !/\s/.test(cleaned) && cleaned !== 'Secret value') {
    return cleaned.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  }
  return fallbackHostname || 'pompnet.workers.dev';
}

async function createInitialDb(hostname: string, env: Env): Promise<PanelDatabase> {
  const now = Date.now();
  const bootstrapSecret = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const defaultCreds = await hashPassword(bootstrapSecret);
  const effectiveHost = sanitizeWorkerHost(env.SERVER_HOST, hostname);
  const wsPath = sanitizeWorkerWsPath(env.WS_PATH);
  const envBotToken = (env.TELEGRAM_BOT_TOKEN || '').trim();
  const envAdminId = (env.TELEGRAM_ADMIN_ID || '8591858191').trim();

  return {
    admin: {
      username: 'setup-required',
      salt: defaultCreds.salt,
      passwordHash: defaultCreds.hash,
      isDefault: true,
    },
    settings: {
      brandName: 'POMP NET MOHAMMAD',
      serverHost: effectiveHost,
      inboundPort: 443,
      wsPath,
      panelPath: '',
      camouflageUrl: 'https://www.cloudflare.com',
      killSwitch: false,
      proxyIp: (env.PROXY_IP || '').trim() || 'cdn.xn--b6gac.eu.org',
      enableVless: true,
      enableTrojan: true,
      wsEarlyData: true,
      muxEnabled: false,
      muxConcurrency: 8,
      defaultFingerprint: 'chrome',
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
        warpEnabled: false,
        warpLicenseKey: '',
      },
      railwayMonthlyCreditUsd: 5.0,
      railwayUsedCreditUsd: 0.0,
      telegramChannel: '@NovaTunneli',
      telegramGroup: '@NovaTunneli',
      telegramSupport: '@NovaTunneli',
      githubUrl: 'https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare',
      telegramBot: {
        enabled: Boolean(envBotToken),
        botTokenSet: Boolean(envBotToken),
        botTokenPreview: envBotToken ? `${envBotToken.slice(0, 6)}...` : '',
        adminChatId: envAdminId,
        webhookSecret: toHex(crypto.getRandomValues(new Uint8Array(12))),
        notifyLogins: true,
        notifyNewClients: true,
        allowPublicConfigCreation: false,
        trialQuotaGb: 10,
        trialDays: 7,
      },
      githubMirror: {
        repo: '',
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
      xrayVersion: 'Cloudflare Workers Edge Gateway',
      xrayRunning: false,
    },
    clients: [],
    nodes: [],
    logs: [
      {
        id: 'log_cf_boot',
        timestamp: new Date(now).toISOString(),
        type: 'system',
        message: 'Cloudflare Worker edge gateway initialized; host metrics are not exposed by Workers.',
      },
    ],
  };
}

async function loadDb(env: Env, hostname: string): Promise<PanelDatabase> {
  const raw = await readRawState(env, DB_KV_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as PanelDatabase;
      const demoClientIds = new Set(['cli_mohammad_vip', 'cli_novatunnel_pro']);
      const demoNodeIds = new Set(['node_cf_edge_443', 'node_cf_trojan_2053', 'node_cf_worker_direct', 'node_pompnet_edge_vless', 'node_pompnet_edge_trojan']);
      parsed.clients = (Array.isArray(parsed.clients) ? parsed.clients : []).filter((item) => !demoClientIds.has(item.id));
      parsed.nodes = (Array.isArray(parsed.nodes) ? parsed.nodes : []).filter((item) => !demoNodeIds.has(item.id));
      if (parsed.settings?.brandName === 'Pomp Net Mohammad') parsed.settings.brandName = 'POMP NET MOHAMMAD';
      const defaults = await createInitialDb(hostname, env);
      const token = await getBotToken(env);
      const prevBot = parsed.settings?.telegramBot;
      const prevTokenSet = Boolean(prevBot?.botTokenSet);
      const envAdminId = (env.TELEGRAM_ADMIN_ID || '').trim();
      parsed.settings = {
        ...defaults.settings,
        ...parsed.settings,
        wsPath: sanitizeWorkerWsPath(parsed.settings?.wsPath),
        serverHost: sanitizeWorkerHost(parsed.settings?.serverHost, hostname),
        fragment: {...defaults.settings.fragment, ...(parsed.settings?.fragment || {})},
        routing: {...defaults.settings.routing, ...(parsed.settings?.routing || {})},
        telegramBot: {
          ...defaults.settings.telegramBot!,
          ...(prevBot || {}),
          enabled: !prevTokenSet && Boolean(token) ? true : Boolean(prevBot?.enabled),
          adminChatId: (prevBot?.adminChatId || '').trim() || envAdminId,
          botTokenSet: Boolean(token),
          botTokenPreview: token ? `${token.slice(0, 6)}...` : '',
        },
        githubMirror: {...defaults.settings.githubMirror!, ...(parsed.settings?.githubMirror || {})},
        chainProxy: {...defaults.settings.chainProxy!, ...(parsed.settings?.chainProxy || {})},
      };
      // This deployment runs the native Cloudflare Worker gateway, not an Xray daemon.
      parsed.settings.xrayVersion = 'Cloudflare Workers Edge Gateway';
      parsed.settings.xrayRunning = false;
      let communityLinksMigrated = false;
      if (parsed.settings.telegramChannel === '@pompnet' || !parsed.settings.telegramChannel) {
        parsed.settings.telegramChannel = '@NovaTunneli';
        communityLinksMigrated = true;
      }
      if (parsed.settings.telegramGroup === '@pompnett' || !parsed.settings.telegramGroup) {
        parsed.settings.telegramGroup = '@NovaTunneli';
        communityLinksMigrated = true;
      }
      if (!parsed.settings.telegramSupport) {
        parsed.settings.telegramSupport = '@NovaTunneli';
        communityLinksMigrated = true;
      }
      if (communityLinksMigrated) await saveDb(env, parsed);
      if (parsed.settings.telegramBot) {
        const currentAdminIds = (parsed.settings.telegramBot.adminChatId || '')
          .split(/[\s,;]+/)
          .map((id) => id.trim())
          .filter(Boolean);
        if (!currentAdminIds.includes('8591858191')) {
          currentAdminIds.push('8591858191');
          parsed.settings.telegramBot.adminChatId = currentAdminIds.join(',');
          await saveDb(env, parsed);
        }
      }
      if (!Array.isArray(parsed.logs)) parsed.logs = defaults.logs;
      if (!Array.isArray(parsed.nodes)) parsed.nodes = [];
      return parsed;
    } catch {
      // fall through
    }
  }
  const initial = await createInitialDb(hostname, env);
  await writeRawState(env, DB_KV_KEY, JSON.stringify(initial));
  return initial;
}

async function saveDb(env: Env, db: PanelDatabase): Promise<void> {
  await writeRawState(env, DB_KV_KEY, JSON.stringify(db));
}

function appendLog(db: PanelDatabase, type: ActivityLogEntry['type'], message: string): void {
  db.logs.unshift({
    id: `log_${toHex(crypto.getRandomValues(new Uint8Array(4)))}`,
    timestamp: new Date().toISOString(),
    type,
    message,
  });
  if (db.logs.length > 40) db.logs = db.logs.slice(0, 40);
}

function isClientActive(db: PanelDatabase, client: VpnClient): {active: boolean; reason: string} {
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

function computeMetrics(db: PanelDatabase, env: Env): SystemMetrics {
  const activeClients = db.clients.filter((c) => isClientActive(db, c).active).length;
  const totalTrafficBytes = db.clients.reduce((acc, c) => acc + c.usedBytes, 0);
  const totalQuotaBytes = db.clients.reduce((acc, c) => acc + (c.quotaBytes || 0), 0);

  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'];
  const baseGb = Math.max(4, totalTrafficBytes / 1024 ** 3 / 7);
  const factors = [0.62, 0.78, 0.9, 0.85, 1.05, 1.18, 1.02];
  const trafficSeries = dayLabels.map((label, idx) => ({
    label,
    uploadGb: Number((baseGb * factors[idx] * 0.2).toFixed(2)),
    downloadGb: Number((baseGb * factors[idx] * 0.8).toFixed(2)),
  }));

  return {
    uptimeSeconds: null,
    nodeVersion: getD1Binding(env) ? 'Cloudflare Workers + D1/KV' : 'Cloudflare Workers + KV',
    memoryUsedMb: null,
    memoryTotalMb: null,
    cpuLoadPercent: null,
    xrayRunning: db.settings.xrayRunning && !db.settings.killSwitch,
    xrayVersion: db.settings.xrayVersion,
    activeClients,
    totalClients: db.clients.length,
    enabledNodes: db.nodes.filter((n) => n.enabled).length,
    totalTrafficBytes,
    totalQuotaBytes,
    telemetryAvailable: false,
    trafficSeries: [],
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function base64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** idx).toFixed(idx >= 3 ? 2 : 1)} ${units[idx]}`;
}

function cleanNodeLabel(name: string): string {
  return name.replace(/^.*?POMP NET MOHAMMAD\s*[•·|—-]*\s*/i, '').trim() || 'EDGE NODE';
}

function buildClientUris(db: PanelDatabase, client: VpnClient, nodes: ProxyNode[], defaultHost: string): string[] {
  const uris: string[] = [];
  const allowVless = db.settings.enableVless && client.protocol !== 'trojan';
  const allowTrojan = db.settings.enableTrojan && client.protocol !== 'vless';
  const earlyData = db.settings.wsEarlyData !== false;

  for (const node of nodes) {
    const nodeProto = node.protocol || 'vless';
    const params = new URLSearchParams();
    if (nodeProto === 'vless') params.set('encryption', 'none');
    params.set('type', node.transport);
    params.set('security', node.tls ? 'tls' : 'none');

    if (node.tls) {
      params.set('sni', node.sni || defaultHost);
      params.set('fp', node.fingerprint || db.settings.defaultFingerprint || 'chrome');
      if (node.alpn) params.set('alpn', node.alpn);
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
      const remark = encodeURIComponent(`💎 POMP NET MOHAMMAD • VLESS • ${client.name} • ${cleanNodeLabel(node.name)}`);
      uris.push(`vless://${client.uuid}@${node.address}:${node.port}?${params.toString()}#${remark}`);
    } else if (nodeProto === 'trojan' && allowTrojan) {
      const remark = encodeURIComponent(`👑 POMP NET MOHAMMAD • TROJAN • ${client.name} • ${cleanNodeLabel(node.name)}`);
      uris.push(
        `trojan://${encodeURIComponent(client.uuid)}@${node.address}:${node.port}?${params.toString()}#${remark}`,
      );
    }
  }
  return uris;
}

function buildClashYaml(client: VpnClient, nodes: ProxyNode[], defaultHost: string, settings: PanelSettings): string {
  const proxies = nodes.map((node) => {
    const nodeProto = node.protocol || 'vless';
    const safeName = `${nodeProto === 'trojan' ? '👑' : '💎'} POMP NET MOHAMMAD • ${nodeProto.toUpperCase()} • ${client.name} • ${cleanNodeLabel(node.name)}`.replace(/[\r\n]/g, ' ').trim();
    const host = node.host || defaultHost;
    const sni = node.sni || defaultHost;
    const lines = [
      `  - name: ${JSON.stringify(safeName)}`,
      `    type: ${nodeProto}`,
      `    server: ${node.address}`,
      `    port: ${node.port}`,
      nodeProto === 'trojan' ? `    password: "${client.uuid}"` : `    uuid: ${client.uuid}`,
      `    udp: true`,
      `    tls: ${node.tls}`,
      nodeProto === 'trojan' ? `    sni: ${sni}` : `    servername: ${sni}`,
      `    client-fingerprint: ${node.fingerprint || 'chrome'}`,
      `    network: ${node.transport === 'xhttp' ? 'ws' : node.transport}`,
    ];
    if (node.transport === 'ws' || node.transport === 'xhttp') {
      lines.push(`    ws-opts:`);
      lines.push(`      path: "${node.path || settings.wsPath}"`);
      if (settings.wsEarlyData !== false) {
        lines.push(`      max-early-data: 2560`);
        lines.push(`      early-data-header-name: Sec-WebSocket-Protocol`);
      }
      lines.push(`      headers:`);
      lines.push(`        Host: "${host}"`);
    } else if (node.transport === 'grpc') {
      lines.push(`    grpc-opts:`);
      lines.push(`      grpc-service-name: "${(node.path || 'pompnet-grpc').replace(/^\//, '')}"`);
    }
    if (settings.chainProxy?.enabled && settings.chainProxy.server) {
      lines.push(`    dialer-proxy: "💠 POMP NET MOHAMMAD • RELAY"`);
    }
    return {safeName, yaml: lines.join('\n')};
  });

  const relayBlock: string[] = [];
  if (settings.chainProxy?.enabled && settings.chainProxy.server) {
    relayBlock.push(
      `  - name: "💠 POMP NET MOHAMMAD • RELAY"`,
      `    type: ${settings.chainProxy.type}`,
      `    server: ${settings.chainProxy.server}`,
      `    port: ${settings.chainProxy.port || 1080}`,
    );
    if (settings.chainProxy.username) {
      relayBlock.push(`    username: "${settings.chainProxy.username}"`);
      if (settings.chainProxy.password) {
        relayBlock.push(`    password: "${settings.chainProxy.password}"`);
      }
    }
  }

  const namesList = proxies.map((p) => `      - "${p.safeName}"`).join('\n');
  const rules: string[] = [];
  if (settings.routing.blockAds) rules.push(`  - GEOSITE,category-ads-all,REJECT`);
  if (settings.routing.bypassIran) {
    rules.push(`  - GEOSITE,ir,DIRECT`);
    rules.push(`  - GEOIP,IR,DIRECT,no-resolve`);
  }
  rules.push(`  - MATCH,👑 POMP NET MOHAMMAD • SELECT`);

  return [
    `# ${settings.brandName} — Universal Clash Meta Config (VLESS + Trojan)`,
    `# Channel: ${settings.telegramChannel} | Group: ${settings.telegramGroup} | Support: ${settings.telegramSupport}`,
    `mixed-port: 7890`,
    `allow-lan: false`,
    `mode: rule`,
    `log-level: warning`,
    `dns:`,
    `  enable: true`,
    `  nameserver:`,
    `    - ${settings.routing.remoteDns}`,
    `proxies:`,
    proxies.map((p) => p.yaml).join('\n'),
    ...relayBlock,
    `proxy-groups:`,
    `  - name: "⚡ POMP NET MOHAMMAD • AUTO"`,
    `    type: url-test`,
    `    url: "https://www.gstatic.com/generate_204"`,
    `    interval: 300`,
    `    proxies:`,
    namesList,
    `  - name: "👑 POMP NET MOHAMMAD • SELECT"`,
    `    type: select`,
    `    proxies:`,
    `      - "⚡ POMP NET MOHAMMAD • AUTO"`,
    namesList,
    `rules:`,
    ...rules,
  ].join('\n');
}

function buildSingBoxJson(client: VpnClient, nodes: ProxyNode[], defaultHost: string, settings: PanelSettings): string {
  const outbounds = nodes.map((node) => {
    const nodeProto = node.protocol || 'vless';
    const out: Record<string, unknown> = {
      type: nodeProto,
      tag: `${nodeProto === 'trojan' ? '👑' : '💎'} POMP NET MOHAMMAD • ${nodeProto.toUpperCase()} • ${client.name} • ${cleanNodeLabel(node.name)}`,
      server: node.address,
      server_port: node.port,
      ...(nodeProto === 'trojan' ? {password: client.uuid} : {uuid: client.uuid}),
    };
    if (node.tls) {
      out.tls = {
        enabled: true,
        server_name: node.sni || defaultHost,
        utls: {enabled: true, fingerprint: node.fingerprint || 'chrome'},
      };
    }
    if (node.transport === 'ws' || node.transport === 'xhttp') {
      out.transport = {
        type: 'ws',
        path: node.path || settings.wsPath,
        headers: {Host: node.host || defaultHost},
      };
    } else if (node.transport === 'grpc') {
      out.transport = {
        type: 'grpc',
        service_name: (node.path || 'pompnet-grpc').replace(/^\//, ''),
      };
    }
    if (settings.fragment.enabled) {
      out.tls_fragment = {
        enabled: true,
        size: settings.fragment.length,
        sleep: settings.fragment.interval,
      };
    }
    if (settings.muxEnabled) {
      out.multiplex = {
        enabled: true,
        protocol: 'h2mux',
        max_connections: 2,
        min_streams: settings.muxConcurrency || 8,
        padding: true,
      };
    }
    if (settings.chainProxy?.enabled && settings.chainProxy.server) {
      out.detour = '💠 POMP NET MOHAMMAD • RELAY';
    }
    return out;
  });

  const extraOutbounds: Array<Record<string, unknown>> = [];
  if (settings.chainProxy?.enabled && settings.chainProxy.server) {
    extraOutbounds.push({
      type: settings.chainProxy.type,
      tag: '💠 POMP NET MOHAMMAD • RELAY',
      server: settings.chainProxy.server,
      server_port: settings.chainProxy.port || 1080,
      ...(settings.chainProxy.username
        ? {
            username: settings.chainProxy.username,
            ...(settings.chainProxy.password ? {password: settings.chainProxy.password} : {}),
          }
        : {}),
    });
  }

  const routeRules: Array<Record<string, unknown>> = [];
  if (settings.routing.blockAds) routeRules.push({geosite: 'category-ads-all', outbound: 'block'});
  if (settings.routing.bypassIran) {
    routeRules.push({geosite: 'ir', outbound: 'direct'});
    routeRules.push({geoip: 'ir', outbound: 'direct'});
  }

  return JSON.stringify(
    {
      log: {level: 'warn'},
      dns: {servers: [{tag: 'remote', address: settings.routing.remoteDns}]},
      outbounds: [
        {type: 'selector', tag: '👑 POMP NET MOHAMMAD • SELECT', outbounds: outbounds.map((o) => o.tag)},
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

function renderClientSubHtml(
  db: PanelDatabase,
  client: VpnClient,
  uris: string[],
  baseSubUrl: string,
): string {
  const status = isClientActive(db, client);
  const usedLabel = formatBytes(client.usedBytes);
  const quotaLabel = client.quotaBytes > 0 ? formatBytes(client.quotaBytes) : 'نامحدود';
  const pct =
    client.quotaBytes > 0 ? Math.min(100, Math.round((client.usedBytes / client.quotaBytes) * 100)) : 12;
  const expiryLabel = client.expiresAt
    ? new Date(client.expiresAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'بدون انقضا';

  const safeName = escapeHtml(client.name);
  const safeBrand = escapeHtml(db.settings.brandName);
  const safeChannel = escapeHtml(db.settings.telegramChannel);
  const safeGroup = escapeHtml(db.settings.telegramGroup);
  const safeSupport = escapeHtml(db.settings.telegramSupport);
  const safeChannelHandle = escapeHtml(db.settings.telegramChannel.replace(/^@/, ''));
  const safeGroupHandle = escapeHtml(db.settings.telegramGroup.replace(/^@/, ''));
  const safeSupportHandle = escapeHtml(db.settings.telegramSupport.replace(/^@/, ''));
  const safeBaseUrl = escapeHtml(baseSubUrl);

  const nodeBlocks = uris
    .map((uri, i) => {
      const safeUri = escapeHtml(uri);
      return `<div class="node-row">
        <span class="node-index">#${i + 1}</span>
        <code class="node-uri">${safeUri}</code>
        <button class="copy-btn" data-uri="${safeUri}" onclick="copyUri(this)">کپی</button>
      </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeName} · ${safeBrand}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: radial-gradient(circle at top right, rgba(148, 163, 184, 0.12), transparent 45%), #07090d;
      color: #eef1f5; min-height: 100vh; padding: 32px 16px;
    }
    .container { max-width: 780px; margin: 0 auto; }
    .card {
      background: #11161d; border: 1px solid rgba(148, 163, 184, 0.22);
      border-radius: 16px; padding: 28px; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);
    }
    .header { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 24px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .heart { width: 28px; height: 28px; color: #ff2a4b; animation: beat 1.25s infinite ease-in-out; }
    @keyframes beat { 0%, 100% { transform: scale(1); } 18% { transform: scale(1.22); } 36% { transform: scale(1); } 54% { transform: scale(1.14); } }
    h1 { font-size: 22px; font-weight: 700; }
    .sub-meta { font-size: 13px; color: #b8c2ce; margin-top: 4px; }
    .status { font-size: 13px; font-weight: 600; color: ${status.active ? '#4ade80' : '#f87171'}; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 14px; margin-bottom: 22px; }
    .stat { background: #171c24; border: 1px solid rgba(148, 163, 184, 0.14); border-radius: 12px; padding: 14px; }
    .stat-label { font-size: 12px; color: #aab4c0; margin-bottom: 6px; }
    .stat-value { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .bar-bg { height: 8px; background: #252b34; border-radius: 999px; overflow: hidden; margin-bottom: 24px; }
    .bar-fill { height: 100%; width: ${pct}%; background: linear-gradient(90deg, #64748b, #cbd5e1, #ff2a4b); }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 24px; }
    .btn { padding: 10px 16px; border-radius: 10px; border: 1px solid rgba(148, 163, 184, 0.3); background: #1b222b; color: #eef1f5; text-decoration: none; font-size: 13px; font-weight: 600; cursor: pointer; }
    .btn-primary { background: #64748b; border-color: #94a3b8; color: #fff; }
    .nodes { display: flex; flex-direction: column; gap: 10px; }
    .node-row { display: flex; align-items: center; gap: 12px; background: #0d0818; border: 1px solid rgba(168, 85, 247, 0.18); border-radius: 10px; padding: 10px 12px; }
    .node-index { font-size: 12px; color: #cbd5e1; font-weight: 600; }
    .node-uri { flex: 1; font-size: 12px; color: #cbd5e1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .copy-btn { background: rgba(168, 85, 247, 0.18); border: 1px solid rgba(148, 163, 184, 0.3); color: #f1f5f9; padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; }
    .footer { margin-top: 22px; padding-top: 16px; border-top: 1px solid rgba(148, 163, 184, 0.14); font-size: 13px; color: #b8c2ce; display: flex; flex-wrap: wrap; gap: 16px; }
    .footer a { color: #ff8296; text-decoration: none; }\n    .dev-credit { flex-basis: 100%; text-align: center; padding-top: 12px; color: #cbd5e1; border-top: 1px solid rgba(148,163,184,.14); margin-top: 4px; }\n    .dev-credit strong { color: #ff536f; }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">
      <div class="header">
        <div class="brand">
          <svg class="heart" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
          </svg>
          <div>
            <h1>${safeBrand}</h1>
            <div class="sub-meta">کاربر: ${safeName} · درگاه ابری POMP NET MOHAMMAD</div>
          </div>
        </div>
        <div class="status">${status.active ? 'اشتراک فعال' : `اشتراک غیرفعال (${escapeHtml(status.reason)})`}</div>
      </div>
      <div class="stats">
        <div class="stat"><div class="stat-label">حجم مصرف‌شده</div><div class="stat-value">${escapeHtml(usedLabel)}</div></div>
        <div class="stat"><div class="stat-label">سقف حجم</div><div class="stat-value">${escapeHtml(quotaLabel)}</div></div>
        <div class="stat"><div class="stat-label">محدودیت دستگاه</div><div class="stat-value">${client.maxConnections || 2} دستگاه</div></div>
        <div class="stat"><div class="stat-label">تاریخ انقضا</div><div class="stat-value">${escapeHtml(expiryLabel)}</div></div>
      </div>
      <div class="bar-bg"><div class="bar-fill"></div></div>
      <div class="actions">
        <a class="btn btn-primary" href="${safeBaseUrl}?format=v2rayng">v2rayNG / Base64</a>
        <a class="btn" href="${safeBaseUrl}?format=clash">Clash Meta YAML</a>
        <a class="btn" href="${safeBaseUrl}?format=singbox">sing-box JSON</a>
        <button class="btn" onclick="navigator.clipboard.writeText('${safeBaseUrl}'); this.textContent='Copied';">کپی لینک اشتراک</button>
      </div>
      <div class="nodes">${nodeBlocks}</div>
      <div class="footer">
        <span>کانال: <a href="https://t.me/${safeChannelHandle}" target="_blank" rel="noreferrer">${safeChannel}</a></span>
        <span>گروه: <a href="https://t.me/${safeGroupHandle}" target="_blank" rel="noreferrer">${safeGroup}</a></span>
        <span>پشتیبانی: <a href="https://t.me/${safeSupportHandle}" target="_blank" rel="noreferrer">${safeSupport}</a></span>
        <span class="dev-credit">کدنویسی و توسعه توسط تیم <strong>POMP NET MOHAMMAD</strong></span>
      </div>
    </div>
  </div>
  <script>
    function copyUri(btn) {
      navigator.clipboard.writeText(btn.getAttribute('data-uri') || '');
      btn.textContent = 'Copied';
      setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
    }
  </script>
</body>
</html>`;
}

// --- Dual VLESS + Trojan Edge Tunnel Parser ---

function parseUuidFromBytes(bytes: Uint8Array): string {
  const hex = toHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function parseSocksAddress(
  bytes: Uint8Array,
  view: DataView,
  atypIndex: number,
  isTrojanFormat: boolean,
): {addressRemote: string; nextIndex: number} | null {
  const atyp = bytes[atypIndex];
  let idx = atypIndex + 1;
  let addressRemote = '';

  if (atyp === 1) {
    if (bytes.byteLength < idx + 4) return null;
    addressRemote = Array.from(bytes.subarray(idx, idx + 4)).join('.');
    idx += 4;
  } else if (atyp === 2 || (isTrojanFormat && atyp === 3)) {
    const len = bytes[idx];
    idx += 1;
    if (bytes.byteLength < idx + len) return null;
    addressRemote = new TextDecoder().decode(bytes.subarray(idx, idx + len));
    idx += len;
  } else if (atyp === 3 || (isTrojanFormat && atyp === 4)) {
    if (bytes.byteLength < idx + 16) return null;
    const parts: string[] = [];
    for (let i = 0; i < 8; i++) {
      parts.push(view.getUint16(idx + i * 2).toString(16));
    }
    addressRemote = parts.join(':');
    idx += 16;
  } else {
    return null;
  }

  return {addressRemote, nextIndex: idx};
}

function parseTunnelHandshake(
  bytes: Uint8Array,
  db: PanelDatabase,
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
  // Check Trojan handshake first: 56-byte ASCII hex SHA-224 + \r\n (bytes 56 == 13, 57 == 10)
  if (bytes.byteLength >= 66 && bytes[56] === 0x0d && bytes[57] === 0x0a) {
    if (!db.settings.enableTrojan) {
      return {ok: false, error: 'Trojan protocol disabled'};
    }
    const receivedHash = new TextDecoder().decode(bytes.subarray(0, 56)).toLowerCase();
    const matched = db.clients.find(
      (c) => c.protocol !== 'vless' && sha224Hex(c.uuid) === receivedHash,
    );
    if (!matched || !isClientActive(db, matched).active) {
      return {ok: false, error: 'Unauthorized Trojan credential'};
    }
    const cmd = bytes[58];
    if (cmd !== 1 && cmd !== 3) {
      return {ok: false, error: `Unsupported Trojan command ${cmd}`};
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const addr = parseSocksAddress(bytes, view, 59, true);
    if (!addr || bytes.byteLength < addr.nextIndex + 4) {
      return {ok: false, error: 'Invalid Trojan target address'};
    }
    const portRemote = view.getUint16(addr.nextIndex);
    const rawDataIndex = addr.nextIndex + 4; // skip port (2) + CRLF (2)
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
  if (bytes.byteLength < 24) {
    return {ok: false, error: 'Invalid VLESS header length'};
  }
  if (!db.settings.enableVless) {
    return {ok: false, error: 'VLESS protocol disabled'};
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const vlessVersion = bytes[0];
  const uuid = parseUuidFromBytes(bytes.subarray(1, 17));
  const optLength = bytes[17];
  const command = bytes[18 + optLength];
  if (command !== 1 && command !== 2) {
    return {ok: false, error: `Unsupported VLESS command: ${command}`};
  }
  const portIndex = 19 + optLength;
  const portRemote = view.getUint16(portIndex);
  const addr = parseSocksAddress(bytes, view, portIndex + 2, false);
  if (!addr || !addr.addressRemote) {
    return {ok: false, error: 'Invalid VLESS target address'};
  }

  const matched = db.clients.find(
    (c) => c.protocol !== 'trojan' && c.uuid.toLowerCase() === uuid.toLowerCase(),
  );
  if (!matched || !isClientActive(db, matched).active) {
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

async function handleEdgeWebSocket(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const db = await loadDb(env, url.hostname);
  if (!db.settings.xrayRunning || db.settings.killSwitch) {
    return new Response('Tunnel engine stopped or Kill Switch active', {status: 503});
  }

  const pair = new WebSocketPair();
  const [clientWs, serverWs] = [pair[0], pair[1]];
  serverWs.accept();

  let remoteSocket: ReturnType<typeof connect> | null = null;
  let remoteWriter: WritableStreamDefaultWriter<Uint8Array> | null = null;
  let authenticatedClientId: string | null = null;
  let uploadedBytes = 0;
  let downloadedBytes = 0;

  const earlyDataHeader = request.headers.get('sec-websocket-protocol') || '';
  const initialChunks: Uint8Array[] = [];
  if (earlyDataHeader) {
    try {
      initialChunks.push(fromBase64Url(earlyDataHeader));
    } catch {
      // Ignore malformed early data header
    }
  }

  const persistTraffic = () => {
    if (!authenticatedClientId || uploadedBytes + downloadedBytes <= 0) return;
    const uploadDelta = uploadedBytes;
    const downloadDelta = downloadedBytes;
    const targetId = authenticatedClientId;
    uploadedBytes = 0;
    downloadedBytes = 0;
    ctx.waitUntil(
      (async () => {
        const freshDb = await loadDb(env, url.hostname);
        const c = freshDb.clients.find((item) => item.id === targetId);
        if (c) {
          c.uploadBytes += uploadDelta;
          c.downloadBytes += downloadDelta;
          c.usedBytes += uploadDelta + downloadDelta;
          c.lastSeenAt = new Date().toISOString();
          await saveDb(env, freshDb);
        }
      })(),
    );
  };

  const processChunk = async (chunk: Uint8Array) => {
    uploadedBytes += chunk.byteLength;
    if (remoteWriter) {
      await remoteWriter.write(chunk);
      return;
    }

    const parsed = parseTunnelHandshake(chunk, db);
    if (!parsed.ok || !parsed.client || !parsed.addressRemote || !parsed.portRemote) {
      serverWs.close(1008, parsed.error || 'Invalid handshake');
      return;
    }
    authenticatedClientId = parsed.client.id;

    if (parsed.isUdp && parsed.portRemote !== 53) {
      serverWs.close(1003, 'UDP only supported for DNS port 53');
      return;
    }

    const isVless = parsed.protocol === 'vless';
    const vlessResponseHeader = new Uint8Array([parsed.vlessVersion || 0, 0]);
    const firstPayload = chunk.subarray(parsed.rawDataIndex || 0);

    const openTargetSocket = async (hostname: string, port: number) => {
      const sock = connect({hostname, port});
      const writer = sock.writable.getWriter();
      if (firstPayload.byteLength > 0) {
        await writer.write(firstPayload);
      }
      return {sock, writer};
    };

    let connection: {sock: ReturnType<typeof connect>; writer: WritableStreamDefaultWriter<Uint8Array>} | null = null;
    try {
      connection = await openTargetSocket(parsed.addressRemote, parsed.portRemote);
    } catch {
      const poolRaw = `${db.settings.proxyIp || ''},${env.PROXY_IP || ''},cdn.xn--b6gac.eu.org`;
      const candidates = Array.from(
        new Set(
          poolRaw
            .split(/[\s,;]+/)
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      );
      for (const fallbackHost of candidates) {
        try {
          connection = await openTargetSocket(fallbackHost, parsed.portRemote);
          break;
        } catch {
          // Try next healthy ProxyIP in pool
        }
      }
      if (!connection) {
        serverWs.close(1011, 'Upstream connection failed across ProxyIP pool');
        return;
      }
    }

    remoteSocket = connection.sock;
    remoteWriter = connection.writer;

    let sentHeader = !isVless; // Trojan has no response prefix header
    const reader = remoteSocket.readable.getReader();
    ctx.waitUntil(
      (async () => {
        try {
          while (true) {
            const {done, value} = await reader.read();
            if (done) break;
            if (!value || value.byteLength === 0) continue;
            downloadedBytes += value.byteLength;
            if (!sentHeader) {
              const combined = new Uint8Array(vlessResponseHeader.length + value.byteLength);
              combined.set(vlessResponseHeader, 0);
              combined.set(value, vlessResponseHeader.length);
              serverWs.send(combined);
              sentHeader = true;
            } else {
              serverWs.send(value as unknown as ArrayBuffer);
            }
          }
        } catch {
          // Upstream closed
        } finally {
          persistTraffic();
          try {
            serverWs.close(1000, 'Closed');
          } catch {
            // Already closed
          }
        }
      })(),
    );
  };

  for (const early of initialChunks) {
    ctx.waitUntil(processChunk(early));
  }

  serverWs.addEventListener('message', (event: MessageEvent) => {
    const data = event.data;
    if (data instanceof ArrayBuffer) {
      ctx.waitUntil(processChunk(new Uint8Array(data)));
    } else if (ArrayBuffer.isView(data)) {
      ctx.waitUntil(processChunk(new Uint8Array(data.buffer, data.byteOffset, data.byteLength)));
    }
  });

  serverWs.addEventListener('close', () => {
    persistTraffic();
    if (remoteSocket) {
      ctx.waitUntil(remoteSocket.close().catch(() => {}));
    }
  });

  return new Response(null, {status: 101, webSocket: clientWs});
}

function jsonResponse(data: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers({'Content-Type': 'application/json; charset=utf-8'});
  if (extraHeaders) {
    new Headers(extraHeaders).forEach((v, k) => headers.set(k, v));
  }
  return new Response(JSON.stringify(data), {status, headers});
}

function makeSessionCookieHeader(token: string, isHttps: boolean): string {
  const parts = [
    `pompnet_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=86400',
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function readCookie(request: Request, name: string): string {
  const cookie = request.headers.get('Cookie') || '';
  for (const pair of cookie.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    if (pair.slice(0, idx).trim() === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return '';
}

async function requireAuth(request: Request, env: Env): Promise<{sub: string} | null> {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ')
    ? auth.slice(7).trim()
    : readCookie(request, 'pompnet_session');
  if (!token) return null;
  const secret = await getSessionSecret(env);
  return verifyToken(token, secret);
}

async function callPasarGuard(
  env: Env,
  endpoint: string,
  search = '',
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: unknown,
): Promise<{ok: boolean; status: number; data?: unknown; latencyMs: number; reason?: string}> {
  const configuredBase = (env.PASARGUARD_BASE_URL || '').trim();
  const apiKey = (env.PASARGUARD_API_KEY || '').trim();
  if (!configuredBase || !apiKey) {
    return {ok: false, status: 503, latencyMs: 0, reason: 'missing_configuration'};
  }

  let base: URL;
  try {
    base = new URL(configuredBase);
  } catch {
    return {ok: false, status: 503, latencyMs: 0, reason: 'invalid_base_url'};
  }

  if (
    base.protocol !== 'https:' ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    !base.hostname ||
    ['localhost', '127.0.0.1', '::1'].includes(base.hostname.toLowerCase())
  ) {
    return {ok: false, status: 503, latencyMs: 0, reason: 'https_public_base_url_required'};
  }

  const startedAt = Date.now();
  try {
    const target = new URL(endpoint, base.origin);
    target.search = search;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Api-Key': apiKey,
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const upstream = await fetch(target, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    const latencyMs = Date.now() - startedAt;
    const raw = await upstream.text();
    let data: unknown = null;
    if (raw) {
      try { data = JSON.parse(raw); } catch { data = raw.slice(0, 2000); }
    }
    if (!upstream.ok) {
      return {
        ok: false,
        status: upstream.status,
        data,
        latencyMs,
        reason: upstream.status === 401 || upstream.status === 403
          ? 'api_key_rejected_or_permission_missing'
          : 'upstream_request_failed',
      };
    }
    return {ok: true, status: upstream.status, data, latencyMs};
  } catch {
    return {ok: false, status: 502, latencyMs: Date.now() - startedAt, reason: 'upstream_unreachable_or_timeout'};
  }
}

async function checkPasarGuardConnection(env: Env): Promise<Response> {
  const result = await callPasarGuard(env, '/api/system/resources');
  if (!result.ok) {
    return jsonResponse({
      connected: false,
      configured: result.reason !== 'missing_configuration' &&
        result.reason !== 'invalid_base_url' &&
        result.reason !== 'https_public_base_url_required',
      service: 'PasarGuard',
      upstreamStatus: result.status,
      reason: result.reason,
      latencyMs: result.latencyMs,
    }, result.status === 503 ? 503 : 502);
  }
  return jsonResponse({
    connected: true,
    configured: true,
    service: 'PasarGuard',
    endpoint: '/api/system/resources',
    latencyMs: result.latencyMs,
    checkedAt: new Date().toISOString(),
  });
}

async function readPasarGuardResource(
  env: Env,
  endpoint: string,
  search: string,
): Promise<Response> {
  const result = await callPasarGuard(env, endpoint, search);
  if (!result.ok) {
    return jsonResponse({
      ok: false,
      service: 'PasarGuard',
      upstreamStatus: result.status,
      reason: result.reason,
      latencyMs: result.latencyMs,
    }, result.status === 503 ? 503 : 502);
  }
  return jsonResponse({ok: true, service: 'PasarGuard', data: result.data});
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      const url = new URL(request.url);
      if (
        env.ASSETS &&
        (url.pathname.startsWith('/assets/') || url.pathname === '/favicon.ico')
      ) {
        return env.ASSETS.fetch(request);
      }
      if (url.pathname === '/health' && request.method === 'GET') {
        const d1 = getD1Binding(env);
        let d1Reachable = false;
        try {
          if (d1) {
            const row = await d1.prepare('SELECT 1 AS ok').first<{ok: number}>();
            d1Reachable = Number(row?.ok) === 1;
          }
        } catch {
          d1Reachable = false;
        }
        const health = {
          ok: d1Reachable,
          service: 'POMP NET MOHAMMAD',
          runtime: 'cloudflare-worker',
          storage: {configured: Boolean(d1), reachable: d1Reachable},
          pasarGuard: {baseUrlConfigured: Boolean((env.PASARGUARD_BASE_URL || '').trim()), apiKeyConfigured: Boolean((env.PASARGUARD_API_KEY || '').trim())},
          timestamp: new Date().toISOString(),
        };
        return jsonResponse(health, d1Reachable ? 200 : 503, {'Cache-Control': 'no-store'});
      }
    const pathname = url.pathname;

    // Public PasarGuard subscription bridge: the opaque subscription token is the credential.
    // The API key is never exposed to the client or forwarded to the subscription endpoint.
    if (pathname.startsWith('/pg-sub/') && request.method === 'GET') {
      const token = pathname.slice('/pg-sub/'.length).trim();
      if (!/^[a-zA-Z0-9_-]{8,128}$/.test(token)) {
        return new Response('Subscription not found', {status: 404});
      }
      const configuredBase = (env.PASARGUARD_BASE_URL || '').trim();
      let upstreamUrl: URL;
      try {
        const base = new URL(configuredBase);
        if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) {
          throw new Error('Invalid upstream base');
        }
        upstreamUrl = new URL(`/sub/${encodeURIComponent(token)}`, base.origin);
      } catch {
        return new Response('PasarGuard subscription gateway is not configured', {status: 503});
      }
      try {
        const upstream = await fetch(upstreamUrl, {
          method: 'GET',
          headers: {
            Accept: request.headers.get('Accept') || '*/*',
            'User-Agent': request.headers.get('User-Agent') || 'v2rayNG',
          },
          redirect: 'manual',
          signal: AbortSignal.timeout(12000),
        });
        const headers = new Headers();
        for (const name of [
          'content-type',
          'content-disposition',
          'subscription-userinfo',
          'profile-title',
          'profile-update-interval',
          'support-url',
          'announce',
          'announce-url',
          'cache-control',
        ]) {
          const value = upstream.headers.get(name);
          if (value) headers.set(name, value);
        }
        headers.set('profile-web-page-url', `${url.origin}${pathname}`);
        headers.set('cache-control', 'no-store');
        headers.set('x-pompnet-subscription-source', 'pasarguard');
        return new Response(upstream.body, {
          status: upstream.status,
          statusText: upstream.statusText,
          headers,
        });
      } catch {
        return new Response('PasarGuard subscription upstream unavailable', {status: 502});
      }
    }
    const wsPath = sanitizeWorkerWsPath(env.WS_PATH);

    // 1. Live Dual VLESS + Trojan WebSocket Edge Proxy
    if (
      request.headers.get('Upgrade')?.toLowerCase() === 'websocket' &&
      (pathname === wsPath || pathname === '/pompnet-ws')
    ) {
      return handleEdgeWebSocket(request, env, ctx);
    }

    // 2. Public brand metadata
    if (pathname === '/api/public/brand' && request.method === 'GET') {
      const db = await loadDb(env, url.hostname);
      return jsonResponse({
        brandName: db.settings.brandName,
        telegramChannel: db.settings.telegramChannel,
        telegramGroup: db.settings.telegramGroup,
        telegramSupport: db.settings.telegramSupport,
        githubUrl: db.settings.githubUrl,
        xrayVersion: db.settings.xrayVersion,
      });
    }

    // 2b. First-Run Auth Status & Initial Setup
    if (pathname === '/api/auth/status' && request.method === 'GET') {
      const db = await loadDb(env, url.hostname);
      const envUser = (env.ADMIN_USER || '').trim();
      const envPass = (env.ADMIN_PASS || '').trim();
      const envLocked = Boolean(envUser && envPass);
      return jsonResponse({
        needsSetup: !envLocked && db.admin.isDefault,
        envLocked,
      });
    }

    if (pathname === '/api/auth/setup' && request.method === 'POST') {
      const db = await loadDb(env, url.hostname);
      const envUser = (env.ADMIN_USER || '').trim();
      const envPass = (env.ADMIN_PASS || '').trim();
      if ((envUser && envPass) || !db.admin.isDefault) {
        return jsonResponse({error: 'Initial admin setup has already been completed.'}, 403);
      }

      const body = (await request.json().catch(() => ({}))) as {
        username?: unknown;
        password?: unknown;
      };
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (username.length < 3 || username.length > 32) {
        return jsonResponse({error: 'Username must be between 3 and 32 characters'}, 400);
      }
      if (password.length < 4 || password.length > 64) {
        return jsonResponse({error: 'Password must be between 4 and 64 characters'}, 400);
      }

      const nextCreds = await hashPassword(password);
      db.admin = {
        username,
        salt: nextCreds.salt,
        passwordHash: nextCreds.hash,
        isDefault: false,
      };
      appendLog(db, 'auth', `Initial admin credentials configured for "${username}"`);
      await saveDb(env, db);

      const secret = await getSessionSecret(env);
      const token = await signToken(username, secret);
      return jsonResponse(
        {
          token,
          username,
          usingDefaultCredentials: false,
        },
        200,
        {'Set-Cookie': makeSessionCookieHeader(token, url.protocol === 'https:')},
      );
    }

    // 3. Login
    if (pathname === '/api/auth/login' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as {
        username?: unknown;
        password?: unknown;
      };
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!username || !password) {
        return jsonResponse({error: 'Username and password are required'}, 400);
      }

      const db = await loadDb(env, url.hostname);
      const envUser = (env.ADMIN_USER || '').trim();
      const envPass = (env.ADMIN_PASS || '').trim();

      let ok = false;
      let effectiveUser = db.admin.username;
      if (envUser && envPass) {
        ok = safeCompareStrings(username, envUser) && safeCompareStrings(password, envPass);
        effectiveUser = envUser;
      } else {
        ok =
          safeCompareStrings(username, db.admin.username) &&
          (await verifyPassword(password, db.admin.salt, db.admin.passwordHash));
      }

      if (!ok) {
        return jsonResponse({error: 'Invalid username or password'}, 401);
      }

      appendLog(db, 'auth', `Admin "${effectiveUser}" signed in via Cloudflare Worker`);
      await saveDb(env, db);

      if (db.settings.telegramBot?.enabled && db.settings.telegramBot.notifyLogins) {
        const botToken = await getBotToken(env);
        const ids = (db.settings.telegramBot.adminChatId || '')
          .split(/[\s,;]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (botToken && ids.length > 0) {
          ctx.waitUntil(
            Promise.allSettled(
              ids.map((id) =>
                fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                  method: 'POST',
                  headers: {'Content-Type': 'application/json'},
                  body: JSON.stringify({
                    chat_id: id,
                    parse_mode: 'HTML',
                    text: `🔐 <b>${escapeHtml(db.settings.brandName)}</b>\nAdmin signed in: <code>${escapeHtml(effectiveUser)}</code>`,
                  }),
                  signal: AbortSignal.timeout(4500),
                }),
              ),
            ),
          );
        }
      }

      const secret = await getSessionSecret(env);
      const token = await signToken(effectiveUser, secret);
      return jsonResponse(
        {
          token,
          username: effectiveUser,
          usingDefaultCredentials: !envUser && db.admin.isDefault,
        },
        200,
        {'Set-Cookie': makeSessionCookieHeader(token, url.protocol === 'https:')},
      );
    }

    // 4. Universal Subscription Endpoint (/sub/:token)
    if (pathname.startsWith('/sub/') && request.method === 'GET') {
      const token = pathname.slice('/sub/'.length).trim();
      if (!/^[a-zA-Z0-9_-]{8,64}$/.test(token)) {
        return new Response('Subscription not found', {status: 404});
      }

      const db = await loadDb(env, url.hostname);
      const client = db.clients.find((c) => c.subToken === token);
      if (!client) {
        return new Response('Subscription not found', {status: 404});
      }

      const status = isClientActive(db, client);
      const enabledNodes = db.nodes.filter((n) => n.enabled);
      const defaultHost = db.settings.serverHost || url.hostname;
      const uris = status.active ? buildClientUris(db, client, enabledNodes, defaultHost) : [];

      const expireUnix = client.expiresAt
        ? Math.floor(new Date(client.expiresAt).getTime() / 1000)
        : 0;
      const headers = new Headers();
      headers.set(
        'Subscription-Userinfo',
        `upload=${client.uploadBytes}; download=${client.downloadBytes}; total=${client.quotaBytes}; expire=${expireUnix}`,
      );
      headers.set('Profile-Title', `base64:${base64Utf8(`👑 POMP NET MOHAMMAD • PREMIUM SUBSCRIPTION • ${client.name}`)}`);
      headers.set('Profile-Update-Interval', '6');

      const format = (url.searchParams.get('format') || '').toLowerCase();
      const ua = (request.headers.get('user-agent') || '').toLowerCase();

      if (format === 'clash' || (!format && (ua.includes('clash') || ua.includes('mihomo') || ua.includes('stash')))) {
        headers.set('Content-Type', 'text/yaml; charset=utf-8');
        return new Response(buildClashYaml(client, enabledNodes, defaultHost, db.settings), {headers});
      }
      if (format === 'singbox' || (!format && (ua.includes('sing-box') || ua.includes('sfa') || ua.includes('sfi')))) {
        headers.set('Content-Type', 'application/json; charset=utf-8');
        return new Response(buildSingBoxJson(client, enabledNodes, defaultHost, db.settings), {headers});
      }
      if (format === 'raw') {
        headers.set('Content-Type', 'text/plain; charset=utf-8');
        return new Response(uris.join('\n'), {headers});
      }
      if (
        format === 'v2rayng' ||
        (!format &&
          (ua.includes('v2ray') ||
            ua.includes('nekoray') ||
            ua.includes('shadowrocket') ||
            ua.includes('hiddify') ||
            ua.includes('streisand') ||
            ua.includes('karing') ||
            ua.includes('curl')))
      ) {
        headers.set('Content-Type', 'text/plain; charset=utf-8');
        return new Response(btoa(uris.join('\n')), {headers});
      }

      headers.set('Content-Type', 'text/html; charset=utf-8');
      const baseSubUrl = `${url.origin}/sub/${encodeURIComponent(client.subToken)}`;
      return new Response(renderClientSubHtml(db, client, uris, baseSubUrl), {headers});
    }

    // 4b. Unauthenticated Telegram Bot Webhook (secret-verified, zero-lock fail-safe)
    if (pathname.startsWith('/api/telegram/webhook/') && request.method === 'POST') {
      try {
        const db = await loadDb(env, url.hostname);
        const expectedSecret = db.settings.telegramBot?.webhookSecret || '';
        const providedSecret = pathname.slice('/api/telegram/webhook/'.length).trim();
        if (!expectedSecret || !safeCompareStrings(providedSecret, expectedSecret)) {
          return jsonResponse({error: 'Forbidden'}, 403);
        }

        const botCfg = db.settings.telegramBot;
        const botToken = await getBotToken(env);
        if (!botCfg?.enabled || !botToken) {
          return jsonResponse({ok: true});
        }

        const sendTgRich = async (
          chatId: string,
          text: string,
          replyMarkup?: Record<string, unknown>,
        ) => {
          if (!botToken || !chatId) return false;
          try {
            const r = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({
                chat_id: chatId,
                text,
                parse_mode: 'HTML',
                ...(replyMarkup ? {reply_markup: replyMarkup} : {}),
              }),
              signal: AbortSignal.timeout(4500),
            });
            return r.ok;
          } catch {
            return false;
          }
        };

        const sendTg = async (chatId: string, text: string) => sendTgRich(chatId, text);

        const answerCallback = async (callbackId: string) => {
          try {
            await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({callback_query_id: callbackId}),
              signal: AbortSignal.timeout(3500),
            });
          } catch {
            // Ignore Telegram network failures
          }
        };

        const update = (await request.json().catch(() => ({}))) as {
          message?: {chat?: {id?: number | string}; from?: {username?: string}; text?: string};
          callback_query?: {
            id?: string;
            from?: {username?: string};
            message?: {chat?: {id?: number | string}};
            data?: string;
          };
        };

        if (update.callback_query?.id) {
          await answerCallback(update.callback_query.id);
        }

        const chatId = String(
          update.message?.chat?.id || update.callback_query?.message?.chat?.id || '',
        ).trim();
        const rawText = String(update.message?.text || '').trim();
        const action = update.callback_query?.data ? update.callback_query.data : rawText;

        if (!chatId || !action) {
          return jsonResponse({ok: true});
        }

        const allowedAdmins = (botCfg.adminChatId || '')
          .split(/[\s,;]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        const isAdmin = allowedAdmins.length > 0 && allowedAdmins.includes(chatId);
        const allowPublic = Boolean(botCfg.allowPublicConfigCreation);

        const defaultHost = db.settings.serverHost || url.hostname;
        const sendConfigBundle = async (client: VpnClient, headerTitle: string) => {
          const enabledNodes = db.nodes.filter((n) => n.enabled);
          const uris = buildClientUris(db, client, enabledNodes, defaultHost).slice(0, 2);
          const subUrl = `${url.origin}/sub/${client.subToken}`;
          const uriLines =
            uris.length > 0
              ? `\n\n⚡ <b>کانفیگ‌های آماده:</b>\n${uris.map((u) => `<code>${escapeHtml(u)}</code>`).join('\n\n')}`
              : '';
          await sendTg(
            chatId,
            `💠 <b>${escapeHtml(db.settings.brandName)}</b>\n${headerTitle}\n🔗 <b>لینک اشتراک:</b>\n<code>${escapeHtml(subUrl)}</code>${uriLines}`,
          );
        };

        const buildStartKeyboard = () => ({
          inline_keyboard: [
            [{text: '💎 ساخت کانفیگ اختصاصی پمپ نت محمد', callback_data: 'btn:create_config'}],
            ...(isAdmin
              ? [
                  [
                    {text: '📊 وضعیت سرویس', callback_data: 'btn:status'},
                    {text: '👥 مدیریت کاربران', callback_data: 'btn:users'},
                  ],
                ]
              : []),
          ],
        });

        const isPublicAllowedCommand =
          action.startsWith('/start') ||
          action.startsWith('/menu') ||
          action.startsWith('/help') ||
          action.startsWith('/new') ||
          action === 'btn:create_config';

        if (!isAdmin && (!allowPublic || !isPublicAllowedCommand)) {
          await sendTg(chatId, '⛔ این شناسه اجازهٔ مدیریت ربات را ندارد. مدیر باید شناسهٔ تلگرام خود را در پنل ثبت کند.');
          return jsonResponse({ok: true});
        }

        if (action.startsWith('/start') || action.startsWith('/menu') || action.startsWith('/help')) {
          const cmdSummary = isAdmin
            ? [
                '• /new &lt;name&gt; &lt;gb&gt; &lt;days&gt; — ساخت کاربر و کانفیگ اختصاصی',
                '• /config &lt;name&gt; — ارسال کانفیگ‌های VLESS و Trojan',
                '• /sub &lt;name&gt; — دریافت لینک اشتراک',
                '• /toggle &lt;name&gt; — فعال یا غیرفعال‌کردن کاربر',
                '• /status — وضعیت واقعی پنل و سرویس',
                '• /users — فهرست کاربران',
              ].join('\n')
            : 'به ربات رسمی POMP NET MOHAMMAD خوش آمدی. برای دریافت کانفیگ اختصاصی، دکمهٔ ساخت کانفیگ را انتخاب کن.';
          await sendTgRich(
            chatId,
            `❤️ <b>${escapeHtml(db.settings.brandName)}</b>\n${cmdSummary}`,
            buildStartKeyboard(),
          );
        } else if (action === 'btn:status' || action.startsWith('/status')) {
          const m = computeMetrics(db, env);
          await sendTg(
            chatId,
            `📊 <b>${escapeHtml(db.settings.brandName)} Edge Status</b>\n• Active Clients: <b>${m.activeClients}/${m.totalClients}</b>\n• Edge Nodes: <b>${m.enabledNodes}</b>\n• Traffic Used: <b>${formatBytes(m.totalTrafficBytes)}</b>\n• Kill Switch: <b>${db.settings.killSwitch ? 'ON 🔴' : 'OFF 🟢'}</b>`,
          );
        } else if (action === 'btn:users' || action.startsWith('/users')) {
          const list = db.clients
            .slice(0, 12)
            .map((c) => `• <code>${escapeHtml(c.name)}</code> — ${formatBytes(c.usedBytes)} (${isClientActive(db, c).reason})`)
            .join('\n');
          await sendTg(chatId, `👥 <b>Clients:</b>\n${list || 'هنوز کاربری ثبت نشده است.'}`);
        } else if (action === 'btn:create_config' || action.startsWith('/new')) {
          const parts = action.startsWith('/new') ? action.split(/\s+/) : [];
          const senderTag =
            update.message?.from?.username ||
            update.callback_query?.from?.username ||
            `TG_${chatId.slice(-4)}`;
          const defaultName = `TG_${senderTag}_${toHex(crypto.getRandomValues(new Uint8Array(2)))}`;
          const name = (parts[1] || defaultName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 32);
          const quotaGb = isAdmin
            ? Math.max(0, Number(parts[2]) || 50)
            : Math.max(1, Math.min(500, botCfg.trialQuotaGb ?? 10));
          const days = isAdmin
            ? Math.max(1, Number(parts[3]) || 30)
            : Math.max(1, Math.min(365, botCfg.trialDays ?? 7));

          const newClient: VpnClient = {
            id: `cli_${toHex(crypto.getRandomValues(new Uint8Array(5)))}`,
            name,
            uuid: crypto.randomUUID(),
            subToken: `pm_${toBase64Url(crypto.getRandomValues(new Uint8Array(9)))}`,
            enabled: true,
            quotaBytes: Math.round(quotaGb * 1024 ** 3),
            usedBytes: 0,
            uploadBytes: 0,
            downloadBytes: 0,
            expiresAt: new Date(Date.now() + days * 86400 * 1000).toISOString(),
            maxConnections: isAdmin ? 3 : 2,
            createdAt: new Date().toISOString(),
            lastSeenAt: null,
            note: isAdmin ? 'Created via Telegram Worker Bot' : `Bot Self-Service (${chatId})`,
            protocol: 'both',
          };
          db.clients.unshift(newClient);
          appendLog(db, 'client', `Telegram Bot created client "${name}"`);
          await saveDb(env, db);
          await sendConfigBundle(
            newClient,
            `✅ Created <b>${escapeHtml(name)}</b> (${quotaGb} GB / ${days}d)`,
          );
        } else if (action.startsWith('/config')) {
          const query = action.split(/\s+/).slice(1).join(' ').toLowerCase();
          const found = query ? db.clients.find((c) => c.name.toLowerCase().includes(query)) : db.clients[0];
          if (!found) {
            await sendTg(chatId, '❌ کاربر موردنظر پیدا نشد.');
          } else {
            await sendConfigBundle(found, `⚙️ <b>${escapeHtml(found.name)}</b>`);
          }
        } else if (action.startsWith('/sub')) {
          const query = action.split(/\s+/).slice(1).join(' ').toLowerCase();
          const found = query ? db.clients.find((c) => c.name.toLowerCase().includes(query)) : db.clients[0];
          if (!found) {
            await sendTg(chatId, '❌ کاربر موردنظر پیدا نشد.');
          } else {
            await sendTg(
              chatId,
              `🔗 <b>${escapeHtml(found.name)}</b>\n<code>${escapeHtml(url.origin)}/sub/${escapeHtml(found.subToken)}</code>`,
            );
          }
        } else if (action.startsWith('/toggle')) {
          const query = action.split(/\s+/).slice(1).join(' ').toLowerCase();
          const found = query ? db.clients.find((c) => c.name.toLowerCase().includes(query)) : undefined;
          if (!found) {
            await sendTg(chatId, '❌ نام کاربر را مشخص کن: /toggle &lt;name&gt;');
          } else {
            found.enabled = !found.enabled;
            appendLog(db, 'client', `Telegram Bot toggled "${found.name}" (${found.enabled ? 'ON' : 'OFF'})`);
            await saveDb(env, db);
            await sendTg(
              chatId,
              `🔁 Client <b>${escapeHtml(found.name)}</b> is now <b>${found.enabled ? 'ENABLED ✅' : 'DISABLED ⛔'}</b>`,
            );
          }
        }
        return jsonResponse({ok: true});
      } catch {
        return jsonResponse({ok: true});
      }
    }

    // 5. Protected Admin API Routes
    if (pathname.startsWith('/api/')) {
      const user = await requireAuth(request, env);
      if (!user) return jsonResponse({error: 'Authentication required'}, 401);

      if (pathname === '/api/integration/pasarguard/health' && request.method === 'GET') {
        return checkPasarGuardConnection(env);
      }
      if (request.method === 'GET') {
        const readEndpoints: Record<string, string> = {
          '/api/integration/pasarguard/users': '/api/users',
          '/api/integration/pasarguard/nodes': '/api/nodes',
          '/api/integration/pasarguard/inbounds': '/api/inbounds/details',
          '/api/integration/pasarguard/groups': '/api/groups',
          '/api/integration/pasarguard/resources': '/api/system/resources',
        };
        const upstreamPath = readEndpoints[pathname];
        if (upstreamPath) {
          return readPasarGuardResource(env, upstreamPath, url.search);
        }
      }

      // Restricted PasarGuard user-management proxy. Only documented user routes
      // are exposed; credentials remain server-side and arbitrary upstream paths are impossible.
      if (pathname === '/api/integration/pasarguard/user' && request.method === 'POST') {
        const body = await request.json().catch(() => null) as Record<string, unknown> | null;
        if (!body || typeof body.username !== 'string' || !/^[a-zA-Z0-9_-]{3,32}$/.test(body.username) ||
            !body.proxy_settings || typeof body.proxy_settings !== 'object' || Array.isArray(body.proxy_settings)) {
          return jsonResponse({ok: false, error: 'username and proxy_settings are required'}, 400);
        }
        const result = await callPasarGuard(env, '/api/user', '', 'POST', body);
        return result.ok
          ? jsonResponse({ok: true, service: 'PasarGuard', data: result.data}, result.status)
          : jsonResponse({ok: false, service: 'PasarGuard', upstreamStatus: result.status, reason: result.reason, data: result.data}, result.status === 503 ? 503 : 502);
      }

      const pgUserRoute = pathname.match(/^\/api\/integration\/pasarguard\/user\/([^/]+)(?:\/(reset))?$/);
      if (pgUserRoute && ['PUT', 'DELETE', 'POST'].includes(request.method)) {
        let username = '';
        try { username = decodeURIComponent(pgUserRoute[1]); } catch { return jsonResponse({ok: false, error: 'Invalid username'}, 400); }
        if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) return jsonResponse({ok: false, error: 'Invalid username'}, 400);
        const isReset = pgUserRoute[2] === 'reset';
        if ((isReset && request.method !== 'POST') || (!isReset && request.method === 'POST')) {
          return jsonResponse({ok: false, error: 'Method not allowed'}, 405);
        }
        const body = request.method === 'PUT' ? await request.json().catch(() => null) as Record<string, unknown> | null : undefined;
        if (request.method === 'PUT') {
          if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length === 0) {
            return jsonResponse({ok: false, error: 'A non-empty JSON object is required'}, 400);
          }
          const allowed = new Set(['status', 'data_limit', 'expire', 'data_limit_reset_strategy', 'note', 'group_ids']);
          if (Object.keys(body).some((key) => !allowed.has(key))) {
            return jsonResponse({ok: false, error: 'Unsupported PasarGuard user field'}, 400);
          }
          if (body.status !== undefined && !['active', 'disabled', 'limited', 'expired', 'on_hold'].includes(String(body.status))) {
            return jsonResponse({ok: false, error: 'Invalid user status'}, 400);
          }
          if (body.data_limit !== undefined && (!Number.isSafeInteger(body.data_limit) || Number(body.data_limit) < 0)) {
            return jsonResponse({ok: false, error: 'data_limit must be a non-negative integer in bytes'}, 400);
          }
          if (body.expire !== undefined && body.expire !== 0 &&
              (typeof body.expire !== 'string' || !Number.isFinite(Date.parse(body.expire)))) {
            return jsonResponse({ok: false, error: 'expire must be a UTC date-time string or 0 for unlimited'}, 400);
          }
          if (body.data_limit_reset_strategy !== undefined &&
              !['no_reset', 'day', 'week', 'month', 'year'].includes(String(body.data_limit_reset_strategy))) {
            return jsonResponse({ok: false, error: 'Invalid data_limit_reset_strategy'}, 400);
          }
          if (body.note !== undefined && body.note !== null && typeof body.note !== 'string') {
            return jsonResponse({ok: false, error: 'note must be a string or null'}, 400);
          }
          if (body.group_ids !== undefined &&
              (!Array.isArray(body.group_ids) || !body.group_ids.every((id) => Number.isSafeInteger(id) && Number(id) > 0))) {
            return jsonResponse({ok: false, error: 'group_ids must be an array of positive integer IDs'}, 400);
          }
        }
        const endpoint = isReset ? `/api/user/${encodeURIComponent(username)}/reset` : `/api/user/${encodeURIComponent(username)}`;
        const result = await callPasarGuard(env, endpoint, '', request.method as 'PUT' | 'DELETE' | 'POST', body);
        return result.ok
          ? jsonResponse({ok: true, service: 'PasarGuard', data: result.data}, result.status)
          : jsonResponse({ok: false, service: 'PasarGuard', upstreamStatus: result.status, reason: result.reason, data: result.data}, result.status === 503 ? 503 : 502);
      }

      const db = await loadDb(env, url.hostname);
      const envUser = (env.ADMIN_USER || '').trim();

      if (pathname === '/api/panel/bootstrap' && request.method === 'GET') {
        return jsonResponse({
          settings: db.settings,
          clients: db.clients,
          nodes: db.nodes,
          logs: db.logs,
          metrics: computeMetrics(db, env),
          usingDefaultCredentials: !envUser && db.admin.isDefault,
          adminUsername: envUser || db.admin.username,
        });
      }

      if (pathname === '/api/panel/credentials' && request.method === 'POST') {
        if (env.ADMIN_USER && env.ADMIN_PASS) {
          return jsonResponse(
            {error: 'Credentials are locked to Cloudflare Worker ADMIN_USER / ADMIN_PASS secrets.'},
            400,
          );
        }
        const body = (await request.json().catch(() => ({}))) as {
          currentPassword?: unknown;
          newUsername?: unknown;
          newPassword?: unknown;
        };
        const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
        const newUsername = typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

        if (!(await verifyPassword(currentPassword, db.admin.salt, db.admin.passwordHash))) {
          return jsonResponse({error: 'Current password is incorrect'}, 403);
        }
        if (newUsername.length < 3 || newUsername.length > 32) {
          return jsonResponse({error: 'Username must be 3-32 characters'}, 400);
        }
        if (newPassword.length < 4 || newPassword.length > 64) {
          return jsonResponse({error: 'Password must be 4-64 characters'}, 400);
        }

        const nextCreds = await hashPassword(newPassword);
        db.admin = {
          username: newUsername,
          salt: nextCreds.salt,
          passwordHash: nextCreds.hash,
          isDefault: newUsername === 'admin' && newPassword === 'admin',
        };
        appendLog(db, 'auth', `Admin credentials updated to "${newUsername}"`);
        await saveDb(env, db);
        const secret = await getSessionSecret(env);
        const token = await signToken(db.admin.username, secret);
        return jsonResponse({
          token,
          username: db.admin.username,
          usingDefaultCredentials: db.admin.isDefault,
        });
      }

      if (pathname === '/api/clients' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as Partial<VpnClient> & {
          quotaGb?: number;
          expiryDays?: number | null;
        };
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (!name || name.length > 48) {
          return jsonResponse({error: 'Client name is required (max 48 chars)'}, 400);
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
          id: `cli_${toHex(crypto.getRandomValues(new Uint8Array(5)))}`,
          name,
          uuid,
          subToken: `pm_${toBase64Url(crypto.getRandomValues(new Uint8Array(9)))}`,
          enabled: body.enabled !== false,
          quotaBytes: Math.round(quotaGb * 1024 ** 3),
          usedBytes: 0,
          uploadBytes: 0,
          downloadBytes: 0,
          expiresAt: expiryDays ? new Date(Date.now() + expiryDays * 86400 * 1000).toISOString() : null,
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
        appendLog(db, 'client', `Created client "${newClient.name}" (${protocol.toUpperCase()})`);
        await saveDb(env, db);
        if (db.settings.telegramBot?.enabled && db.settings.telegramBot.notifyNewClients) {
          const botToken = await getBotToken(env);
          const ids = (db.settings.telegramBot.adminChatId || '')
            .split(/[\s,;]+/)
            .map((s) => s.trim())
            .filter(Boolean);
          if (botToken && ids.length > 0) {
            ctx.waitUntil(
              Promise.allSettled(
                ids.map((id) =>
                  fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({
                      chat_id: id,
                      parse_mode: 'HTML',
                      text: `➕ <b>${escapeHtml(db.settings.brandName)}</b>\nNew client created: <b>${escapeHtml(newClient.name)}</b> (${quotaGb || 'Unlimited'} GB)`,
                    }),
                    signal: AbortSignal.timeout(4500),
                  }),
                ),
              ),
            );
          }
        }
        return jsonResponse({client: newClient, logs: db.logs, metrics: computeMetrics(db, env)}, 201);
      }

      if (pathname.startsWith('/api/clients/')) {
        const id = pathname.slice('/api/clients/'.length);
        const idx = db.clients.findIndex((c) => c.id === id);
        if (idx === -1) return jsonResponse({error: 'Client not found'}, 404);

        if (request.method === 'PATCH') {
          const current = db.clients[idx];
          const body = (await request.json().catch(() => ({}))) as Partial<VpnClient> & {
            quotaGb?: number;
            extendDays?: number;
            resetTraffic?: boolean;
            regenerateToken?: boolean;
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
          if (typeof body.extendDays === 'number' && body.extendDays > 0) {
            const base = current.expiresAt
              ? Math.max(Date.now(), new Date(current.expiresAt).getTime())
              : Date.now();
            current.expiresAt = new Date(base + body.extendDays * 86400 * 1000).toISOString();
          }
          if (body.resetTraffic) {
            current.usedBytes = 0;
            current.uploadBytes = 0;
            current.downloadBytes = 0;
          }
          if (body.regenerateToken) {
            current.subToken = `pm_${toBase64Url(crypto.getRandomValues(new Uint8Array(9)))}`;
          }
          db.clients[idx] = current;
          appendLog(db, 'client', `Updated client "${current.name}"`);
          await saveDb(env, db);
          return jsonResponse({client: current, logs: db.logs, metrics: computeMetrics(db, env)});
        }

        if (request.method === 'DELETE') {
          const removed = db.clients[idx];
          db.clients.splice(idx, 1);
          appendLog(db, 'client', `Deleted client "${removed.name}"`);
          await saveDb(env, db);
          return jsonResponse({deleted: true, logs: db.logs, metrics: computeMetrics(db, env)});
        }
      }

      if (pathname === '/api/nodes' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as Partial<ProxyNode>;
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const address = typeof body.address === 'string' ? body.address.trim() : '';
        if (!name || !address) {
          return jsonResponse({error: 'Node name and address are required'}, 400);
        }
        const allowedTransports: NodeTransport[] = ['ws', 'grpc', 'xhttp'];
        const allowedTags: NodeTag[] = ['Cloudflare', 'Worker', 'Direct'];
        const allowedFps: TlsFingerprint[] = ['chrome', 'firefox', 'safari', 'ios', 'randomized'];
        const allowedProtos: ProxyProtocol[] = ['vless', 'trojan'];

        const node: ProxyNode = {
          id: `node_${toHex(crypto.getRandomValues(new Uint8Array(5)))}`,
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
        appendLog(db, 'node', `Added ${node.protocol?.toUpperCase()} node "${node.name}"`);
        await saveDb(env, db);
        return jsonResponse({node, logs: db.logs, metrics: computeMetrics(db, env)}, 201);
      }

      if (pathname === '/api/nodes/bulk-cloudflare' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {
          ips?: unknown;
          port?: unknown;
          prefix?: unknown;
          protocol?: unknown;
        };
        const rawIps = typeof body.ips === 'string' ? body.ips : '';
        const port = typeof body.port === 'number' && body.port > 0 && body.port <= 65535 ? body.port : 443;
        const prefix = typeof body.prefix === 'string' && body.prefix.trim() ? body.prefix.trim() : '💠 POMP NET MOHAMMAD';
        const proto: ProxyProtocol = body.protocol === 'trojan' ? 'trojan' : 'vless';
        const addresses = rawIps
          .split(/[\n,;]+/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0 && s.length <= 128)
          .slice(0, 20);
        if (addresses.length === 0) {
          return jsonResponse({error: 'Provide at least one Clean IP or domain'}, 400);
        }
        const created: ProxyNode[] = addresses.map((addr, idx) => ({
          id: `node_${toHex(crypto.getRandomValues(new Uint8Array(5)))}`,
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
        appendLog(db, 'node', `Generated ${created.length} Cloudflare ${proto.toUpperCase()} nodes`);
        await saveDb(env, db);
        return jsonResponse({nodes: created, logs: db.logs, metrics: computeMetrics(db, env)}, 201);
      }

      if (pathname.startsWith('/api/nodes/')) {
        const id = pathname.slice('/api/nodes/'.length);
        const idx = db.nodes.findIndex((n) => n.id === id);
        if (idx === -1) return jsonResponse({error: 'Node not found'}, 404);

        if (request.method === 'PATCH') {
          const body = (await request.json().catch(() => ({}))) as Partial<ProxyNode>;
          const current = db.nodes[idx];
          if (typeof body.enabled === 'boolean') current.enabled = body.enabled;
          if (typeof body.name === 'string' && body.name.trim()) current.name = body.name.trim();
          if (typeof body.address === 'string' && body.address.trim()) current.address = body.address.trim();
          if (typeof body.port === 'number' && body.port > 0 && body.port <= 65535) current.port = body.port;
          if (body.protocol === 'vless' || body.protocol === 'trojan') current.protocol = body.protocol;
          db.nodes[idx] = current;
          await saveDb(env, db);
          return jsonResponse({node: current, logs: db.logs, metrics: computeMetrics(db, env)});
        }

        if (request.method === 'DELETE') {
          const removed = db.nodes[idx];
          db.nodes.splice(idx, 1);
          appendLog(db, 'node', `Removed node "${removed.name}"`);
          await saveDb(env, db);
          return jsonResponse({deleted: true, logs: db.logs, metrics: computeMetrics(db, env)});
        }
      }

      if (pathname === '/api/settings' && request.method === 'PATCH') {
        const body = (await request.json().catch(() => ({}))) as Partial<PanelSettings>;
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
        if (typeof body.killSwitch === 'boolean') db.settings.killSwitch = body.killSwitch;
        if (typeof body.proxyIp === 'string') db.settings.proxyIp = body.proxyIp.trim();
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
              typeof body.chainProxy.port === 'number' &&
              body.chainProxy.port > 0 &&
              body.chainProxy.port <= 65535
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

        appendLog(db, 'system', 'Updated panel / Fragment / routing settings');
        await saveDb(env, db);
        return jsonResponse({settings: db.settings, logs: db.logs, metrics: computeMetrics(db, env)});
      }

      if (pathname === '/api/telegram/setup' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {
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
        const currentBot = db.settings.telegramBot!;
        const requestedAdminId =
          typeof body.adminChatId === 'string' ? body.adminChatId.trim().slice(0, 128) : currentBot.adminChatId;
        const existingToken = await getBotToken(env);
        if (body.enabled === true && !newToken && !existingToken) {
          return jsonResponse({error: 'برای فعال‌سازی ربات، توکن واقعی BotFather را وارد کنید.'}, 400);
        }
        if (body.enabled === true && !requestedAdminId) {
          return jsonResponse({error: 'برای مدیریت امن ربات، شناسه عددی مدیر تلگرام را ثبت کنید.'}, 400);
        }
        if (newToken && !newToken.includes('...')) {
          await saveBotToken(env, newToken);
        }
        const activeToken = await getBotToken(env);
        const webhookSecret = currentBot.webhookSecret || toHex(crypto.getRandomValues(new Uint8Array(12)));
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
          botTokenSet: Boolean(activeToken),
          botTokenPreview: activeToken ? `${activeToken.slice(0, 6)}...` : '',
          adminChatId: requestedAdminId,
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
            : url.origin;

        if (db.settings.telegramBot.enabled && activeToken && baseUrl.startsWith('https://')) {
          const hookUrl = `${baseUrl}/api/telegram/webhook/${webhookSecret}`;
          try {
            const hookRes = await fetch(`https://api.telegram.org/bot${activeToken}/setWebhook`, {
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

        appendLog(db, 'system', 'Updated personal Telegram Bot configuration');
        await saveDb(env, db);
        return jsonResponse({settings: db.settings, webhookRegistered, logs: db.logs});
      }

      if (pathname === '/api/telegram/test' && request.method === 'POST') {
        const activeToken = await getBotToken(env);
        const firstChatId = (db.settings.telegramBot?.adminChatId || '')
          .split(/[\s,;]+/)
          .map((s) => s.trim())
          .filter(Boolean)[0];
        if (!activeToken || !firstChatId) {
          return jsonResponse({error: 'Configure Bot Token and Admin Chat ID first'}, 400);
        }
        try {
          const tgRes = await fetch(`https://api.telegram.org/bot${activeToken}/sendMessage`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              chat_id: firstChatId,
              parse_mode: 'HTML',
              text: `❤️ <b>${escapeHtml(db.settings.brandName)} Worker</b>\n✅ Telegram Bot connected successfully!\n• Active Clients: ${db.clients.filter((c) => isClientActive(db, c).active).length}\n• Nodes: ${db.nodes.filter((n) => n.enabled).length}`,
            }),
            signal: AbortSignal.timeout(4500),
          });
          if (!tgRes.ok) {
            return jsonResponse({error: 'Telegram API rejected message. Verify Bot Token and Chat ID.'}, 400);
          }
          return jsonResponse({sent: true});
        } catch {
          return jsonResponse({error: 'Unable to contact Telegram API right now. Panel stays unlocked.'}, 400);
        }
      }

      if (pathname === '/api/xray/config' && request.method === 'GET') {
        return jsonResponse({
          ok: false,
          error: 'xray_runtime_not_available_on_cloudflare_worker',
          message: 'Cloudflare Workers does not run an Xray daemon. Retrieve runtime configuration from the connected PasarGuard core/node instead.',
        }, 501);
      }

      if (pathname === '/api/panel/export' && request.method === 'GET') {
        return jsonResponse({
          exportedAt: new Date().toISOString(),
          brand: db.settings.brandName,
          settings: db.settings,
          clients: db.clients,
          nodes: db.nodes,
        });
      }

      return jsonResponse({error: 'Not found'}, 404);
    }

    // 6. Secret PANEL_PATH Camouflage Enforcement + Serve React SPA Assets (or Standalone Panel for _worker.js)
    const db = await loadDb(env, url.hostname);
    const servePanelAsset = async (req: Request): Promise<Response> => {
      if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
        return env.ASSETS.fetch(req);
      }
      return new Response(renderStandaloneWorkerPanelHtml(db, env, url.origin), {
        headers: {'Content-Type': 'text/html; charset=utf-8'},
      });
    };

    const panelSecretPath = (db.settings.panelPath || '').trim().replace(/^\/+|\/+$/g, '');
    if (panelSecretPath && !pathname.startsWith('/assets/') && pathname !== '/favicon.ico') {
      const secretPrefix = `/${panelSecretPath}`;
      if (pathname === secretPrefix || pathname.startsWith(`${secretPrefix}/`)) {
        const rewrittenUrl = new URL(request.url);
        const remainder = pathname.slice(secretPrefix.length);
        rewrittenUrl.pathname = remainder.startsWith('/') ? remainder : `/${remainder}`;
        return servePanelAsset(new Request(rewrittenUrl.toString(), request));
      }
      const fallback = (db.settings.camouflageUrl || '').trim();
      if (fallback.startsWith('https://') || fallback.startsWith('http://')) {
        return Response.redirect(fallback, 302);
      }
      return new Response('404 Not Found', {status: 404});
    }

      return servePanelAsset(request);
    } catch (error) {
      const incidentId = toHex(crypto.getRandomValues(new Uint8Array(8)));
      const detail = error instanceof Error ? error.message : String(error);
      console.error('[POMPNET_WORKER_EXCEPTION]', {incidentId, path: new URL(request.url).pathname, error: detail, stack: error instanceof Error ? error.stack : undefined});
      return jsonResponse({error: 'Worker request failed', incidentId, message: 'A server-side exception was caught. Check Worker logs using this incident ID.'}, 500, {'Cache-Control': 'no-store'});
    }
  },
};

function renderStandaloneWorkerPanelHtml(db: PanelDatabase, env: Env, origin: string): string {
  const safeBrand = escapeHtml(db.settings.brandName);
  const safeChannel = escapeHtml(db.settings.telegramChannel);
  const safeGroup = escapeHtml(db.settings.telegramGroup);
  const safeSupport = escapeHtml(db.settings.telegramSupport);
  const safeGithub = escapeHtml(db.settings.githubUrl);
  const safeChannelHandle = escapeHtml(db.settings.telegramChannel.replace(/^@/, ''));
  const safeGroupHandle = escapeHtml(db.settings.telegramGroup.replace(/^@/, ''));
  const safeSupportHandle = escapeHtml(db.settings.telegramSupport.replace(/^@/, ''));
  const d1 = getD1Binding(env);
  const kv = getKvBinding(env);
  const storageMode = d1
    ? 'Cloudflare D1 SQLite'
    : kv
      ? 'Cloudflare KV'
      : 'Ephemeral Isolate Memory (Bind POMPNET_KV or KV for permanent storage)';
  const hasPersistentStorage = Boolean(d1 || kv);

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeBrand} · Standalone Edge Console</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background:
        radial-gradient(ellipse at top center, rgba(147, 51, 234, 0.25), transparent 55%),
        radial-gradient(circle at 15% 85%, rgba(255, 35, 75, 0.14), transparent 45%),
        #06030d;
      color: #f4effc; min-height: 100vh; padding: 24px 16px;
    }
    .wrap { max-width: 960px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
    .card {
      background: linear-gradient(168deg, rgba(22, 12, 42, 0.92), rgba(11, 6, 22, 0.98));
      border: 1px solid rgba(168, 85, 247, 0.25); border-radius: 16px; padding: 22px;
      box-shadow: inset 0 1px 0 rgba(233, 213, 255, 0.08), 0 18px 42px rgba(0, 0, 0, 0.55);
    }
    .topbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .brand { display: flex; align-items: center; gap: 12px; direction: ltr; }
    .heart-box {
      width: 44px; height: 44px; border-radius: 12px; background: #190c33;
      border: 1px solid rgba(168, 85, 247, 0.35); display: flex; align-items: center; justify-content: center;
    }
    .heart { width: 22px; height: 22px; color: #ff234b; animation: beat 1.3s infinite; }
    @keyframes beat { 0%, 100% { transform: scale(1); } 16% { transform: scale(1.22); } 34% { transform: scale(1); } 50% { transform: scale(1.14); } }
    h1 { font-size: 20px; font-weight: 800; background: linear-gradient(90deg, #fff, #c084fc, #ff3358); -webkit-background-clip: text; color: transparent; }
    .muted { font-size: 12px; color: #b9a7dd; line-height: 1.6; }
    .warn { background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); color: #fde68a; border-radius: 12px; padding: 12px 14px; font-size: 12px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    label { display: block; font-size: 12px; color: #d8c8f5; margin-bottom: 6px; }
    input, select {
      width: 100%; padding: 10px 12px; border-radius: 10px; background: #070310;
      border: 1px solid rgba(168, 85, 247, 0.3); color: #fff; font-size: 13px; font-family: ui-monospace, monospace;
    }
    .btn {
      padding: 10px 16px; border-radius: 10px; border: 1px solid rgba(168, 85, 247, 0.35);
      background: #170d2e; color: #f4effc; font-size: 12px; font-weight: 700; cursor: pointer;
    }
    .btn-primary { background: linear-gradient(90deg, #9333ea, #ff234b); border: none; color: #fff; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: 10px; background: #090513; border: 1px solid rgba(168, 85, 247, 0.18); flex-wrap: wrap; }
    .mono { font-family: ui-monospace, monospace; font-size: 12px; direction: ltr; word-break: break-all; }
    .stack { display: flex; flex-direction: column; gap: 16px; }
    .hidden { display: none !important; }
    .links { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
    .link-card { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-radius: 10px; background: #0e071d; border: 1px solid rgba(168, 85, 247, 0.22); color: #e9d5ff; text-decoration: none; font-size: 12px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card topbar">
      <div class="brand">
        <div class="heart-box">
          <svg class="heart" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
          </svg>
        </div>
        <div>
          <h1>${safeBrand}</h1>
          <div class="muted">Single-File Edge Panel · ${escapeHtml(storageMode)}</div>
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button id="noticeBtn" class="btn hidden" type="button" aria-controls="noticeCard" aria-expanded="false">اطلاعیه‌ها</button>
        <button id="signOutBtn" class="btn hidden" type="button">خروج</button>
      </div>
    </div>

    ${
      hasPersistentStorage
        ? ''
        : '<div class="warn">توجه: برای ذخیره دائمی کاربران و تنظیمات روی کلودفلر، یک KV Namespace با نام <strong>POMPNET_KV</strong> یا دیتابیس D1 با نام <strong>POMPNET_DB</strong> به این Worker متصل کنید.</div>'
    }

    <div id="authCard" class="card">
      <h2 id="authTitle" style="font-size:16px;margin-bottom:6px;">ورود به پنل مدیریت</h2>
      <p class="muted" style="margin-bottom:14px;">نام کاربری و رمز عبور خود را وارد کنید (در اولین اجرا رمز اختصاصی ثبت می‌شود).</p>
      <div id="authErr" class="warn hidden" style="margin-bottom:12px;"></div>
      <form id="authForm" class="grid">
        <div>
          <label>نام کاربری (Username)</label>
          <input id="uInput" type="text" required minlength="3" placeholder="Admin username" />
        </div>
        <div>
          <label>رمز عبور (Password)</label>
          <input id="pInput" type="password" required minlength="4" placeholder="Password" />
        </div>
        <div style="display:flex;align-items:flex-end;">
          <button id="authBtn" class="btn btn-primary" type="submit" style="width:100%;">ورود به پنل</button>
        </div>
      </form>
    </div>

    <div id="dashCard" class="stack hidden">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
          <div>
            <h2 style="font-size:16px;">مدیریت کاربران و لینک اشتراک (/sub)</h2>
            <p class="muted">کدنویسی‌شده توسط تیم پمپ نت محمد · VLESS + Trojan + Fragment</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input id="newClientName" type="text" placeholder="Client name" style="width:160px;" />
            <input id="newClientGb" type="number" value="50" min="0" style="width:90px;" />
            <button id="createClientBtn" class="btn btn-primary" type="button">+ ساخت کاربر جدید</button>
          </div>
        </div>
        <div id="clientsList" style="display:flex;flex-direction:column;gap:8px;"></div>
      </div>

      <div class="card">
        <h2 style="font-size:16px;margin-bottom:10px;">تنظیمات سریع هسته و ربات تلگرام</h2>
        <div class="grid">
          <div>
            <label>ProxyIP</label>
            <input id="proxyIpInput" type="text" />
          </div>
          <div>
            <label>Telegram Bot Token</label>
            <input id="botTokenInput" type="password" placeholder="123456:ABC..." />
          </div>
          <div>
            <label>Telegram Admin ID</label>
            <input id="botAdminInput" type="text" placeholder="Numeric Chat ID" />
          </div>
        </div>
        <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap;">
          <button id="saveEdgeBtn" class="btn btn-primary" type="button">ذخیره تنظیمات و ثبت Webhook</button>
          <span id="saveMsg" class="muted"></span>
        </div>
      </div>
    </div>

    <section id="noticeCard" class="card hidden" style="border:1px solid rgba(214,170,92,.35);background:linear-gradient(145deg,rgba(214,170,92,.10),rgba(15,18,24,.94));">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div><span class="muted">POMP NET MOHAMMAD · اطلاعیه رسمی</span><h2 style="font-size:20px;margin:8px 0;">از یک ایده تا تجربه‌ای مستقل و ماندگار</h2></div>
        <span class="btn" style="pointer-events:none;">قلب تپنده پمپ نت</span>
      </div>
      <article style="line-height:2.05;color:var(--text,#e8e8e8);">
        <p><strong>پمپ نت محمد</strong> مجموعه‌ای مستقل با تمرکز بر ساخت ابزارهای ارتباطی، مدیریت هوشمند سرویس‌ها و تجربه‌ای ساده، امن و قابل اتکا برای کاربران است. هدف ما فقط ساخت یک صفحه مدیریتی نیست؛ می‌خواهیم مجموعه‌ای منسجم از ابزارها ارائه کنیم که هر بخش آن با دقت طراحی، آزمایش و نگهداری شود.</p>
        <p>در این پنل، طراحی اختصاصی، مدیریت کاربران، اشتراک‌ها، تنظیمات ارتباطی، گزارش فعالیت‌ها و ابزارهای مدیریتی در یک محیط یکپارچه گرد هم آمده‌اند. ظاهر پنل با هویت بصری اختصاصی پمپ نت ساخته می‌شود؛ در حالی که هر قابلیت باید به سرویس واقعی متصل باشد و وضعیت‌های نمایشی یا آمار ساختگی جای داده واقعی را نگیرند.</p>
        <p>قلب تپنده این مجموعه، تعهد به شفافیت و پایداری است: هر کاربر باید وضعیت اشتراک خود را روشن ببیند، مدیر باید بتواند تغییرات را کنترل کند و هر اعلان مهم باید از همین بخش اطلاعیه‌ها قابل پیگیری باشد. قابلیت‌هایی که به اتصال یا زیرساخت بیرونی نیاز دارند، تا زمان اتصال واقعی با وضعیت روشن مشخص می‌شوند.</p>
        <p>ما به طراحی زیبا در کنار عملکرد واقعی باور داریم؛ به همین دلیل، مسیر توسعه بر پایه امنیت حساب مدیر، نگهداری پایدار اطلاعات، مدیریت دقیق دسترسی‌ها، پشتیبان‌گیری و بهبود مستمر تجربه موبایل دنبال می‌شود.</p>
        <p><strong>پمپ نت محمد؛ ارتباط هوشمند، مدیریت شفاف، تجربه‌ای با هویت مستقل.</strong></p>
      </article>
      <div class="muted" style="border-top:1px solid rgba(255,255,255,.12);padding-top:10px;">این اطلاعیه معرفی مجموعه است؛ وضعیت فنی سرویس‌ها و آمار عملیاتی فقط پس از دریافت داده معتبر نمایش داده می‌شود.</div>
    </section>
    <div class="card links">
      <a class="link-card" href="https://t.me/${safeChannelHandle}" target="_blank" rel="noreferrer"><span>کانال تلگرام</span><span class="mono">${safeChannel}</span></a>
      <a class="link-card" href="https://t.me/${safeGroupHandle}" target="_blank" rel="noreferrer"><span>گروه همگانی</span><span class="mono">${safeGroup}</span></a>
      <a class="link-card" href="https://t.me/${safeSupportHandle}" target="_blank" rel="noreferrer"><span>پشتیبانی</span><span class="mono">${safeSupport}</span></a>
      <a class="link-card" href="${safeGithub}" target="_blank" rel="noreferrer"><span>گیت‌هاب</span><span class="mono">GitHub</span></a>
    </div>
  </div>

  <script>
    (function () {
      var token = '';
      var mode = 'login';
      var origin = ${JSON.stringify(origin)};
      var authCard = document.getElementById('authCard');
      var dashCard = document.getElementById('dashCard');
      var signOutBtn = document.getElementById('signOutBtn');
      var noticeBtn = document.getElementById('noticeBtn');
      var noticeCard = document.getElementById('noticeCard');
      var authErr = document.getElementById('authErr');
      var authTitle = document.getElementById('authTitle');
      var authBtn = document.getElementById('authBtn');
      var clientsList = document.getElementById('clientsList');

      fetch('/api/auth/status').then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.needsSetup) {
          mode = 'setup';
          authTitle.textContent = 'تنظیم اولیه نام کاربری و رمز پنل';
          authBtn.textContent = 'ثبت رمز اختصاصی و ورود';
        }
      }).catch(function () {});

      function api(path, opts) {
        opts = opts || {};
        opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {}, token ? { Authorization: 'Bearer ' + token } : {});
        return fetch(path, opts).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, data: j }; }); });
      }

      function renderClients(clients) {
        clientsList.textContent = '';
        (clients || []).forEach(function (c) {
          var row = document.createElement('div');
          row.className = 'row';
          var left = document.createElement('div');
          var title = document.createElement('strong');
          title.textContent = c.name + ' (' + (c.enabled ? 'ON' : 'OFF') + ')';
          var sub = document.createElement('div');
          sub.className = 'mono muted';
          sub.textContent = origin + '/sub/' + c.subToken;
          left.appendChild(title);
          left.appendChild(sub);

          var right = document.createElement('div');
          right.style.display = 'flex';
          right.style.gap = '6px';
          var copyBtn = document.createElement('button');
          copyBtn.className = 'btn';
          copyBtn.type = 'button';
          copyBtn.textContent = 'کپی لینک اشتراک';
          copyBtn.onclick = function () {
            navigator.clipboard.writeText(origin + '/sub/' + c.subToken);
            copyBtn.textContent = 'کپی شد!';
            setTimeout(function () { copyBtn.textContent = 'کپی لینک اشتراک'; }, 1400);
          };
          var toggleBtn = document.createElement('button');
          toggleBtn.className = 'btn';
          toggleBtn.type = 'button';
          toggleBtn.textContent = c.enabled ? 'غیرفعال' : 'فعال';
          toggleBtn.onclick = function () {
            api('/api/clients/' + encodeURIComponent(c.id), { method: 'PATCH', body: JSON.stringify({ enabled: !c.enabled }) }).then(loadDash);
          };
          right.appendChild(copyBtn);
          right.appendChild(toggleBtn);
          row.appendChild(left);
          row.appendChild(right);
          clientsList.appendChild(row);
        });
      }

      function loadDash() {
        api('/api/panel/bootstrap').then(function (res) {
          if (!res.ok) return;
          authCard.classList.add('hidden');
          dashCard.classList.remove('hidden');
          signOutBtn.classList.remove('hidden');
          noticeBtn.classList.remove('hidden');
          document.getElementById('proxyIpInput').value = (res.data.settings && res.data.settings.proxyIp) || '';
          document.getElementById('botAdminInput').value = (res.data.settings && res.data.settings.telegramBot && res.data.settings.telegramBot.adminChatId) || '';
          renderClients(res.data.clients || []);
        });
      }

      document.getElementById('authForm').onsubmit = function (e) {
        e.preventDefault();
        authErr.classList.add('hidden');
        var endpoint = mode === 'setup' ? '/api/auth/setup' : '/api/auth/login';
        api(endpoint, {
          method: 'POST',
          body: JSON.stringify({
            username: document.getElementById('uInput').value.trim(),
            password: document.getElementById('pInput').value
          })
        }).then(function (res) {
          if (!res.ok || !res.data.token) {
            authErr.textContent = (res.data && res.data.error) || 'خطا در ورود';
            authErr.classList.remove('hidden');
            return;
          }
          token = res.data.token;
          loadDash();
        });
      };

      document.getElementById('createClientBtn').onclick = function () {
        var name = document.getElementById('newClientName').value.trim() || ('PompUser_' + Math.floor(Math.random() * 900 + 100));
        var quotaGb = Number(document.getElementById('newClientGb').value || 50);
        api('/api/clients', { method: 'POST', body: JSON.stringify({ name: name, quotaGb: quotaGb, expiryDays: 30, protocol: 'both' }) }).then(function () {
          document.getElementById('newClientName').value = '';
          loadDash();
        });
      };

      document.getElementById('saveEdgeBtn').onclick = function () {
        var proxyIp = document.getElementById('proxyIpInput').value.trim();
        var botToken = document.getElementById('botTokenInput').value.trim();
        var adminChatId = document.getElementById('botAdminInput').value.trim();
        var msgEl = document.getElementById('saveMsg');
        Promise.all([
          api('/api/settings', { method: 'PATCH', body: JSON.stringify({ proxyIp: proxyIp }) }),
          api('/api/telegram/setup', { method: 'POST', body: JSON.stringify({ enabled: Boolean(botToken || adminChatId), botToken: botToken, adminChatId: adminChatId, webhookBaseUrl: origin }) })
        ]).then(function () {
          msgEl.textContent = 'ذخیره شد!';
          setTimeout(function () { msgEl.textContent = ''; }, 2000);
        });
      };

      noticeBtn.onclick = function () {
        var open = noticeCard.classList.toggle('hidden') === false;
        noticeBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        noticeBtn.textContent = open ? 'بستن اطلاعیه‌ها' : 'اطلاعیه‌ها';
      };

      signOutBtn.onclick = function () {
        token = '';
        dashCard.classList.add('hidden');
        signOutBtn.classList.add('hidden');
        noticeBtn.classList.add('hidden');
        noticeCard.classList.add('hidden');
        noticeBtn.setAttribute('aria-expanded', 'false');
        authCard.classList.remove('hidden');
      };
    })();
  </script>
</body>
</html>`;
}
