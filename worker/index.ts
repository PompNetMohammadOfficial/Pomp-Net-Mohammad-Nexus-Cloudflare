import {connect} from 'cloudflare:sockets';
import {CF_EDGE_LOCATIONS, findCloudflareLocation} from '../src/data/cloudflareLocations.ts';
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
import {deployCloudflareWorkerFromEdge} from '../src/utils/edgeCloudflareDeploy.ts';
import {buildCustomerPortalHtml} from '../src/utils/customerPortalHtml.ts';
import {buildStandaloneEdgeWorkerSource} from '../src/utils/standaloneEdgeWorkerSource.ts';

export interface Env {
  POMPNET_KV?: KVNamespace;
  KV?: KVNamespace;
  POMPNET_DB?: D1Database;
  IOT_DB?: D1Database;
  DB?: D1Database;
  ASSETS?: Fetcher;
  ADMIN_USER?: string;
  ADMIN_PASS?: string;
  POMP_ADMIN_KEY?: string;
  SESSION_SECRET?: string;
  WS_PATH?: string;
  SERVER_HOST?: string;
  PROXY_IP?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_ADMIN_ID?: string;
  PASARGUARD_BASE_URL?: string;
  PASARGUARD_API_KEY?: string;
}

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
}

const START_TIME = Date.now();
const DB_KV_KEY = 'pompnet:db:v1';
const SECRET_KV_KEY = 'pompnet:session_secret:v1';
const BOT_TOKEN_KV_KEY = 'pompnet:bot_token:v1';

interface TgDeploySession {
  step: 'await_cf_token';
  locationCode: string;
  expiresAt: number;
}

const tgDeployMemMap = new Map<string, TgDeploySession>();

async function getTgDeploySession(env: Env, chatId: string): Promise<TgDeploySession | null> {
  const key = `pompnet:tg_deploy:${chatId}`;
  const kv = getKvBinding(env);
  if (kv) {
    try {
      const raw = await kv.get(key);
      if (raw) {
        const parsed = JSON.parse(raw) as TgDeploySession;
        if (parsed.expiresAt > Date.now()) return parsed;
      }
    } catch {}
  }
  const mem = tgDeployMemMap.get(chatId);
  if (mem && mem.expiresAt > Date.now()) return mem;
  return null;
}

async function setTgDeploySession(env: Env, chatId: string, session: TgDeploySession | null): Promise<void> {
  const key = `pompnet:tg_deploy:${chatId}`;
  const kv = getKvBinding(env);
  if (!session) {
    tgDeployMemMap.delete(chatId);
    if (kv) {
      try { await kv.delete(key); } catch {}
    }
    return;
  }
  tgDeployMemMap.set(chatId, session);
  if (kv) {
    try { await kv.put(key, JSON.stringify(session)); } catch {}
  }
}

function buildColorfulTelegramMenu(isAdmin: boolean) {
  return {
    inline_keyboard: [
      [
        {text: '⚡ ساخت کانفیگ فوری | VLESS & Trojan', callback_data: 'btn:create_config', style: 'success'},
      ],
      [
        {text: '🚀 دیپلوی پنل کلودفلر با توکن', callback_data: 'btn:cf_deploy_start', style: 'primary'},
      ],
      [
        {text: '🌍 لوکیشن‌های کلودفلر (Clean IP)', callback_data: 'btn:locations', style: 'primary'},
      ],
      ...(isAdmin
        ? [
            [
              {text: '📊 وضعیت سرور | Status', callback_data: 'btn:status', style: 'primary'},
              {text: '👥 کاربران | Users', callback_data: 'btn:users', style: 'primary'},
            ],
            [
              {text: '🛡️ ضد بلاک: تغییر UUID و آی‌پی', callback_data: 'btn:antiblock', style: 'danger'},
            ],
            [
              {text: '🔗 دریافت همه کانفیگ‌ها', callback_data: 'btn:all_configs', style: 'success'},
            ],
          ]
        : []),
    ],
  };
}

function stripTelegramButtonStyles(markup?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!markup || !Array.isArray(markup.inline_keyboard)) return markup;
  return {
    ...markup,
    inline_keyboard: (markup.inline_keyboard as Array<Array<Record<string, unknown>>>).map((row) =>
      row.map(({style: _ignored, ...rest}) => rest),
    ),
  };
}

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

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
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
const MEMORY_CUSTOMERS = new Map<string, StoredCustomer>();
const MEMORY_SESSIONS = new Map<string, StoredSession>();
const INITIALIZED_D1 = new WeakSet<D1Database>();

function getKvBinding(env: Env): KVNamespace | undefined {
  return env.POMPNET_KV || env.KV;
}

function getD1BindingName(env: Env): 'POMPNET_DB' | 'IOT_DB' | 'DB' | null {
  if (env.POMPNET_DB) return 'POMPNET_DB';
  if (env.IOT_DB) return 'IOT_DB';
  if (env.DB) return 'DB';
  return null;
}

function getD1Binding(env: Env): D1Database | undefined {
  return env.POMPNET_DB || env.IOT_DB || env.DB;
}

function getEffectiveAdminEnv(env: Env): {envUser: string; envPass: string; envLocked: boolean} {
  const rawUser = (env.ADMIN_USER || '').trim();
  const rawPass = (env.ADMIN_PASS || env.POMP_ADMIN_KEY || '').trim();
  const envUser = rawUser || (rawPass ? 'ADMIN_tanel9990' : '');
  const envPass = rawPass;
  return {envUser, envPass, envLocked: Boolean(envUser && envPass)};
}

// Initialize non-destructive D1 schema once per isolate using prepared statements (avoids hot-path d1.exec() 1101 crashes)
async function ensureD1Schema(d1: D1Database): Promise<void> {
  if (INITIALIZED_D1.has(d1)) return;
  const statements = [
    'CREATE TABLE IF NOT EXISTS pompnet_state (id TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, password_salt TEXT NOT NULL, password_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT \'active\', note TEXT DEFAULT \'\', created_at TEXT NOT NULL, last_login_at TEXT)',
    'CREATE TABLE IF NOT EXISTS sessions (jti TEXT PRIMARY KEY, subject TEXT NOT NULL, role TEXT NOT NULL, customer_id TEXT, expires_at INTEGER NOT NULL, revoked_at INTEGER, created_at TEXT NOT NULL)',
    'CREATE INDEX IF NOT EXISTS idx_sessions_subject ON sessions(subject)',
    'CREATE INDEX IF NOT EXISTS idx_sessions_customer_id ON sessions(customer_id)',
  ];
  for (const sql of statements) {
    await d1.prepare(sql).run();
  }
  INITIALIZED_D1.add(d1);
}

async function checkD1Health(env: Env): Promise<{
  configured: boolean;
  bindingName: 'POMPNET_DB' | 'IOT_DB' | 'DB' | null;
  reachable: boolean;
  error?: string;
}> {
  const bindingName = getD1BindingName(env);
  const d1 = getD1Binding(env);
  if (!d1) return {configured: false, bindingName: null, reachable: false};
  try {
    await d1.prepare('SELECT 1 AS ok').first<{ok: number}>();
    return {configured: true, bindingName, reachable: true};
  } catch (err) {
    return {
      configured: true,
      bindingName,
      reachable: false,
      error: err instanceof Error ? err.message.slice(0, 140) : 'D1 query failed',
    };
  }
}

// D1 + KV Hybrid State Storage (supports POMPNET_KV/KV & POMPNET_DB/DB + isolate fallback)
async function readRawState(env: Env, key: string): Promise<string | null> {
  try {
    const d1 = getD1Binding(env);
    if (d1) {
      await ensureD1Schema(d1);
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
      await ensureD1Schema(d1);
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

// Customer persistence (authoritative D1 table with KV/memory fallback when D1 is unbound)
const CUSTOMER_KV_PREFIX = 'pompnet:cust:';
const SESSION_KV_PREFIX = 'pompnet:sess:';

function mapCustomerRow(row: {
  id: string;
  username: string;
  password_salt: string;
  password_hash: string;
  status: string;
  note?: string | null;
  created_at: string;
  last_login_at?: string | null;
}): StoredCustomer {
  return {
    id: row.id,
    username: row.username,
    passwordSalt: row.password_salt,
    passwordHash: row.password_hash,
    status: row.status === 'disabled' ? 'disabled' : 'active',
    note: row.note || '',
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at || null,
  };
}

function sanitizeCustomer(customer: StoredCustomer) {
  return {
    id: customer.id,
    username: customer.username,
    role: 'customer' as const,
    status: customer.status,
    note: customer.note,
    createdAt: customer.createdAt,
    lastLoginAt: customer.lastLoginAt,
  };
}

async function findCustomerByUsername(env: Env, username: string): Promise<StoredCustomer | null> {
  const lower = username.trim().toLowerCase();
  const d1 = getD1Binding(env);
  if (d1) {
    try {
      await ensureD1Schema(d1);
      const row = await d1
        .prepare(
          'SELECT id, username, password_salt, password_hash, status, note, created_at, last_login_at FROM customers WHERE lower(username) = ?1 LIMIT 1',
        )
        .bind(lower)
        .first<{
          id: string;
          username: string;
          password_salt: string;
          password_hash: string;
          status: string;
          note?: string | null;
          created_at: string;
          last_login_at?: string | null;
        }>();
      return row ? mapCustomerRow(row) : null;
    } catch {
      // fall through to KV/memory only if D1 fails unexpectedly
    }
  }
  const kv = getKvBinding(env);
  if (kv) {
    try {
      const raw = await kv.get(`${CUSTOMER_KV_PREFIX}u:${lower}`);
      if (raw) return JSON.parse(raw) as StoredCustomer;
    } catch {}
  }
  for (const c of MEMORY_CUSTOMERS.values()) {
    if (c.username.toLowerCase() === lower) return c;
  }
  return null;
}

async function findCustomerById(env: Env, id: string): Promise<StoredCustomer | null> {
  const d1 = getD1Binding(env);
  if (d1) {
    try {
      await ensureD1Schema(d1);
      const row = await d1
        .prepare(
          'SELECT id, username, password_salt, password_hash, status, note, created_at, last_login_at FROM customers WHERE id = ?1 LIMIT 1',
        )
        .bind(id)
        .first<{
          id: string;
          username: string;
          password_salt: string;
          password_hash: string;
          status: string;
          note?: string | null;
          created_at: string;
          last_login_at?: string | null;
        }>();
      return row ? mapCustomerRow(row) : null;
    } catch {
      // fall through
    }
  }
  const kv = getKvBinding(env);
  if (kv) {
    try {
      const raw = await kv.get(`${CUSTOMER_KV_PREFIX}id:${id}`);
      if (raw) return JSON.parse(raw) as StoredCustomer;
    } catch {}
  }
  return MEMORY_CUSTOMERS.get(id) ?? null;
}

async function listAllCustomers(env: Env): Promise<StoredCustomer[]> {
  const d1 = getD1Binding(env);
  if (d1) {
    try {
      await ensureD1Schema(d1);
      const res = await d1
        .prepare(
          'SELECT id, username, password_salt, password_hash, status, note, created_at, last_login_at FROM customers ORDER BY created_at DESC LIMIT 500',
        )
        .all<{
          id: string;
          username: string;
          password_salt: string;
          password_hash: string;
          status: string;
          note?: string | null;
          created_at: string;
          last_login_at?: string | null;
        }>();
      if (Array.isArray(res.results)) {
        return res.results.map(mapCustomerRow);
      }
    } catch {
      // fall through
    }
  }
  return Array.from(MEMORY_CUSTOMERS.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

async function persistCustomer(env: Env, customer: StoredCustomer, isInsert: boolean): Promise<{ok: boolean; conflict?: boolean}> {
  const d1 = getD1Binding(env);
  if (d1) {
    try {
      await ensureD1Schema(d1);
      if (isInsert) {
        await d1
          .prepare(
            'INSERT INTO customers (id, username, password_salt, password_hash, status, note, created_at, last_login_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)',
          )
          .bind(
            customer.id,
            customer.username,
            customer.passwordSalt,
            customer.passwordHash,
            customer.status,
            customer.note,
            customer.createdAt,
            customer.lastLoginAt,
          )
          .run();
      } else {
        await d1
          .prepare('UPDATE customers SET status = ?1, note = ?2, last_login_at = ?3 WHERE id = ?4')
          .bind(customer.status, customer.note, customer.lastLoginAt, customer.id)
          .run();
      }
      MEMORY_CUSTOMERS.set(customer.id, customer);
      return {ok: true};
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/unique|constraint/i.test(msg)) {
        return {ok: false, conflict: true};
      }
    }
  }
  MEMORY_CUSTOMERS.set(customer.id, customer);
  const kv = getKvBinding(env);
  if (kv) {
    try {
      const serialized = JSON.stringify(customer);
      await kv.put(`${CUSTOMER_KV_PREFIX}id:${customer.id}`, serialized);
      await kv.put(`${CUSTOMER_KV_PREFIX}u:${customer.username.toLowerCase()}`, serialized);
    } catch {}
  }
  return {ok: true};
}

// Persistent server-side session storage for real revocation
async function createSessionRecord(env: Env, session: StoredSession): Promise<void> {
  MEMORY_SESSIONS.set(session.jti, session);
  const d1 = getD1Binding(env);
  if (d1) {
    try {
      await ensureD1Schema(d1);
      await d1
        .prepare(
          'INSERT OR REPLACE INTO sessions (jti, subject, role, customer_id, expires_at, revoked_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)',
        )
        .bind(
          session.jti,
          session.subject,
          session.role,
          session.customerId,
          session.expiresAt,
          session.revokedAt,
          session.createdAt,
        )
        .run();
    } catch {}
  }
  const kv = getKvBinding(env);
  if (kv) {
    try {
      await kv.put(`${SESSION_KV_PREFIX}${session.jti}`, JSON.stringify(session));
    } catch {}
  }
}

async function getSessionRecord(env: Env, jti: string): Promise<StoredSession | null> {
  const d1 = getD1Binding(env);
  if (d1) {
    try {
      await ensureD1Schema(d1);
      const row = await d1
        .prepare(
          'SELECT jti, subject, role, customer_id, expires_at, revoked_at, created_at FROM sessions WHERE jti = ?1 LIMIT 1',
        )
        .bind(jti)
        .first<{
          jti: string;
          subject: string;
          role: string;
          customer_id?: string | null;
          expires_at: number;
          revoked_at?: number | null;
          created_at: string;
        }>();
      if (row) {
        return {
          jti: row.jti,
          subject: row.subject,
          role: row.role === 'admin' ? 'admin' : 'customer',
          customerId: row.customer_id || null,
          expiresAt: row.expires_at,
          revokedAt: row.revoked_at ?? null,
          createdAt: row.created_at,
        };
      }
      return null;
    } catch {}
  }
  const kv = getKvBinding(env);
  if (kv) {
    try {
      const raw = await kv.get(`${SESSION_KV_PREFIX}${jti}`);
      if (raw) return JSON.parse(raw) as StoredSession;
    } catch {}
  }
  return MEMORY_SESSIONS.get(jti) ?? null;
}

async function revokeSessionRecord(env: Env, jti: string): Promise<void> {
  const now = Date.now();
  const mem = MEMORY_SESSIONS.get(jti);
  if (mem) {
    mem.revokedAt = now;
    MEMORY_SESSIONS.set(jti, mem);
  }
  const d1 = getD1Binding(env);
  if (d1) {
    try {
      await ensureD1Schema(d1);
      await d1.prepare('UPDATE sessions SET revoked_at = ?1 WHERE jti = ?2').bind(now, jti).run();
    } catch {}
  }
  const kv = getKvBinding(env);
  if (kv) {
    try {
      const raw = await kv.get(`${SESSION_KV_PREFIX}${jti}`);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredSession;
        parsed.revokedAt = now;
        await kv.put(`${SESSION_KV_PREFIX}${jti}`, JSON.stringify(parsed));
      }
    } catch {}
  }
}

async function revokeCustomerSessions(env: Env, customerId: string): Promise<void> {
  const now = Date.now();
  for (const [jti, sess] of MEMORY_SESSIONS.entries()) {
    if (sess.customerId === customerId) {
      sess.revokedAt = now;
      MEMORY_SESSIONS.set(jti, sess);
    }
  }
  const d1 = getD1Binding(env);
  if (d1) {
    try {
      await ensureD1Schema(d1);
      await d1
        .prepare('UPDATE sessions SET revoked_at = ?1 WHERE customer_id = ?2 AND revoked_at IS NULL')
        .bind(now, customerId)
        .run();
    } catch {}
  }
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

async function issueSession(
  env: Env,
  username: string,
  secret: string,
  role: UserRole,
  customerId: string | null = null,
  ttlMs = 30 * 24 * 60 * 60 * 1000,
): Promise<string> {
  const jti = crypto.randomUUID();
  const iat = Date.now();
  const exp = iat + ttlMs;
  const payloadBytes = new TextEncoder().encode(
    JSON.stringify({sub: username, jti, role, cid: customerId, iat, exp}),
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
  await createSessionRecord(env, {
    jti,
    subject: username,
    role,
    customerId,
    expiresAt: exp,
    revokedAt: null,
    createdAt: new Date(iat).toISOString(),
  });
  return `${payloadB64}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifyToken(token: string, secret: string): Promise<SessionIdentity | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  let providedSig: Uint8Array;
  try {
    providedSig = fromBase64Url(sigB64);
  } catch {
    return null;
  }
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
  if (!constantTimeEqual(providedSig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64))) as {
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
  const defaultCreds = await hashPassword('ADMIN_tanel999000');
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const effectiveHost = sanitizeWorkerHost(env.SERVER_HOST, hostname);
  const wsPath = sanitizeWorkerWsPath(env.WS_PATH);
  const envBotToken = (env.TELEGRAM_BOT_TOKEN || '').trim();
  const envAdminId = (env.TELEGRAM_ADMIN_ID || '').trim();

  return {
    admin: {
      username: 'ADMIN_tanel9990',
      salt: defaultCreds.salt,
      passwordHash: defaultCreds.hash,
      isDefault: true,
    },
    settings: {
      brandName: 'Pomp Net Mohammad',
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
      railwayMonthlyCreditUsd: 5.0,
      railwayUsedCreditUsd: 0.0,
      telegramChannel: '@pompnet',
      telegramGroup: '@pompnett',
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
        usedBytes: 0,
        uploadBytes: 0,
        downloadBytes: 0,
        expiresAt: new Date(now + 30 * dayMs).toISOString(),
        maxConnections: 4,
        createdAt: new Date(now).toISOString(),
        lastSeenAt: null,
        note: 'Cloudflare Worker Edge VIP Line',
        protocol: 'both',
      },
      {
        id: 'cli_novatunnel_pro',
        name: 'NovaTunneli-Pro',
        uuid: 'c70e5411-9a22-4f88-81e3-55d20f9b6144',
        subToken: 'novatunneli_pro_9921',
        enabled: true,
        quotaBytes: 0,
        usedBytes: 0,
        uploadBytes: 0,
        downloadBytes: 0,
        expiresAt: null,
        maxConnections: 6,
        createdAt: new Date(now).toISOString(),
        lastSeenAt: null,
        note: 'Unlimited Admin Edge Tunnel',
        protocol: 'both',
      },
    ],
    nodes: [
      {
        id: 'node_cf_mci',
        name: '💎 Pomp Net Mohammad · 🚀 همراه اول (MCI Clean)',
        address: '104.16.148.6',
        port: 443,
        tls: true,
        sni: effectiveHost,
        host: effectiveHost,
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
        sni: effectiveHost,
        host: effectiveHost,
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
        sni: effectiveHost,
        host: effectiveHost,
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
        sni: effectiveHost,
        host: effectiveHost,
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
        sni: effectiveHost,
        host: effectiveHost,
        path: `${wsPath}?ed=2560`,
        transport: 'ws',
        fingerprint: 'firefox',
        alpn: 'h2,http/1.1',
        enabled: true,
        tag: 'Trojan',
        protocol: 'trojan',
      },
      {
        id: 'node_cf_worker_direct',
        name: '💎 Pomp Net Mohammad · 🌐 اتصال مستقیم ورکر (Worker Direct)',
        address: effectiveHost,
        port: 443,
        tls: true,
        sni: effectiveHost,
        host: effectiveHost,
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
        id: 'log_cf_boot',
        timestamp: new Date(now).toISOString(),
        type: 'system',
        message: 'Cloudflare Workers Edge Panel & Dual VLESS/Trojan Engine initialized',
      },
    ],
  };
}

async function loadDb(env: Env, hostname: string): Promise<PanelDatabase> {
  const raw = await readRawState(env, DB_KV_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as PanelDatabase;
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
      if (!Array.isArray(parsed.logs)) parsed.logs = defaults.logs;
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
    uptimeSeconds: 86400 * 30,
    nodeVersion: getD1Binding(env) ? 'Cloudflare Workers + D1 SQL' : 'Cloudflare Workers + KV',
    memoryUsedMb: 18,
    memoryTotalMb: 128,
    cpuLoadPercent: 8,
    xrayRunning: db.settings.xrayRunning && !db.settings.killSwitch,
    xrayVersion: db.settings.xrayVersion,
    activeClients,
    totalClients: db.clients.length,
    enabledNodes: db.nodes.filter((n) => n.enabled).length,
    totalTrafficBytes,
    totalQuotaBytes,
    telemetryAvailable: true,
    trafficSeries,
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

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** idx).toFixed(idx >= 3 ? 2 : 1)} ${units[idx]}`;
}

function formatConfigRemark(nodeName: string, protoLabel: string, clientName: string): string {
  const normalized = nodeName.toLowerCase();
  const base = normalized.includes('pomp net') ? nodeName : `💎 Pomp Net Mohammad ⚡ ${nodeName}`;
  return `${base} [${protoLabel}] · ${clientName}`;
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

function buildClashYaml(client: VpnClient, nodes: ProxyNode[], defaultHost: string, settings: PanelSettings): string {
  const proxies = nodes.map((node) => {
    const nodeProto = node.protocol || 'vless';
    const protoLabel = nodeProto === 'trojan' ? '🛡️ Trojan' : '⚡ VLESS';
    const safeName = formatConfigRemark(node.name, protoLabel, client.name).replace(/"/g, "'");
    const host = node.host || defaultHost;
    const sni = node.sni || defaultHost;
    const lines = [
      `  - name: "${safeName}"`,
      `    type: ${nodeProto}`,
      `    server: ${node.address}`,
      `    port: ${node.port}`,
      nodeProto === 'trojan' ? `    password: "${client.uuid}"` : `    uuid: ${client.uuid}`,
      `    udp: true`,
      `    tls: ${node.tls}`,
      nodeProto === 'trojan' ? `    sni: ${sni}` : `    servername: ${sni}`,
      `    client-fingerprint: ${node.fingerprint || settings.defaultFingerprint || 'chrome'}`,
      ...(node.tls
        ? [
            `    alpn:`,
            ...(node.alpn || settings.defaultAlpn || 'h2,http/1.1')
              .split(',')
              .map((a) => a.trim())
              .filter(Boolean)
              .map((a) => `      - ${a}`),
          ]
        : []),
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
      lines.push(`    dialer-proxy: "💎 Pomp Net Relay"`);
    }
    return {safeName, yaml: lines.join('\n')};
  });

  const relayBlock: string[] = [];
  if (settings.chainProxy?.enabled && settings.chainProxy.server) {
    relayBlock.push(
      `  - name: "💎 Pomp Net Relay"`,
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
  if (settings.routing.aiRouting !== false) {
    for (const d of AI_ROUTING_DOMAINS) {
      rules.push(`  - DOMAIN-SUFFIX,${d},💎 Pomp Net Auto ⚡`);
    }
  }
  if (settings.routing.bypassIran) {
    rules.push(`  - GEOSITE,ir,DIRECT`);
    rules.push(`  - GEOIP,IR,DIRECT,no-resolve`);
  }
  rules.push(`  - MATCH,🔥 Pomp Net Mohammad`);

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

function buildSingBoxJson(client: VpnClient, nodes: ProxyNode[], defaultHost: string, settings: PanelSettings): string {
  const outbounds = nodes.map((node) => {
    const nodeProto = node.protocol || 'vless';
    const out: Record<string, unknown> = {
      type: nodeProto,
      tag: formatConfigRemark(node.name, nodeProto.toUpperCase(), client.name),
      server: node.address,
      server_port: node.port,
      ...(nodeProto === 'trojan' ? {password: client.uuid} : {uuid: client.uuid}),
    };
    if (node.tls) {
      const alpnList = (node.alpn || settings.defaultAlpn || 'h2,http/1.1')
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
      out.tls = {
        enabled: true,
        server_name: node.sni || defaultHost,
        alpn: alpnList,
        utls: {enabled: true, fingerprint: node.fingerprint || settings.defaultFingerprint || 'chrome'},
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
      out.detour = 'chain-relay';
    }
    return out;
  });

  const extraOutbounds: Array<Record<string, unknown>> = [];
  if (settings.chainProxy?.enabled && settings.chainProxy.server) {
    extraOutbounds.push({
      type: settings.chainProxy.type,
      tag: 'chain-relay',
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
  if (settings.routing.aiRouting !== false) {
    routeRules.push({domain_suffix: AI_ROUTING_DOMAINS, outbound: '💎 Pomp Net Mohammad'});
  }
  if (settings.routing.bypassIran) {
    routeRules.push({geosite: 'ir', outbound: 'direct'});
    routeRules.push({geoip: 'ir', outbound: 'direct'});
  }

  return JSON.stringify(
    {
      log: {level: 'warn'},
      dns: {servers: [{tag: 'remote', address: settings.routing.remoteDns}]},
      outbounds: [
        {type: 'selector', tag: '💎 Pomp Net Mohammad', outbounds: outbounds.map((o) => o.tag)},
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

function buildVjsonConfig(client: VpnClient, nodes: ProxyNode[], defaultHost: string, settings: PanelSettings): string {
  const earlyDataSuffix = settings.wsEarlyData !== false ? '?ed=2560' : '';
  const cipherSuites = resolveCipherSuiteMask(settings.tlsMask);

  const proxyOutbounds = nodes.map((node, idx) => {
    const nodeProto = node.protocol || 'vless';
    const tag = idx === 0 ? 'proxy' : `proxy-${idx + 1}`;
    const sni = node.sni || defaultHost;
    const host = node.host || defaultHost;
    const basePath = node.path || settings.wsPath;
    const wsPath = earlyDataSuffix && !basePath.includes('ed=') ? `${basePath}${earlyDataSuffix}` : basePath;
    const alpnList = (node.alpn || settings.defaultAlpn || 'h2,http/1.1')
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
        fingerprint: node.fingerprint || settings.defaultFingerprint || 'chrome',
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
    if (settings.fragment.enabled) {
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
        enabled: Boolean(settings.muxEnabled),
        concurrency: settings.muxEnabled ? settings.muxConcurrency || 8 : -1,
      },
    };
  });

  const outbounds: Array<Record<string, unknown>> = [...proxyOutbounds];
  if (settings.fragment.enabled) {
    outbounds.push({
      tag: 'fragment',
      protocol: 'freedom',
      settings: {
        domainStrategy: 'AsIs',
        fragment: {
          packets: settings.fragment.packets || 'tlshello',
          length: settings.fragment.length || '100-200',
          interval: settings.fragment.interval || '10-20',
        },
      },
    });
  }
  outbounds.push({tag: 'direct', protocol: 'freedom'});
  outbounds.push({tag: 'block', protocol: 'blackhole'});

  const rules: Array<Record<string, unknown>> = [];
  if (settings.routing.blockAds) {
    rules.push({type: 'field', domain: ['geosite:category-ads-all'], outboundTag: 'block'});
  }
  if (settings.routing.aiRouting !== false && proxyOutbounds.length > 0) {
    rules.push({
      type: 'field',
      domain: AI_ROUTING_DOMAINS.map((d) => `domain:${d}`),
      outboundTag: 'proxy',
    });
  }
  if (settings.routing.bypassIran) {
    rules.push({type: 'field', domain: ['geosite:ir'], outboundTag: 'direct'});
    rules.push({type: 'field', ip: ['geoip:ir', 'geoip:private'], outboundTag: 'direct'});
  }

  return JSON.stringify(
    {
      remarks: `🔥 ${settings.brandName} · ${client.name} (Xray vJSON)`,
      log: {loglevel: 'warning'},
      dns: {servers: [settings.routing.remoteDns || 'https://1.1.1.1/dns-query', 'localhost']},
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

function renderClientSubHtml(
  db: PanelDatabase,
  client: VpnClient,
  uris: string[],
  baseSubUrl: string,
): string {
  const status = isClientActive(db, client);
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
            <div class="sub-meta">${safeName} · VLESS + Trojan Cloudflare Edge · ${uris.length} Nodes</div>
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
        <button class="btn" type="button" data-all="${allConfigsEncoded}" onclick="copyAllNodes(this)">Copy All Nodes</button>
      </div>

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
  let bytesTransferred = 0;

  const earlyDataHeader = request.headers.get('sec-websocket-protocol') || '';
  const initialChunks: Uint8Array[] = [];
  if (earlyDataHeader) {
    const parts = earlyDataHeader.split(',').map((p) => p.trim());
    for (const part of parts) {
      try {
        initialChunks.push(fromBase64Url(part));
      } catch {
        // Ignore malformed token
      }
    }
  }
  const qEarly = url.searchParams.get('early_data') || url.searchParams.get('ed');
  if (qEarly) {
    try {
      initialChunks.push(fromBase64Url(qEarly));
    } catch {
      // Ignore
    }
  }

  const persistTraffic = () => {
    if (!authenticatedClientId || bytesTransferred <= 0) return;
    const delta = bytesTransferred;
    const targetId = authenticatedClientId;
    bytesTransferred = 0;
    ctx.waitUntil(
      (async () => {
        const freshDb = await loadDb(env, url.hostname);
        const c = freshDb.clients.find((item) => item.id === targetId);
        if (c) {
          c.usedBytes += delta;
          c.downloadBytes += Math.round(delta * 0.8);
          c.uploadBytes += Math.round(delta * 0.2);
          c.lastSeenAt = new Date().toISOString();
          await saveDb(env, freshDb);
        }
      })(),
    );
  };

  let isUdpDnsSession = false;
  let udpVlessHeaderSent = false;
  let udpVlessHeader = new Uint8Array([0, 0]);

  const handleUdpDnsChunk = async (rawBytes: Uint8Array) => {
    let offset = 0;
    while (offset + 2 <= rawBytes.byteLength) {
      const dnsLen = (rawBytes[offset] << 8) | rawBytes[offset + 1];
      offset += 2;
      if (dnsLen === 0 || offset + dnsLen > rawBytes.byteLength) break;
      const dnsQuery = rawBytes.subarray(offset, offset + dnsLen);
      offset += dnsLen;
      try {
        let dohRes = await fetch('https://1.1.1.1/dns-query', {
          method: 'POST',
          headers: {'Content-Type': 'application/dns-message', Accept: 'application/dns-message'},
          body: dnsQuery as unknown as BodyInit,
        });
        if (!dohRes.ok) {
          dohRes = await fetch('https://dns.google/dns-query', {
            method: 'POST',
            headers: {'Content-Type': 'application/dns-message', Accept: 'application/dns-message'},
            body: dnsQuery as unknown as BodyInit,
          });
        }
        if (dohRes.ok) {
          const dnsAnswer = new Uint8Array(await dohRes.arrayBuffer());
          bytesTransferred += dnsAnswer.byteLength;
          const lenPrefix = new Uint8Array([(dnsAnswer.byteLength >> 8) & 0xff, dnsAnswer.byteLength & 0xff]);
          if (!udpVlessHeaderSent) {
            udpVlessHeaderSent = true;
            const packet = new Uint8Array(udpVlessHeader.length + 2 + dnsAnswer.byteLength);
            packet.set(udpVlessHeader, 0);
            packet.set(lenPrefix, udpVlessHeader.length);
            packet.set(dnsAnswer, udpVlessHeader.length + 2);
            serverWs.send(packet);
          } else {
            const packet = new Uint8Array(2 + dnsAnswer.byteLength);
            packet.set(lenPrefix, 0);
            packet.set(dnsAnswer, 2);
            serverWs.send(packet);
          }
        }
      } catch {
        // Ignore single DoH lookup error
      }
    }
  };

  const processChunk = async (chunk: Uint8Array) => {
    bytesTransferred += chunk.byteLength;
    if (isUdpDnsSession) {
      await handleUdpDnsChunk(chunk);
      return;
    }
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

    if (parsed.isUdp && parsed.portRemote === 53) {
      isUdpDnsSession = true;
      udpVlessHeader = vlessResponseHeader;
      udpVlessHeaderSent = !isVless;
      if (firstPayload.byteLength > 0) {
        await handleUdpDnsChunk(firstPayload);
      } else if (isVless && !udpVlessHeaderSent) {
        udpVlessHeaderSent = true;
        serverWs.send(vlessResponseHeader);
      }
      return;
    }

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
      const poolRaw = `${db.settings.proxyIp || ''},${env.PROXY_IP || ''},cdn.xn--b6gac.eu.org,proxyip.fxxk.dedyn.io,workers.cloudflare.solutions,edgetunnel.anycast.eu.org,cf.090227.xyz`;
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

    // In VLESS, send server handshake response [version, 0] immediately so ping/latency tests pass instantly
    if (isVless) {
      serverWs.send(vlessResponseHeader);
    }

    const reader = remoteSocket.readable.getReader();
    ctx.waitUntil(
      (async () => {
        try {
          while (true) {
            const {done, value} = await reader.read();
            if (done) break;
            if (!value || value.byteLength === 0) continue;
            bytesTransferred += value.byteLength;
            serverWs.send(value as unknown as ArrayBuffer);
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

  const wsHeaders = new Headers();
  if (earlyDataHeader) {
    wsHeaders.set('Sec-WebSocket-Protocol', earlyDataHeader);
  }

  return new Response(null, {status: 101, webSocket: clientWs, headers: wsHeaders});
}

function jsonResponse(data: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers({'Content-Type': 'application/json; charset=utf-8'});
  if (extraHeaders) {
    new Headers(extraHeaders).forEach((v, k) => headers.set(k, v));
  }
  return new Response(JSON.stringify(data), {status, headers});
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

async function requireAuth(request: Request, env: Env): Promise<SessionIdentity | null> {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ')
    ? auth.slice(7).trim()
    : readCookie(request, 'pompnet_session');
  if (!token) return null;
  const secret = await getSessionSecret(env);
  const verified = await verifyToken(token, secret);
  if (!verified) return null;
  const record = await getSessionRecord(env, verified.jti);
  if (!record || record.revokedAt !== null || record.expiresAt < Date.now()) {
    return null;
  }
  if (verified.role === 'customer' && verified.customerId) {
    const customer = await findCustomerById(env, verified.customerId);
    if (!customer || customer.status !== 'active') return null;
  }
  return verified;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const wsPath = sanitizeWorkerWsPath(env.WS_PATH);
    const adminEnv = getEffectiveAdminEnv(env);

    // 0. Worker Health & Live Storage Probe endpoint
    if (pathname === '/health' && request.method === 'GET') {
      const d1Health = await checkD1Health(env);
      const kvConfigured = Boolean(getKvBinding(env));
      return jsonResponse({
        ok: true,
        service: 'pomp-net-mohammad',
        uptime: Math.floor((Date.now() - START_TIME) / 1000),
        timestamp: new Date().toISOString(),
        d1: d1Health,
        kv: {configured: kvConfigured},
        adminEnvConfigured: adminEnv.envLocked,
      });
    }

    // 0b. Customer Portal route (/portal)
    if ((pathname === '/portal' || pathname === '/portal/') && request.method === 'GET') {
      const db = await loadDb(env, url.hostname);
      const storageLabel = getD1Binding(env)
        ? 'Cloudflare D1'
        : getKvBinding(env)
          ? 'Cloudflare KV'
          : 'Edge Memory';
      return new Response(
        buildCustomerPortalHtml({
          brandName: db.settings.brandName || 'POMP NET MOHAMMAD',
          telegramChannel: db.settings.telegramChannel,
          telegramGroup: db.settings.telegramGroup,
          telegramSupport: db.settings.telegramSupport,
          githubUrl: db.settings.githubUrl,
          storageLabel,
        }),
        {status: 200, headers: {'Content-Type': 'text/html; charset=utf-8'}},
      );
    }

    // 0c. Direct Dashboard sync route (/sync/dash)
    if ((pathname === '/sync/dash' || pathname === '/sync/dash/') && request.method === 'GET') {
      const db = await loadDb(env, url.hostname);
      if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
        const assetUrl = new URL(request.url);
        assetUrl.pathname = '/';
        const assetResp = await env.ASSETS.fetch(new Request(assetUrl.toString(), request));
        if (assetResp.ok) return assetResp;
      }
      return new Response(renderStandaloneWorkerPanelHtml(db, env, url.origin), {
        status: 200,
        headers: {'Content-Type': 'text/html; charset=utf-8'},
      });
    }

    // 1. Live Dual VLESS + Trojan WebSocket Edge Proxy
    if (
      request.headers.get('Upgrade')?.toLowerCase() === 'websocket' &&
      (pathname === wsPath ||
        pathname.startsWith(`${wsPath}/`) ||
        pathname === '/pompnet-ws' ||
        pathname.startsWith('/pompnet-ws/') ||
        pathname === '/ws' ||
        pathname === '/')
    ) {
      return handleEdgeWebSocket(request, env, ctx);
    }

    // 2. Public brand metadata
    if (pathname === '/api/public/brand' && request.method === 'GET') {
      const db = await loadDb(env, url.hostname);
      return jsonResponse({
        brandName: 'POMP NET MOHAMMAD',
        displayName: db.settings.brandName || 'POMP NET MOHAMMAD',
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
      return jsonResponse({
        needsSetup: !adminEnv.envLocked && db.admin.isDefault,
        envLocked: adminEnv.envLocked,
      });
    }

    // 2c. PasarGuard Subscription Gateway & Test Marker
    if (pathname.startsWith('/pg-sub/')) {
      const subToken = pathname.slice('/pg-sub/'.length).trim();
      const upstreamBase = (env.PASARGUARD_BASE_URL || 'https://mohammadpompnetpanel.paroond.ir:8000')
        .trim()
        .replace(/\/+$/, '');
      const respHeaders = new Headers();
      respHeaders.set('x-pompnet-subscription-source', 'pasarguard');

      if (!subToken || subToken === 'POMP_NET_INVALID_CONNECTIVITY_TEST_TOKEN') {
        respHeaders.set('Content-Type', 'application/json');
        return new Response(
          JSON.stringify({ok: false, error: 'Invalid connectivity test token', token: subToken}),
          {status: 404, headers: respHeaders},
        );
      }

      try {
        const upstreamUrl = `${upstreamBase}/sub/${encodeURIComponent(subToken)}${url.search}`;
        const resp = await fetch(upstreamUrl, {
          method: request.method,
          headers: {
            'User-Agent': request.headers.get('User-Agent') || 'PompNet-Subscription-Gateway/1.0',
            Accept: request.headers.get('Accept') || '*/*',
          },
          cf: {cacheTtl: 0},
        });
        const outHeaders = new Headers(resp.headers);
        outHeaders.set('x-pompnet-subscription-source', 'pasarguard');
        return new Response(resp.body, {
          status: resp.status,
          headers: outHeaders,
        });
      } catch {
        respHeaders.set('Content-Type', 'application/json');
        return new Response(
          JSON.stringify({ok: false, error: 'Upstream PasarGuard gateway unreachable'}),
          {status: 404, headers: respHeaders},
        );
      }
    }

    if (pathname === '/api/auth/session' && request.method === 'GET') {
      const verified = await requireAuth(request, env);
      if (!verified) {
        return jsonResponse(
          {authenticated: false},
          401,
          {'Set-Cookie': makeClearCookieHeader(url.protocol === 'https:')},
        );
      }
      const db = await loadDb(env, url.hostname);
      const authHeader = request.headers.get('Authorization') || '';
      const activeToken = authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : readCookie(request, 'pompnet_session');
      if (verified.role === 'customer' && verified.customerId) {
        const customer = await findCustomerById(env, verified.customerId);
        if (!customer || customer.status !== 'active') {
          return jsonResponse(
            {authenticated: false},
            401,
            {'Set-Cookie': makeClearCookieHeader(url.protocol === 'https:')},
          );
        }
        return jsonResponse({
          authenticated: true,
          token: activeToken,
          username: customer.username,
          role: 'customer',
          customerId: customer.id,
          status: customer.status,
          usingDefaultCredentials: false,
        });
      }
      return jsonResponse({
        authenticated: true,
        token: activeToken,
        username: adminEnv.envUser || verified.sub,
        role: 'admin',
        usingDefaultCredentials: !adminEnv.envLocked && db.admin.isDefault,
      });
    }

    if (pathname === '/api/auth/logout' && request.method === 'POST') {
      const originHeader = request.headers.get('Origin') || '';
      const authHeader = request.headers.get('Authorization') || '';
      const hasBearer = authHeader.startsWith('Bearer ');
      if (!hasBearer && originHeader) {
        try {
          if (new URL(originHeader).host !== url.host) {
            return jsonResponse({error: 'Forbidden'}, 403);
          }
        } catch {
          return jsonResponse({error: 'Forbidden'}, 403);
        }
      }
      const secret = await getSessionSecret(env);
      const tokensToRevoke = new Set<string>();
      if (hasBearer) tokensToRevoke.add(authHeader.slice(7).trim());
      const cookieTok = readCookie(request, 'pompnet_session');
      if (cookieTok) tokensToRevoke.add(cookieTok);
      for (const tok of tokensToRevoke) {
        const parsed = await verifyToken(tok, secret);
        if (parsed?.jti) {
          await revokeSessionRecord(env, parsed.jti);
        }
      }
      return jsonResponse(
        {loggedOut: true},
        200,
        {'Set-Cookie': makeClearCookieHeader(url.protocol === 'https:')},
      );
    }

    // Customer Registration (HTTP 201 on success, 409 on duplicate)
    if (pathname === '/api/auth/register' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as {
        username?: unknown;
        password?: unknown;
        rememberMe?: unknown;
      };
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const remember = body.rememberMe !== false;

      if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
        return jsonResponse(
          {error: 'Username must be 3-32 characters (letters, numbers, ., _, -).'},
          400,
        );
      }
      if (password.length < 6 || password.length > 64) {
        return jsonResponse({error: 'Password must be between 6 and 64 characters.'}, 400);
      }

      const db = await loadDb(env, url.hostname);
      const reservedAdmin = (adminEnv.envUser || db.admin.username).toLowerCase();
      if (username.toLowerCase() === reservedAdmin || username.toLowerCase() === 'admin_tanel9990') {
        return jsonResponse({error: 'Username is already taken.'}, 409);
      }

      const existing = await findCustomerByUsername(env, username);
      if (existing) {
        return jsonResponse({error: 'Username is already taken.'}, 409);
      }

      const creds = await hashPassword(password);
      const customer: StoredCustomer = {
        id: `cus_${toHex(crypto.getRandomValues(new Uint8Array(6)))}`,
        username,
        passwordSalt: creds.salt,
        passwordHash: creds.hash,
        status: 'active',
        note: '',
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      const saved = await persistCustomer(env, customer, true);
      if (!saved.ok && saved.conflict) {
        return jsonResponse({error: 'Username is already taken.'}, 409);
      }

      appendLog(db, 'client', `Customer account registered: "${customer.username}"`);
      await saveDb(env, db);

      const secret = await getSessionSecret(env);
      const token = await issueSession(env, customer.username, secret, 'customer', customer.id);
      return jsonResponse(
        {
          token,
          username: customer.username,
          role: 'customer',
          customerId: customer.id,
          status: customer.status,
          customer: sanitizeCustomer(customer),
        },
        201,
        {'Set-Cookie': makeSessionCookieHeader(token, url.protocol === 'https:', remember)},
      );
    }

    if (pathname === '/api/auth/setup' && request.method === 'POST') {
      const db = await loadDb(env, url.hostname);
      if (adminEnv.envLocked || !db.admin.isDefault) {
        return jsonResponse({error: 'Initial admin setup has already been completed.'}, 403);
      }

      const body = (await request.json().catch(() => ({}))) as {
        username?: unknown;
        password?: unknown;
        rememberMe?: unknown;
      };
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const remember = body.rememberMe !== false;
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
      const token = await issueSession(env, username, secret, 'admin', null);
      return jsonResponse(
        {
          token,
          username,
          role: 'admin',
          usingDefaultCredentials: false,
        },
        200,
        {'Set-Cookie': makeSessionCookieHeader(token, url.protocol === 'https:', remember)},
      );
    }

    // 3. Login (Supports Admin + Customer accounts)
    if (pathname === '/api/auth/login' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as {
        username?: unknown;
        password?: unknown;
        rememberMe?: unknown;
      };
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const remember = body.rememberMe !== false;
      if (!username || !password) {
        return jsonResponse({error: 'Username and password are required'}, 400);
      }

      const db = await loadDb(env, url.hostname);
      let adminOk = false;
      let effectiveAdminUser = db.admin.username;
      if (adminEnv.envLocked) {
        adminOk =
          safeCompareStrings(username, adminEnv.envUser) &&
          safeCompareStrings(password, adminEnv.envPass);
        effectiveAdminUser = adminEnv.envUser;
      } else {
        adminOk =
          safeCompareStrings(username, db.admin.username) &&
          (await verifyPassword(password, db.admin.salt, db.admin.passwordHash));
      }

      if (adminOk) {
        appendLog(db, 'auth', `Admin "${effectiveAdminUser}" signed in via Cloudflare Worker`);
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
                      text: `🔐 <b>${escapeHtml(db.settings.brandName)}</b>\nAdmin signed in: <code>${escapeHtml(effectiveAdminUser)}</code>`,
                    }),
                    signal: AbortSignal.timeout(4500),
                  }),
                ),
              ),
            );
          }
        }

        const secret = await getSessionSecret(env);
        const token = await issueSession(env, effectiveAdminUser, secret, 'admin', null);
        return jsonResponse(
          {
            token,
            username: effectiveAdminUser,
            role: 'admin',
            usingDefaultCredentials: !adminEnv.envLocked && db.admin.isDefault,
          },
          200,
          {
            'Set-Cookie': makeSessionCookieHeader(token, url.protocol === 'https:', remember),
          },
        );
      }

      // Check Customer accounts
      const customer = await findCustomerByUsername(env, username);
      if (customer) {
        const passOk = await verifyPassword(password, customer.passwordSalt, customer.passwordHash);
        if (!passOk) {
          return jsonResponse({error: 'Invalid username or password'}, 401);
        }
        if (customer.status !== 'active') {
          return jsonResponse({error: 'Your account has been disabled by the administrator.'}, 403);
        }
        customer.lastLoginAt = new Date().toISOString();
        await persistCustomer(env, customer, false);
        const secret = await getSessionSecret(env);
        const token = await issueSession(env, customer.username, secret, 'customer', customer.id);
        return jsonResponse(
          {
            token,
            username: customer.username,
            role: 'customer',
            customerId: customer.id,
            status: customer.status,
            usingDefaultCredentials: false,
          },
          200,
          {
            'Set-Cookie': makeSessionCookieHeader(token, url.protocol === 'https:', remember),
          },
        );
      }

      return jsonResponse({error: 'Invalid username or password'}, 401);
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
      headers.set('Profile-Title', `base64:${utf8ToBase64(`${db.settings.brandName} · ${client.name}`)}`);
      headers.set('Profile-Update-Interval', '6');

      const format = (url.searchParams.get('format') || url.searchParams.get('flag') || '').toLowerCase();
      const ua = (request.headers.get('user-agent') || '').toLowerCase();

      if (format === 'vjson' || format === 'xray' || format === 'xray-json') {
        headers.set('Content-Type', 'application/json; charset=utf-8');
        return new Response(buildVjsonConfig(client, enabledNodes, defaultHost, db.settings), {headers});
      }
      if (format === 'clash' || (!format && (ua.includes('clash') || ua.includes('mihomo') || ua.includes('stash')))) {
        headers.set('Content-Type', 'text/yaml; charset=utf-8');
        return new Response(buildClashYaml(client, enabledNodes, defaultHost, db.settings), {headers});
      }
      if (
        format === 'singbox' ||
        format === 'sing-box' ||
        (!format && (ua.includes('sing-box') || ua.includes('sfa') || ua.includes('sfi')))
      ) {
        headers.set('Content-Type', 'application/json; charset=utf-8');
        return new Response(buildSingBoxJson(client, enabledNodes, defaultHost, db.settings), {headers});
      }
      if (format === 'raw') {
        headers.set('Content-Type', 'text/plain; charset=utf-8');
        return new Response(uris.join('\n'), {headers});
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
        headers.set('Content-Type', 'text/plain; charset=utf-8');
        return new Response(utf8ToBase64(uris.join('\n')), {headers});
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
            const payload = {
              chat_id: chatId,
              text,
              parse_mode: 'HTML',
              ...(replyMarkup ? {reply_markup: replyMarkup} : {}),
            };
            let r = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(4500),
            });
            if (!r.ok && replyMarkup) {
              r = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                  ...payload,
                  reply_markup: stripTelegramButtonStyles(replyMarkup),
                }),
                signal: AbortSignal.timeout(4500),
              });
            }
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
        const isAdmin = allowedAdmins.length === 0 || allowedAdmins.includes(chatId);
        const allowPublic = Boolean(botCfg.allowPublicConfigCreation);

        const defaultHost = db.settings.serverHost || url.hostname;
        const sendConfigBundle = async (client: VpnClient, headerTitle: string) => {
          const enabledNodes = db.nodes.filter((n) => n.enabled);
          const uris = buildClientUris(db, client, enabledNodes, defaultHost).slice(0, 2);
          const subUrl = `${url.origin}/sub/${client.subToken}`;
          const uriLines =
            uris.length > 0
              ? `\n\n⚡ <b>Ready Configs:</b>\n${uris.map((u) => `<code>${escapeHtml(u)}</code>`).join('\n\n')}`
              : '';
          await sendTg(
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

        // Handle active token input step for interactive Cloudflare Deployment
        const pendingDeploy = await getTgDeploySession(env, chatId);
        if (pendingDeploy && !update.callback_query && !rawText.startsWith('/')) {
          const parts = rawText.split('|').map((s) => s.trim());
          const cfApiToken = parts[0] || '';
          const customWorker = parts[1] || '';
          if (cfApiToken.length < 16) {
            await sendTgRich(
              chatId,
              '⚠️ توکن کلودفلر معتبر نیست (باید حداقل ۱۶ کاراکتر باشد). لطفاً توکن صحیح بفرستید یا انصراف بزنید.',
              {
                inline_keyboard: [[{text: '❌ انصراف', callback_data: 'btn:cf_deploy_cancel', style: 'danger'}]],
              },
            );
            return jsonResponse({ok: true});
          }

          await setTgDeploySession(env, chatId, null);
          const loc = findCloudflareLocation(pendingDeploy.locationCode);
          await sendTg(
            chatId,
            `⏳ <b>در حال دیپلوی واقعی پمپ نت محمد روی کلودفلر...</b>\n📍 لوکیشن: <b>${loc.flag} ${escapeHtml(loc.cityFa)} (${loc.code})</b>\n🌐 ProxyIP: <code>${escapeHtml(loc.proxyIp)}</code>`,
          );
          try {
            const deployed = await deployCloudflareWorkerFromEdge({
              cfApiToken,
              workerName: customWorker || `pompnet-${loc.code.toLowerCase()}-${toHex(crypto.getRandomValues(new Uint8Array(2)))}`,
              locationCode: loc.code,
              adminUser: 'ADMIN_tanel9990',
              adminPass: 'ADMIN_tanel999000',
              wsPath: db.settings.wsPath,
              proxyIp: loc.proxyIp,
              currentSettings: db.settings,
              currentClients: db.clients,
              currentNodes: db.nodes,
            });
            await sendTgRich(
              chatId,
              `🎉 <b>پنل اختصاصی پمپ نت محمد با موفقیت دیپلوی شد!</b>\n\n` +
                `📍 لوکیشن: <b>${loc.flag} ${escapeHtml(loc.cityFa)}</b>\n` +
                `🌐 آدرس پنل:\n<code>${escapeHtml(deployed.panelUrl)}</code>\n\n` +
                `🔐 نام کاربری: <code>${escapeHtml(deployed.adminUsername)}</code>\n` +
                `🔑 رمز عبور: <code>${escapeHtml(deployed.adminPassword)}</code>\n\n` +
                `🔗 لینک اشتراک آماده (v2rayNG / Hiddify / Sing-box):\n<code>${escapeHtml(deployed.subExampleUrl)}</code>`,
              buildColorfulTelegramMenu(isAdmin),
            );
          } catch (err) {
            await sendTgRich(
              chatId,
              `❌ <b>خطا در دیپلوی کلودفلر:</b>\n<code>${escapeHtml(err instanceof Error ? err.message : 'Unknown error')}</code>\n\nمطمئن شوید توکن دارای دسترسی <b>Edit Cloudflare Workers</b> و <b>Workers KV Storage</b> است.`,
              buildColorfulTelegramMenu(isAdmin),
            );
          }
          return jsonResponse({ok: true});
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
          await sendTg(chatId, '⛔ Unauthorized chat ID. Only configured admins can run this command.');
          return jsonResponse({ok: true});
        }

        if (action.startsWith('/start') || action.startsWith('/menu') || action.startsWith('/help')) {
          await setTgDeploySession(env, chatId, null);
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
          await sendTgRich(
            chatId,
            `❤️ <b>${escapeHtml(db.settings.brandName)}</b>\n${cmdSummary}`,
            buildColorfulTelegramMenu(isAdmin),
          );
        } else if (action === 'btn:cf_deploy_cancel') {
          await setTgDeploySession(env, chatId, null);
          await sendTgRich(chatId, '❌ عملیات دیپلوی لغو شد.', buildColorfulTelegramMenu(isAdmin));
        } else if (action === 'btn:cf_deploy_start' || action.startsWith('/deploy')) {
          await sendTgRich(
            chatId,
            '🌍 <b>انتخاب لوکیشن واقعی کلودفلر برای دیپلوی</b>\nلطفاً لوکیشن مورد نظر خود را از دکمه‌های شیشه‌ای زیر انتخاب کنید:',
            buildLocationKeyboard('cf_loc'),
          );
        } else if (action.startsWith('cf_loc:')) {
          const code = action.slice('cf_loc:'.length).trim();
          const loc = findCloudflareLocation(code);
          await setTgDeploySession(env, chatId, {
            step: 'await_cf_token',
            locationCode: loc.code,
            expiresAt: Date.now() + 10 * 60 * 1000,
          });
          await sendTgRich(
            chatId,
            `✅ لوکیشن <b>${loc.flag} ${escapeHtml(loc.cityFa)} (${loc.code})</b> انتخاب شد.\n` +
              `📡 ${escapeHtml(loc.ispHintFa)}\n` +
              `⚡ Clean IP: <code>${escapeHtml(loc.cleanIp)}</code>\n\n` +
              `🔑 حالا <b>Cloudflare API Token</b> خود را ارسال کنید:\n` +
              `<i>(اختیاری: برای نام‌گذاری دلخواه به شکل <code>TOKEN|my-panel</code> بفرستید)</i>`,
            {
              inline_keyboard: [[{text: '❌ انصراف', callback_data: 'btn:cf_deploy_cancel', style: 'danger'}]],
            },
          );
        } else if (action === 'btn:locations' || action.startsWith('/locations')) {
          await sendTgRich(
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
          appendLog(db, 'node', `Telegram Bot switched Cloudflare Edge to ${loc.code} (${loc.cleanIp})`);
          await saveDb(env, db);
          await sendTgRich(
            chatId,
            `✅ <b>لوکیشن پنل با موفقیت تغییر کرد!</b>\n📍 <b>${loc.flag} ${escapeHtml(loc.cityFa)} (${loc.code})</b>\n⚡ Clean IP: <code>${escapeHtml(loc.cleanIp)}</code>\n🌐 ProxyIP: <code>${escapeHtml(loc.proxyIp)}</code>`,
            buildColorfulTelegramMenu(isAdmin),
          );
        } else if (action === 'btn:status' || action.startsWith('/status')) {
          const m = computeMetrics(db, env);
          await sendTgRich(
            chatId,
            `📊 <b>${escapeHtml(db.settings.brandName)} Edge Status</b>\n• Active Clients: <b>${m.activeClients}/${m.totalClients}</b>\n• Edge Nodes: <b>${m.enabledNodes}</b>\n• ProxyIP: <code>${escapeHtml(db.settings.proxyIp)}</code>\n• Traffic Used: <b>${formatBytes(m.totalTrafficBytes)}</b>\n• Kill Switch: <b>${db.settings.killSwitch ? 'ON 🔴' : 'OFF 🟢'}</b>`,
            buildColorfulTelegramMenu(isAdmin),
          );
        } else if (action === 'btn:users' || action.startsWith('/users')) {
          const list = db.clients
            .slice(0, 12)
            .map((c) => `• <code>${escapeHtml(c.name)}</code> — ${formatBytes(c.usedBytes)} (${isClientActive(db, c).reason})`)
            .join('\n');
          await sendTg(chatId, `👥 <b>Clients:</b>\n${list || 'No clients yet'}`);
        } else if (action === 'btn:all_configs') {
          const first = db.clients[0];
          if (!first) {
            await sendTg(chatId, '❌ هنوز کاربری وجود ندارد.');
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
            target.subToken = `pm_${toBase64Url(crypto.getRandomValues(new Uint8Array(9)))}`;
            appendLog(db, 'node', `Telegram Anti-Block rotated UUID/Sub & Edge to ${nextLoc.code} (${nextLoc.cleanIp}) for "${target.name}"`);
            await saveDb(env, db);
            await sendConfigBundle(
              target,
              `🛡️ <b>حالت ضد بلاک فعال شد!</b>\n` +
                `• کاربر: <b>${escapeHtml(target.name)}</b>\n` +
                `• UUID جدید: <code>${escapeHtml(target.uuid)}</code>\n` +
                `• لوکیشن/آی‌پی جدید: <b>${nextLoc.flag} ${escapeHtml(nextLoc.cityFa)}</b> (<code>${escapeHtml(nextLoc.cleanIp)}</code>)`,
            );
          } else {
            appendLog(db, 'node', `Telegram Anti-Block switched Edge to ${nextLoc.code} (${nextLoc.cleanIp})`);
            await saveDb(env, db);
            await sendTgRich(
              chatId,
              `🛡️ <b>آی‌پی و لوکیشن ضد بلاک تغییر کرد!</b>\n📍 <b>${nextLoc.flag} ${escapeHtml(nextLoc.cityFa)}</b>\n⚡ Clean IP: <code>${escapeHtml(nextLoc.cleanIp)}</code>`,
              buildColorfulTelegramMenu(isAdmin),
            );
          }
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
            await sendTg(chatId, '❌ Client not found.');
          } else {
            await sendConfigBundle(found, `⚙️ <b>${escapeHtml(found.name)}</b>`);
          }
        } else if (action.startsWith('/sub')) {
          const query = action.split(/\s+/).slice(1).join(' ').toLowerCase();
          const found = query ? db.clients.find((c) => c.name.toLowerCase().includes(query)) : db.clients[0];
          if (!found) {
            await sendTg(chatId, '❌ Client not found.');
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
            await sendTg(chatId, '❌ Specify client name: /toggle &lt;name&gt;');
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

    // 5. Protected Customer & Admin API Routes
    if (pathname.startsWith('/api/')) {
      const user = await requireAuth(request, env);
      if (!user) return jsonResponse({error: 'Authentication required'}, 401);

      // Customer self-service profile (strictly isolated to authenticated user)
      if (pathname === '/api/customer/me' && request.method === 'GET') {
        if (user.role === 'customer' && user.customerId) {
          const customer = await findCustomerById(env, user.customerId);
          if (!customer) return jsonResponse({error: 'Account not found'}, 404);
          if (customer.status !== 'active') {
            return jsonResponse({error: 'Account is disabled'}, 403);
          }
          return jsonResponse({profile: sanitizeCustomer(customer)});
        }
        return jsonResponse({
          profile: {
            id: 'admin',
            username: adminEnv.envUser || user.sub,
            role: 'admin',
            status: 'active',
            createdAt: null,
            lastLoginAt: null,
          },
        });
      }

      // Strictly block non-admin customer accounts from all admin API routes
      if (user.role !== 'admin') {
        return jsonResponse({error: 'Administrator privileges required'}, 403);
      }

      const db = await loadDb(env, url.hostname);
      const envUser = adminEnv.envUser;

      // Admin Customer Account Management
      if (pathname === '/api/admin/customers' && request.method === 'GET') {
        const customers = await listAllCustomers(env);
        return jsonResponse({customers: customers.map(sanitizeCustomer)});
      }

      if (pathname.startsWith('/api/admin/customers/') && request.method === 'PATCH') {
        const customerId = pathname.slice('/api/admin/customers/'.length).trim();
        const target = await findCustomerById(env, customerId);
        if (!target) return jsonResponse({error: 'Customer not found'}, 404);
        const body = (await request.json().catch(() => ({}))) as {
          status?: unknown;
          note?: unknown;
        };
        if (body.status === 'active' || body.status === 'disabled') {
          target.status = body.status;
          if (body.status === 'disabled') {
            await revokeCustomerSessions(env, target.id);
          }
        }
        if (typeof body.note === 'string') {
          target.note = body.note.slice(0, 160);
        }
        await persistCustomer(env, target, false);
        appendLog(db, 'client', `Customer "${target.username}" status set to ${target.status}`);
        await saveDb(env, db);
        return jsonResponse({customer: sanitizeCustomer(target)});
      }

      if (pathname === '/api/panel/bootstrap' && request.method === 'GET') {
        return jsonResponse({
          settings: db.settings,
          clients: db.clients,
          nodes: db.nodes,
          logs: db.logs,
          metrics: computeMetrics(db, env),
          usingDefaultCredentials: !adminEnv.envLocked && db.admin.isDefault,
          adminUsername: envUser || db.admin.username,
        });
      }

      if (pathname === '/api/panel/credentials' && request.method === 'POST') {
        if (adminEnv.envLocked) {
          return jsonResponse(
            {error: 'Credentials are locked to Cloudflare Worker ADMIN_USER / ADMIN_PASS / POMP_ADMIN_KEY secrets.'},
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
          isDefault: newUsername === 'ADMIN_tanel9990' && newPassword === 'ADMIN_tanel999000',
        };
        appendLog(db, 'auth', `Admin credentials updated to "${newUsername}"`);
        await saveDb(env, db);
        const secret = await getSessionSecret(env);
        const token = await issueSession(env, db.admin.username, secret, 'admin', null);
        return jsonResponse(
          {
            token,
            username: db.admin.username,
            role: 'admin',
            usingDefaultCredentials: db.admin.isDefault,
          },
          200,
          {'Set-Cookie': makeSessionCookieHeader(token, url.protocol === 'https:', true)},
        );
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
          if (body.regenerateUuid) {
            current.uuid = crypto.randomUUID();
          } else if (
            typeof body.uuid === 'string' &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.uuid.trim())
          ) {
            current.uuid = body.uuid.trim().toLowerCase();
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

      if (pathname === '/api/nodes/apply-clean-ip' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {cleanIp?: unknown};
        const cleanIp = typeof body.cleanIp === 'string' ? body.cleanIp.trim() : '';
        if (!cleanIp || cleanIp.length > 128) {
          return jsonResponse({error: 'Valid Clean IP or domain is required'}, 400);
        }
        let updatedCount = 0;
        db.nodes = db.nodes.map((node) => {
          if (node.tag === 'Worker') return node;
          updatedCount += 1;
          return {...node, address: cleanIp};
        });
        appendLog(db, 'node', `Applied Clean IP "${cleanIp}" across ${updatedCount} edge nodes`);
        await saveDb(env, db);
        return jsonResponse({nodes: db.nodes, updatedCount, logs: db.logs, metrics: computeMetrics(db, env)});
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
        if (typeof body.announcementTitle === 'string') {
          db.settings.announcementTitle = body.announcementTitle.trim().slice(0, 140);
          db.settings.announcementUpdatedAt = new Date().toISOString();
        }
        if (typeof body.announcementBody === 'string') {
          db.settings.announcementBody = body.announcementBody.trim().slice(0, 2000);
          db.settings.announcementUpdatedAt = new Date().toISOString();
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
        if (newToken && !newToken.includes('...')) {
          await saveBotToken(env, newToken);
        }
        const activeToken = await getBotToken(env);
        const currentBot = db.settings.telegramBot!;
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
            : url.origin;

        if (db.settings.telegramBot.enabled && activeToken) {
          try {
            await fetch(`https://api.telegram.org/bot${activeToken}/setMyCommands`, {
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
            // Non-blocking fail-safe
          }

          if (baseUrl.startsWith('https://')) {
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
        }

        appendLog(db, 'system', 'Updated personal Telegram Bot configuration');
        await saveDb(env, db);
        return jsonResponse({settings: db.settings, webhookRegistered, logs: db.logs});
      }

      if (pathname === '/api/telegram/status' && request.method === 'GET') {
        const activeToken = await getBotToken(env);
        const enabled = Boolean(db.settings.telegramBot?.enabled);
        if (!activeToken) {
          return jsonResponse({
            configured: false,
            enabled,
            pollingActive: false,
            webhookRegistered: false,
            botUsername: '',
            firstName: '',
            webhookUrl: '',
            pendingUpdateCount: 0,
          });
        }
        try {
          const [meRes, hookRes] = await Promise.all([
            fetch(`https://api.telegram.org/bot${activeToken}/getMe`, {
              signal: AbortSignal.timeout(4500),
            }),
            fetch(`https://api.telegram.org/bot${activeToken}/getWebhookInfo`, {
              signal: AbortSignal.timeout(4500),
            }),
          ]);
          const meJson = (await meRes.json().catch(() => ({}))) as {
            result?: {username?: string; first_name?: string};
          };
          const hookJson = (await hookRes.json().catch(() => ({}))) as {
            result?: {url?: string; pending_update_count?: number; last_error_message?: string};
          };
          const webhookUrl = hookJson.result?.url || '';
          return jsonResponse({
            configured: true,
            enabled,
            pollingActive: false,
            webhookRegistered: Boolean(webhookUrl),
            botUsername: meJson.result?.username || '',
            firstName: meJson.result?.first_name || '',
            webhookUrl,
            pendingUpdateCount: hookJson.result?.pending_update_count || 0,
            error: !meRes.ok ? 'Telegram token rejected by Bot API' : hookJson.result?.last_error_message || '',
          });
        } catch {
          return jsonResponse({
            configured: true,
            enabled,
            pollingActive: false,
            webhookRegistered: Boolean(enabled),
            botUsername: '',
            firstName: '',
            webhookUrl: '',
            pendingUpdateCount: 0,
            error: 'Unable to reach Telegram API right now (Worker remains always-on)',
          });
        }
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
        const activeClients = db.clients
          .filter((c) => isClientActive(db, c).active)
          .map((c) => ({id: c.uuid, email: `${c.name}@pompnet`, level: 0}));
        return jsonResponse({
          runtime: getD1Binding(env) ? 'Cloudflare Workers + D1 SQLite' : 'Cloudflare Workers + KV',
          protocols: {vless: db.settings.enableVless, trojan: db.settings.enableTrojan},
          inbounds: [
            {
              listen: '0.0.0.0',
              port: 443,
              protocol: 'vless+trojan',
              settings: {clients: activeClients, decryption: 'none'},
              streamSettings: {network: 'ws', security: 'tls', wsSettings: {path: db.settings.wsPath}},
            },
          ],
          outbounds: [
            {
              protocol: 'freedom',
              tag: 'cloudflare-sockets',
              ...(db.settings.fragment.enabled ? {fragment: db.settings.fragment} : {}),
            },
          ],
        });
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

      if (pathname === '/api/telegram/send-menu' && request.method === 'POST') {
        const activeToken = await getBotToken(env);
        const firstChatId = (db.settings.telegramBot?.adminChatId || '')
          .split(/[\s,;]+/)
          .map((s) => s.trim())
          .filter(Boolean)[0];
        if (!activeToken || !firstChatId) {
          return jsonResponse({error: 'Configure Bot Token and Admin Chat ID first'}, 400);
        }
        const menuMarkup = buildColorfulTelegramMenu(true);
        const payload = {
          chat_id: firstChatId,
          parse_mode: 'HTML',
          text: `🎨 <b>منوی شیشه‌ای رنگی ${escapeHtml(db.settings.brandName)}</b>\nدکمه‌های زیر همیشه آنلاین هستند و از طریق Cloudflare Webhook بدون قطعی کار می‌کنند:`,
          reply_markup: menuMarkup,
        };
        try {
          let tgRes = await fetch(`https://api.telegram.org/bot${activeToken}/sendMessage`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(4500),
          });
          if (!tgRes.ok) {
            tgRes = await fetch(`https://api.telegram.org/bot${activeToken}/sendMessage`, {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({...payload, reply_markup: stripTelegramButtonStyles(menuMarkup)}),
              signal: AbortSignal.timeout(4500),
            });
          }
          if (!tgRes.ok) return jsonResponse({error: 'Telegram rejected interactive menu'}, 400);
          return jsonResponse({sent: true});
        } catch {
          return jsonResponse({error: 'Unable to contact Telegram API right now. Panel remains online.'}, 400);
        }
      }

      if (pathname === '/api/cloudflare/apply-location' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {locationCode?: unknown};
        const loc = findCloudflareLocation(typeof body.locationCode === 'string' ? body.locationCode : '');
        db.settings.proxyIp = loc.proxyIp;
        db.settings.routing = {...db.settings.routing, egressRegion: loc.countryCode};
        db.nodes = db.nodes.map((n) => (n.tag !== 'Worker' ? {...n, address: loc.cleanIp} : n));
        appendLog(db, 'node', `Switched Cloudflare Edge location to ${loc.flag} ${loc.code} (${loc.cleanIp})`);
        await saveDb(env, db);
        return jsonResponse({
          ok: true,
          location: loc,
          settings: db.settings,
          nodes: db.nodes,
          logs: db.logs,
          metrics: computeMetrics(db, env),
        });
      }

      if (pathname === '/api/deploy/cloudflare' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {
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
        try {
          const result = await deployCloudflareWorkerFromEdge({
            cfApiToken: typeof body.cfApiToken === 'string' ? body.cfApiToken.trim() : '',
            cfAccountId: typeof body.cfAccountId === 'string' && body.cfAccountId.trim() ? body.cfAccountId.trim() : undefined,
            workerName: typeof body.workerName === 'string' && body.workerName.trim() ? body.workerName.trim() : undefined,
            locationCode: typeof body.locationCode === 'string' && body.locationCode.trim() ? body.locationCode.trim() : undefined,
            adminUser: typeof body.adminUser === 'string' && body.adminUser.trim() ? body.adminUser.trim() : undefined,
            adminPass: typeof body.adminPass === 'string' && body.adminPass.trim() ? body.adminPass : undefined,
            proxyIp: typeof body.proxyIp === 'string' && body.proxyIp.trim() ? body.proxyIp.trim() : db.settings.proxyIp,
            wsPath: typeof body.wsPath === 'string' && body.wsPath.trim() ? body.wsPath.trim() : db.settings.wsPath,
            telegramBotToken: typeof body.telegramBotToken === 'string' && body.telegramBotToken.trim() ? body.telegramBotToken.trim() : undefined,
            telegramAdminId: typeof body.telegramAdminId === 'string' && body.telegramAdminId.trim() ? body.telegramAdminId.trim() : undefined,
            currentSettings: db.settings,
            currentClients: db.clients,
            currentNodes: db.nodes,
          });
          appendLog(db, 'system', `Deployed edge worker (${result.panelUrl})`);
          await saveDb(env, db);
          return jsonResponse(result);
        } catch (err) {
          return jsonResponse({error: err instanceof Error ? err.message : 'Cloudflare deployment failed'}, 400);
        }
      }

      if (pathname === '/api/deploy/single-worker' && request.method === 'GET') {
        const loc = findCloudflareLocation(db.settings.routing?.egressRegion);
        const code = buildStandaloneEdgeWorkerSource({
          brandName: db.settings.brandName,
          serverHost: db.settings.serverHost || url.hostname,
          wsPath: db.settings.wsPath,
          proxyIp: db.settings.proxyIp || loc.proxyIp,
          location: loc,
          telegramChannel: db.settings.telegramChannel,
          telegramGroup: db.settings.telegramGroup,
          telegramSupport: db.settings.telegramSupport,
          githubUrl: db.settings.githubUrl,
        });
        return jsonResponse({filename: '_worker.js', code});
      }

      if (pathname === '/api/deploy/github-mirror' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {
          ghToken?: unknown;
          repo?: unknown;
          branch?: unknown;
        };
        const ghToken = typeof body.ghToken === 'string' ? body.ghToken.trim() : '';
        if (ghToken.length < 16) {
          return jsonResponse({error: 'Valid GitHub Personal Access Token is required.'}, 400);
        }
        const repoRaw =
          typeof body.repo === 'string' && body.repo.trim()
            ? body.repo.trim()
            : db.settings.githubMirror?.repo || '';
        const repoClean = repoRaw
          .replace(/^https?:\/\/github\.com\//i, '')
          .replace(/\.git$/, '')
          .replace(/\/+$/, '');
        if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repoClean)) {
          return jsonResponse({error: 'Repository must be in "owner/repo" format.'}, 400);
        }
        const branchClean =
          (typeof body.branch === 'string' ? body.branch.trim() : db.settings.githubMirror?.branch || 'main') ||
          'main';
        if (!/^[a-zA-Z0-9._/-]{1,64}$/.test(branchClean)) {
          return jsonResponse({error: 'Invalid branch name.'}, 400);
        }

        const enabledNodes = db.nodes.filter((n) => n.enabled);
        const activeClients = db.clients.filter((c) => isClientActive(db, c).active);
        const mirrors: Array<{clientName: string; subToken: string; rawUrl: string}> = [];

        try {
          for (const client of activeClients) {
            if (!/^[a-zA-Z0-9_-]{8,64}$/.test(client.subToken)) continue;
            const uris = buildClientUris(db, client, enabledNodes, db.settings.serverHost || url.hostname);
            const payload = utf8ToBase64(uris.join('\n'));
            const filePath = `subs/${client.subToken}.txt`;
            let existingSha: string | undefined;
            const checkRes = await fetch(
              `https://api.github.com/repos/${repoClean}/contents/${filePath}?ref=${encodeURIComponent(branchClean)}`,
              {
                headers: {
                  Authorization: `Bearer ${ghToken}`,
                  Accept: 'application/vnd.github+json',
                  'User-Agent': 'Pomp-Net-Mohammad-Panel',
                },
              },
            );
            if (checkRes.ok) {
              const exJson = (await checkRes.json().catch(() => ({}))) as {sha?: string};
              existingSha = exJson.sha;
            }
            const putRes = await fetch(`https://api.github.com/repos/${repoClean}/contents/${filePath}`, {
              method: 'PUT',
              headers: {
                Authorization: `Bearer ${ghToken}`,
                Accept: 'application/vnd.github+json',
                'Content-Type': 'application/json',
                'User-Agent': 'Pomp-Net-Mohammad-Panel',
              },
              body: JSON.stringify({
                message: `mirror: sync subscription ${client.name}`,
                content: utf8ToBase64(payload),
                branch: branchClean,
                ...(existingSha ? {sha: existingSha} : {}),
              }),
            });
            if (!putRes.ok) {
              const errTxt = await putRes.text();
              return jsonResponse({error: `GitHub API error (${putRes.status}): ${errTxt.slice(0, 180)}`}, 400);
            }
            mirrors.push({
              clientName: client.name,
              subToken: client.subToken,
              rawUrl: `https://raw.githubusercontent.com/${repoClean}/${branchClean}/${filePath}`,
            });
          }

          const syncedAt = new Date().toISOString();
          db.settings.githubMirror = {repo: repoClean, branch: branchClean, lastSyncedAt: syncedAt};
          appendLog(db, 'system', `Synced ${mirrors.length} failover sub links to GitHub (${repoClean})`);
          await saveDb(env, db);
          return jsonResponse({
            repo: repoClean,
            branch: branchClean,
            syncedAt,
            mirrors,
            settings: db.settings,
          });
        } catch (err) {
          return jsonResponse({error: err instanceof Error ? err.message : 'GitHub mirror sync failed'}, 400);
        }
      }

      if (pathname === '/api/deploy/github' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {
          ghToken?: unknown;
          cfApiToken?: unknown;
          cfAccountId?: unknown;
          repoName?: unknown;
          workerName?: unknown;
          locationCode?: unknown;
          adminUser?: unknown;
          adminPass?: unknown;
          proxyIp?: unknown;
          wsPath?: unknown;
          telegramBotToken?: unknown;
          telegramAdminId?: unknown;
        };
        const ghToken = typeof body.ghToken === 'string' ? body.ghToken.trim() : '';
        const cfApiToken = typeof body.cfApiToken === 'string' ? body.cfApiToken.trim() : '';
        if (ghToken.length < 16 || cfApiToken.length < 16) {
          return jsonResponse({error: 'Both GitHub PAT and Cloudflare API Token are required.'}, 400);
        }
        try {
          // 1. Deploy live Cloudflare Worker immediately so URL, KV, and credentials work right away
          const cfResult = await deployCloudflareWorkerFromEdge({
            cfApiToken,
            cfAccountId: typeof body.cfAccountId === 'string' ? body.cfAccountId : undefined,
            workerName: typeof body.workerName === 'string' ? body.workerName : undefined,
            locationCode: typeof body.locationCode === 'string' ? body.locationCode : undefined,
            adminUser: typeof body.adminUser === 'string' ? body.adminUser : undefined,
            adminPass: typeof body.adminPass === 'string' ? body.adminPass : undefined,
            proxyIp: typeof body.proxyIp === 'string' ? body.proxyIp : db.settings.proxyIp,
            wsPath: typeof body.wsPath === 'string' ? body.wsPath : db.settings.wsPath,
            telegramBotToken: typeof body.telegramBotToken === 'string' ? body.telegramBotToken : undefined,
            telegramAdminId: typeof body.telegramAdminId === 'string' ? body.telegramAdminId : undefined,
            currentSettings: db.settings,
            currentClients: db.clients,
            currentNodes: db.nodes,
          });
          // 2. Push standalone _worker.js + wrangler.toml to user's GitHub repository for auto-sync
          const ghUserRes = await fetch('https://api.github.com/user', {
            headers: {
              Authorization: `Bearer ${ghToken}`,
              Accept: 'application/vnd.github+json',
              'User-Agent': 'Pomp-Net-Mohammad-Panel',
            },
          });
          if (!ghUserRes.ok) {
            return jsonResponse({error: 'Invalid GitHub Personal Access Token.'}, 400);
          }
          const ghUser = (await ghUserRes.json()) as {login: string};
          const owner = ghUser.login;
          const repoSlug =
            String(body.repoName || 'pomp-net-mohammad')
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9._-]/g, '-') || 'pomp-net-mohammad';
          const repoCheck = await fetch(`https://api.github.com/repos/${owner}/${repoSlug}`, {
            headers: {
              Authorization: `Bearer ${ghToken}`,
              Accept: 'application/vnd.github+json',
              'User-Agent': 'Pomp-Net-Mohammad-Panel',
            },
          });
          if (!repoCheck.ok) {
            await fetch('https://api.github.com/user/repos', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${ghToken}`,
                Accept: 'application/vnd.github+json',
                'Content-Type': 'application/json',
                'User-Agent': 'Pomp-Net-Mohammad-Panel',
              },
              body: JSON.stringify({
                name: repoSlug,
                private: true,
                auto_init: true,
                description: `${db.settings.brandName} — Cloudflare Edge Panel`,
              }),
            });
          }
          const loc = findCloudflareLocation(typeof body.locationCode === 'string' ? body.locationCode : '');
          const workerSource = buildStandaloneEdgeWorkerSource({
            brandName: db.settings.brandName,
            serverHost: new URL(cfResult.panelUrl).hostname,
            wsPath: typeof body.wsPath === 'string' && body.wsPath.trim() ? body.wsPath.trim() : db.settings.wsPath,
            proxyIp: typeof body.proxyIp === 'string' && body.proxyIp.trim() ? body.proxyIp.trim() : loc.proxyIp,
            location: loc,
            telegramChannel: db.settings.telegramChannel,
            telegramGroup: db.settings.telegramGroup,
            telegramSupport: db.settings.telegramSupport,
            githubUrl: `https://github.com/${owner}/${repoSlug}`,
          });
          const existingWorker = await fetch(
            `https://api.github.com/repos/${owner}/${repoSlug}/contents/_worker.js`,
            {
              headers: {
                Authorization: `Bearer ${ghToken}`,
                Accept: 'application/vnd.github+json',
                'User-Agent': 'Pomp-Net-Mohammad-Panel',
              },
            },
          );
          const existingSha = existingWorker.ok
            ? ((await existingWorker.json().catch(() => ({}))) as {sha?: string}).sha
            : undefined;
          await fetch(`https://api.github.com/repos/${owner}/${repoSlug}/contents/_worker.js`, {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${ghToken}`,
              Accept: 'application/vnd.github+json',
              'Content-Type': 'application/json',
              'User-Agent': 'Pomp-Net-Mohammad-Panel',
            },
            body: JSON.stringify({
              message: `deploy: push ${cfResult.workerName} edge worker`,
              content: utf8ToBase64(workerSource),
              ...(existingSha ? {sha: existingSha} : {}),
            }),
          });
          const repoUrl = `https://github.com/${owner}/${repoSlug}`;
          appendLog(db, 'system', `Deployed to Cloudflare (${cfResult.panelUrl}) & synced to GitHub (${repoUrl})`);
          await saveDb(env, db);
          return jsonResponse({
            ...cfResult,
            mode: 'github',
            githubRepoUrl: repoUrl,
            githubActionsUrl: repoUrl,
          });
        } catch (err) {
          return jsonResponse({error: err instanceof Error ? err.message : 'GitHub deploy failed'}, 400);
        }
      }

      if (pathname === '/api/panel/import' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {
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
        appendLog(db, 'system', 'Restored panel configuration from JSON backup');
        await saveDb(env, db);
        return jsonResponse({
          ok: true,
          settings: db.settings,
          clients: db.clients,
          nodes: db.nodes,
          logs: db.logs,
          metrics: computeMetrics(db, env),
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
    } catch {
      const reqUrl = (() => {
        try {
          return new URL(request.url);
        } catch {
          return null;
        }
      })();
      if (reqUrl?.pathname.startsWith('/api/') || reqUrl?.pathname === '/health') {
        return jsonResponse(
          {ok: false, error: 'Internal Worker error', code: 'WORKER_RUNTIME_ERROR'},
          500,
        );
      }
      return new Response(
        '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>POMP NET MOHAMMAD</title></head><body style="background:#03050c;color:#f8fafc;font-family:system-ui;padding:24px;text-align:center;"><h1>خطای موقت در اجرای سرور</h1><p>لطفاً چند لحظه دیگر دوباره تلاش کنید یا وضعیت /health را بررسی نمایید.</p></body></html>',
        {status: 500, headers: {'Content-Type': 'text/html; charset=utf-8'}},
      );
    }
  },

  async scheduled(_event: unknown, env: Env): Promise<void> {
    try {
      const db = await loadDb(env, env.SERVER_HOST || 'pomp-net-mohammad.workers.dev');
      const token = await getBotToken(env);
      const bot = db.settings.telegramBot;
      if (bot?.enabled && token && bot.webhookSecret && db.settings.serverHost?.includes('.')) {
        const hookUrl = `https://${db.settings.serverHost}/api/telegram/webhook/${bot.webhookSecret}`;
        await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({url: hookUrl}),
          signal: AbortSignal.timeout(4000),
        }).catch(() => {});
      }
    } catch {
      // Fail-safe keepalive never throws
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
  <title>${safeBrand} · Edge Glass Console</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #03050c;
      color: #f8fafc; min-height: 100vh; padding: 16px 12px; position: relative; overflow-x: hidden;
      text-shadow: 0 1px 1px rgba(0, 0, 0, 1), 0 0 4px rgba(0, 0, 0, 0.98), 0 0 10px rgba(0, 0, 0, 0.92);
    }
    .bg-stage { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
    .bg-art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; object-position: center; }
    #fwCanvas { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; mix-blend-mode: screen; opacity: 0.78; }
    .wrap { max-width: 780px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; position: relative; z-index: 1; }
    .card {
      background: linear-gradient(155deg, rgba(3, 6, 18, 0.36) 0%, rgba(2, 5, 14, 0.46) 100%);
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      border: 1px solid rgba(255, 255, 255, 0.42); border-radius: 14px; padding: 16px;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.52), 0 16px 40px rgba(0, 0, 0, 0.52), 0 0 24px rgba(245, 158, 11, 0.22);
    }
    .card svg { filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.9)); }
    .topbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
    .brand { display: flex; align-items: center; gap: 10px; direction: ltr; }
    .shield-box {
      width: 36px; height: 36px; border-radius: 10px; background: rgba(3, 6, 18, 0.42);
      backdrop-filter: none;
      border: 1px solid rgba(245, 158, 11, 0.75); display: flex; align-items: center; justify-content: center;
      box-shadow: 0 0 16px rgba(249, 115, 22, 0.38);
    }
    h1 {
      font-size: 16px; font-weight: 800; letter-spacing: 0.04em;
      background: linear-gradient(90deg, #ffffff, #bae6fd, #fde68a, #f97316);
      -webkit-background-clip: text; color: transparent;
    }
    .muted { font-size: 11px; color: #e0f2fe; line-height: 1.5; font-weight: 600; }
    .warn { background: rgba(120, 53, 15, 0.45); border: 1px solid rgba(251, 191, 36, 0.7); backdrop-filter: none; color: #fef3c7; border-radius: 10px; padding: 9px 12px; font-size: 11px; font-weight: 600; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; }
    label { display: block; font-size: 11px; color: #fde68a; margin-bottom: 4px; font-weight: 700; }
    input, select {
      width: 100%; padding: 8px 10px; border-radius: 9px; background: rgba(3, 6, 18, 0.45);
      backdrop-filter: none;
      border: 1px solid rgba(255, 255, 255, 0.42); color: #ffffff; font-size: 11.5px; font-family: ui-monospace, monospace;
    }
    .btn {
      padding: 7px 12px; border-radius: 9px; border: 1px solid rgba(255, 255, 255, 0.42);
      background: rgba(3, 6, 18, 0.42); backdrop-filter: none; color: #f8fafc; font-size: 11px; font-weight: 700; cursor: pointer;
    }
    .btn-primary {
      background: linear-gradient(90deg, #f59e0b, #ea580c);
      border: 1px solid rgba(253, 224, 71, 0.8); color: #fff;
      box-shadow: 0 6px 18px rgba(249, 115, 22, 0.42);
    }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 11px; border-radius: 9px; background: rgba(3, 6, 18, 0.42); backdrop-filter: none; border: 1px solid rgba(255, 255, 255, 0.38); flex-wrap: wrap; }
    .mono { font-family: ui-monospace, monospace; font-size: 11px; direction: ltr; word-break: break-all; }
    .stack { display: flex; flex-direction: column; gap: 12px; }
    .hidden { display: none !important; }
    .links { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
    .link-card { display: flex; align-items: center; justify-content: space-between; padding: 8px 11px; border-radius: 9px; background: rgba(3, 6, 18, 0.42); backdrop-filter: none; border: 1px solid rgba(56, 189, 248, 0.58); color: #f0f9ff; text-decoration: none; font-size: 11px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="bg-stage">
    <img class="bg-art" src="/assets/aistudio/file_00000000bfb88210997f12d65063ae40_110f0c26.png" alt="" referrerpolicy="no-referrer" />
  </div>
  <canvas id="fwCanvas"></canvas>
  <div class="wrap">
    <div class="card topbar">
      <div class="brand">
        <div class="shield-box">
          <svg width="26" height="26" viewBox="0 0 48 48" fill="none">
            <path d="M24 3L6 10.5V23.5C6 34.4 13.7 43.3 24 46C34.3 43.3 42 34.4 42 23.5V10.5L24 3Z" fill="#090D18" stroke="#F59E0B" stroke-width="2.6"/>
            <path d="M24.2 12C24.2 12 31.8 18.4 31.8 25.4C31.8 29.8 28.4 33.4 24 33.4C19.6 33.4 16.2 29.8 16.2 25.4C16.2 22.1 18.1 19 20.1 17C20.2 19.3 21.5 20.4 22.3 20.6C21.6 17.5 22.7 14.3 24.2 12Z" fill="#FB923C"/>
          </svg>
        </div>
        <div>
          <div style="font-size:10px;font-weight:800;letter-spacing:0.15em;text-transform:uppercase;color:#fbbf24;margin-bottom:2px;">Coded by Pomp Net Mohammad Team</div>
          <h1>${safeBrand}</h1>
          <div class="muted">Single-File Edge Panel · ${escapeHtml(storageMode)}</div>
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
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
      <p class="muted" style="margin-bottom:14px;">نام کاربری و رمز عبور خود را بسازید یا وارد شوید (پیش‌فرض: ADMIN_tanel9990).</p>
      <div id="authErr" class="warn hidden" style="margin-bottom:12px;"></div>
      <form id="authForm" class="grid">
        <div>
          <label>نام کاربری (Username)</label>
          <input id="uInput" type="text" required minlength="3" placeholder="ADMIN_tanel9990" />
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
            <p class="muted">پمپ نت محمد · VLESS + Trojan + Fragment</p>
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
      var authErr = document.getElementById('authErr');
      var authTitle = document.getElementById('authTitle');
      var authBtn = document.getElementById('authBtn');
      var clientsList = document.getElementById('clientsList');

      fetch('/api/auth/session', { credentials: 'include' }).then(function (r) {
        if (!r.ok) return null;
        return r.json();
      }).then(function (s) {
        if (s && s.authenticated && s.token) {
          token = s.token;
          loadDash();
          return;
        }
        return fetch('/api/auth/status').then(function (r) { return r.json(); }).then(function (d) {
          if (d && d.needsSetup) {
            mode = 'setup';
            authTitle.textContent = 'ساخت حساب مدیر یا ورود با رمز پیش‌فرض';
            authBtn.textContent = 'ساخت حساب و ورود به پنل';
          }
        });
      }).catch(function () {});

      function api(path, opts) {
        opts = opts || {};
        opts.credentials = 'include';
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
            password: document.getElementById('pInput').value,
            rememberMe: true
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

      signOutBtn.onclick = function () {
        api('/api/auth/logout', { method: 'POST' }).finally(function () {
          token = '';
          dashCard.classList.add('hidden');
          signOutBtn.classList.add('hidden');
          authCard.classList.remove('hidden');
        });
      };
    })();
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
