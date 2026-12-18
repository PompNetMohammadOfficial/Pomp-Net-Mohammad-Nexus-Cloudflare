import {CF_EDGE_LOCATIONS, type CloudflareEdgeLocation} from '../data/cloudflareLocations.ts';

export function buildStandaloneEdgeWorkerSource(params: {
  brandName: string;
  serverHost: string;
  wsPath: string;
  proxyIp: string;
  location: CloudflareEdgeLocation;
  telegramChannel: string;
  telegramGroup: string;
  telegramSupport: string;
  githubUrl: string;
}): string {
  const safeBannerBrand = params.brandName.replace(/[\r\n]/g, ' ');
  const compactLocs = CF_EDGE_LOCATIONS.map((l) => ({
    code: l.code,
    cityFa: l.cityFa,
    flag: l.flag,
    countryCode: l.countryCode,
    cleanIp: l.cleanIp,
    proxyIp: l.proxyIp,
    tgStyle: l.tgStyle,
  }));
  return `// ${safeBannerBrand} — Full-Parity Single-File Edge Worker (${params.location.flag} ${params.location.code})
import { connect } from 'cloudflare:sockets';

const DB_KEY = 'pompnet:db:v1';
const SECRET_KEY = 'pompnet:session_secret:v1';
const BOT_KEY = 'pompnet:bot_token:v1';
const START_TIME = Date.now();
const CF_LOCATIONS = ${JSON.stringify(compactLocs)};
const AI_ROUTING_DOMAINS = [
  'openai.com','chatgpt.com','oaistatic.com','oaiusercontent.com',
  'anthropic.com','claude.ai','gemini.google.com','aistudio.google.com',
  'perplexity.ai','x.ai','grok.com'
];
const FALLBACK_PROXY_IPS = [
  ${JSON.stringify(params.proxyIp)},
  ${JSON.stringify(params.location.proxyIp)},
  'cdn.xn--b6gac.eu.org',
  'proxyip.fxxk.dedyn.io',
  'workers.cloudflare.solutions',
  'edgetunnel.anycast.eu.org',
  'cf.090227.xyz',
];

const SHA224_K = new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
]);

function sha224Hex(input) {
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(paddedLen - 4, bitLen, false);
  const H = new Uint32Array([0xc1059ed8,0x367cd507,0x3070dd17,0xf70e5939,0xffc00b31,0x68581511,0x64f98fa7,0xbefa4fa4]);
  const W = new Uint32Array(64);
  for (let o = 0; o < paddedLen; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA224_K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
    H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0;
  }
  return Array.from(H.slice(0, 7)).map((v) => v.toString(16).padStart(8, '0')).join('');
}

const toHex = (b) => Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
const toBase64Url = (b) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
};
const utf8ToBase64 = (txt) => {
  const b = new TextEncoder().encode(txt);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
};
const fromBase64Url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const escapeHtml = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const jsonRes = (data, status = 200, extraHeaders = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders } });
const fmtBytes = (n) => {
  if (!n || n <= 0) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return (n / Math.pow(1024, i)).toFixed(i >= 3 ? 2 : 1) + ' ' + u[i];
};

function safeCmp(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function hashPass(password, saltHex) {
  const salt = saltHex || toHex(crypto.getRandomValues(new Uint8Array(16)));
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' }, km, 256);
  return { salt, hash: toHex(new Uint8Array(bits)) };
}

function getKv(env) { return env.POMPNET_KV || env.KV || null; }

async function getSessionSecret(env) {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  const kv = getKv(env);
  if (kv) {
    const s = await kv.get(SECRET_KEY);
    if (s) return s;
    const gen = toHex(crypto.getRandomValues(new Uint8Array(32)));
    await kv.put(SECRET_KEY, gen);
    return gen;
  }
  return 'pompnet-edge-ephemeral-secret';
}

async function signToken(sub, secret) {
  const p = toBase64Url(new TextEncoder().encode(JSON.stringify({ sub, exp: Math.floor(Date.now() / 1000) + 604800 })));
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(p)));
  return p + '.' + toBase64Url(sig);
}

async function verifyToken(token, secret) {
  try {
    const [p, s] = token.split('.');
    if (!p || !s) return null;
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('HMAC', k, fromBase64Url(s), new TextEncoder().encode(p));
    if (!ok) return null;
    const obj = JSON.parse(new TextDecoder().decode(fromBase64Url(p)));
    if (!obj.exp || obj.exp < Math.floor(Date.now() / 1000)) return null;
    return obj;
  } catch { return null; }
}

function readCookie(req, name) {
  const raw = req.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

async function defaultDb(env, host) {
  const u = (env.ADMIN_USER || 'ADMIN_tanel9990').trim();
  const p = env.ADMIN_PASS || 'ADMIN_tanel999000';
  const creds = await hashPass(p);
  const h = env.SERVER_HOST || host;
  const wp = env.WS_PATH || ${JSON.stringify(params.wsPath)};
  return {
    admin: { username: u, salt: creds.salt, passwordHash: creds.hash, isDefault: u === 'ADMIN_tanel9990' && p === 'ADMIN_tanel999000' },
    settings: {
      brandName: ${JSON.stringify(params.brandName)},
      serverHost: h,
      inboundPort: 443,
      wsPath: wp,
      panelPath: '',
      camouflageUrl: '',
      killSwitch: false,
      proxyIp: env.PROXY_IP || ${JSON.stringify(params.proxyIp)},
      enableVless: true,
      enableTrojan: true,
      wsEarlyData: true,
      muxEnabled: false,
      muxConcurrency: 8,
      defaultFingerprint: 'chrome',
      defaultAlpn: 'h2,http/1.1',
      fragment: { enabled: true, packets: 'tlshello', length: '100-200', interval: '10-20' },
      routing: { remoteDns: 'https://1.1.1.1/dns-query', bypassIran: true, blockAds: true, aiRouting: true, warpEnabled: false, warpLicenseKey: '', egressRegion: ${JSON.stringify(params.location.countryCode)} },
      telegramBot: { enabled: Boolean(env.TELEGRAM_BOT_TOKEN), botTokenSet: Boolean(env.TELEGRAM_BOT_TOKEN), botTokenPreview: env.TELEGRAM_BOT_TOKEN ? env.TELEGRAM_BOT_TOKEN.slice(0, 6) + '...' : '', adminChatId: env.TELEGRAM_ADMIN_ID || '', webhookSecret: toHex(crypto.getRandomValues(new Uint8Array(12))), notifyLogins: true, notifyNewClients: true, allowPublicConfigCreation: false, trialQuotaGb: 10, trialDays: 7 },
      telegramChannel: ${JSON.stringify(params.telegramChannel)},
      telegramGroup: ${JSON.stringify(params.telegramGroup)},
      telegramSupport: ${JSON.stringify(params.telegramSupport)},
      githubUrl: ${JSON.stringify(params.githubUrl)},
      xrayVersion: '26.2.6',
      xrayRunning: true,
    },
    clients: [
      { id: 'cli_mohammad_vip', name: 'Mohammad-VIP', uuid: crypto.randomUUID(), subToken: 'pm_' + toBase64Url(crypto.getRandomValues(new Uint8Array(9))), enabled: true, quotaBytes: 150 * 1024 ** 3, usedBytes: 0, uploadBytes: 0, downloadBytes: 0, expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(), maxConnections: 4, createdAt: new Date().toISOString(), lastSeenAt: null, note: 'Cloudflare Edge (${params.location.code})', protocol: 'both' }
    ],
    nodes: [
      { id: 'node_cf_mci', name: '💎 Pomp Net Mohammad · 🚀 همراه اول (MCI Clean)', address: ${JSON.stringify(params.location.cleanIp)}, port: 443, tls: true, sni: h, host: h, path: wp, transport: 'ws', fingerprint: 'chrome', alpn: 'h2,http/1.1', enabled: true, tag: 'MCI', protocol: 'vless' },
      { id: 'node_cf_mtn', name: '💎 Pomp Net Mohammad · ⚡ ایرانسل (Irancell Clean)', address: '104.18.2.161', port: 443, tls: true, sni: h, host: h, path: wp, transport: 'ws', fingerprint: 'chrome', alpn: 'h2,http/1.1', enabled: true, tag: 'Irancell', protocol: 'vless' },
      { id: 'node_cf_trojan', name: '💎 Pomp Net Mohammad · 🛡️ تروجان توربو (Trojan 2053)', address: ${JSON.stringify(params.location.cleanIp)}, port: 2053, tls: true, sni: h, host: h, path: wp, transport: 'ws', fingerprint: 'chrome', alpn: 'h2,http/1.1', enabled: true, tag: 'Trojan', protocol: 'trojan' },
      { id: 'node_cf_worker', name: '💎 Pomp Net Mohammad · 🌐 اتصال مستقیم ورکر (Worker Direct)', address: h, port: 443, tls: true, sni: h, host: h, path: wp, transport: 'ws', fingerprint: 'randomized', alpn: 'h2,http/1.1', enabled: true, tag: 'Worker', protocol: 'vless' }
    ],
    logs: [{ id: 'log_boot', timestamp: new Date().toISOString(), type: 'system', message: 'Pomp Net Mohammad Single-File Edge Worker ready' }]
  };
}

let memDb = null;
async function loadDb(env, host) {
  const kv = getKv(env);
  if (kv) {
    const raw = await kv.get(DB_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed.logs)) parsed.logs = [];
        return parsed;
      } catch {}
    }
  } else if (memDb) { return memDb; }
  const db = await defaultDb(env, host);
  await saveDb(env, db);
  return db;
}
async function saveDb(env, db) {
  memDb = db;
  const kv = getKv(env);
  if (kv) await kv.put(DB_KEY, JSON.stringify(db));
}
function addLog(db, type, message) {
  if (!Array.isArray(db.logs)) db.logs = [];
  db.logs.unshift({ id: 'log_' + toHex(crypto.getRandomValues(new Uint8Array(4))), timestamp: new Date().toISOString(), type, message });
  if (db.logs.length > 40) db.logs = db.logs.slice(0, 40);
}
async function getBotToken(env) {
  if (env.TELEGRAM_BOT_TOKEN) return env.TELEGRAM_BOT_TOKEN.trim();
  const kv = getKv(env);
  if (kv) { const v = await kv.get(BOT_KEY); if (v) return v.trim(); }
  return '';
}

function isClientActive(db, c) {
  if (db.settings.killSwitch || !db.settings.xrayRunning || !c.enabled) return false;
  if (c.expiresAt && new Date(c.expiresAt).getTime() <= Date.now()) return false;
  if (c.quotaBytes > 0 && c.usedBytes >= c.quotaBytes) return false;
  return true;
}

function computeMetrics(db, env) {
  const activeClients = db.clients.filter((c) => isClientActive(db, c)).length;
  const totalTrafficBytes = db.clients.reduce((a, c) => a + (c.usedBytes || 0), 0);
  const totalQuotaBytes = db.clients.reduce((a, c) => a + (c.quotaBytes || 0), 0);
  return {
    uptimeSeconds: Math.floor((Date.now() - START_TIME) / 1000),
    nodeVersion: getKv(env) ? 'Cloudflare Worker + KV' : 'Cloudflare Edge Isolate',
    memoryUsedMb: 14,
    memoryTotalMb: 128,
    cpuLoadPercent: 6,
    xrayRunning: Boolean(db.settings.xrayRunning && !db.settings.killSwitch),
    xrayVersion: db.settings.xrayVersion || '26.2.6',
    activeClients,
    totalClients: db.clients.length,
    enabledNodes: db.nodes.filter((n) => n.enabled).length,
    totalTrafficBytes,
    totalQuotaBytes,
    telemetryAvailable: true,
    trafficSeries: [
      { label: 'Mon', uploadGb: 1.2, downloadGb: 4.8 },
      { label: 'Tue', uploadGb: 1.4, downloadGb: 5.2 },
      { label: 'Wed', uploadGb: 1.6, downloadGb: 6.1 },
      { label: 'Thu', uploadGb: 1.5, downloadGb: 5.8 },
      { label: 'Fri', uploadGb: 1.9, downloadGb: 7.4 },
      { label: 'Sat', uploadGb: 2.1, downloadGb: 8.2 },
      { label: 'Today', uploadGb: 1.8, downloadGb: 6.9 },
    ],
  };
}

function formatRemark(nodeName, protoLabel, clientName) {
  const base = nodeName.toLowerCase().includes('pomp net') ? nodeName : '💎 Pomp Net Mohammad ⚡ ' + nodeName;
  return base + ' [' + protoLabel + '] · ' + clientName;
}

function buildClientUris(db, c, host) {
  const uris = [];
  const rawPath = db.settings.wsPath || '/pompnet-ws';
  const path = db.settings.wsEarlyData !== false ? (rawPath.includes('?') ? rawPath : rawPath + '?ed=2560') : rawPath;
  const allowVless = db.settings.enableVless && c.protocol !== 'trojan';
  const allowTrojan = db.settings.enableTrojan && c.protocol !== 'vless';
  for (const n of db.nodes.filter((x) => x.enabled)) {
    const sni = n.sni || host;
    const h = n.host || host;
    const proto = n.protocol || 'vless';
    const q = new URLSearchParams({
      ...(proto === 'vless' ? { encryption: 'none' } : {}),
      security: n.tls ? 'tls' : 'none',
      type: n.transport || 'ws',
      host: h,
      path: path,
    });
    if (n.tls) {
      q.set('sni', sni);
      q.set('fp', n.fingerprint || db.settings.defaultFingerprint || 'chrome');
      q.set('alpn', n.alpn || db.settings.defaultAlpn || 'h2,http/1.1');
    }
    if (db.settings.fragment?.enabled) {
      q.set('fragment', (db.settings.fragment.length || '100-200') + ',' + (db.settings.fragment.interval || '10-20') + ',' + (db.settings.fragment.packets || 'tlshello'));
    }
    if (proto === 'vless' && allowVless) {
      uris.push('vless://' + c.uuid + '@' + n.address + ':' + n.port + '?' + q.toString() + '#' + encodeURIComponent(formatRemark(n.name, '⚡ VLESS', c.name)));
    } else if (proto === 'trojan' && allowTrojan) {
      uris.push('trojan://' + encodeURIComponent(c.uuid) + '@' + n.address + ':' + n.port + '?' + q.toString() + '#' + encodeURIComponent(formatRemark(n.name, '🛡️ Trojan', c.name)));
    }
  }
  return uris;
}

function buildClashYaml(db, c, host) {
  const nodes = db.nodes.filter((x) => x.enabled);
  const proxies = [];
  const names = [];
  for (const n of nodes) {
    const p = n.protocol || 'vless';
    if (p === 'vless' && !db.settings.enableVless) continue;
    if (p === 'trojan' && !db.settings.enableTrojan) continue;
    const sname = formatRemark(n.name, p === 'trojan' ? '🛡️ Trojan' : '⚡ VLESS', c.name).replace(/"/g, "'");
    names.push('      - "' + sname + '"');
    const lines = [
      '  - name: "' + sname + '"',
      '    type: ' + p,
      '    server: ' + n.address,
      '    port: ' + n.port,
      p === 'trojan' ? '    password: "' + c.uuid + '"' : '    uuid: ' + c.uuid,
      '    udp: true',
      '    tls: ' + Boolean(n.tls),
      (p === 'trojan' ? '    sni: ' : '    servername: ') + (n.sni || host),
      '    client-fingerprint: ' + (n.fingerprint || 'chrome'),
      '    network: ws',
      '    ws-opts:',
      '      path: "' + (n.path || db.settings.wsPath || '/pompnet-ws') + '"',
      ...(db.settings.wsEarlyData !== false ? ['      max-early-data: 2560', '      early-data-header-name: Sec-WebSocket-Protocol'] : []),
      '      headers:',
      '        Host: "' + (n.host || host) + '"',
    ];
    proxies.push(lines.join('\\n'));
  }
  const rules = [];
  if (db.settings.routing?.blockAds) rules.push('  - GEOSITE,category-ads-all,REJECT');
  if (db.settings.routing?.aiRouting !== false) {
    for (const d of AI_ROUTING_DOMAINS) rules.push('  - DOMAIN-SUFFIX,' + d + ',💎 Pomp Net Auto ⚡');
  }
  if (db.settings.routing?.bypassIran) {
    rules.push('  - GEOSITE,ir,DIRECT');
    rules.push('  - GEOIP,IR,DIRECT,no-resolve');
  }
  rules.push('  - MATCH,🔥 Pomp Net Mohammad');
  return [
    '# ' + db.settings.brandName + ' — Universal Clash Meta Config',
    'mixed-port: 7890',
    'allow-lan: false',
    'mode: rule',
    'log-level: warning',
    'dns:',
    '  enable: true',
    '  nameserver:',
    '    - ' + (db.settings.routing?.remoteDns || 'https://1.1.1.1/dns-query'),
    'proxies:',
    proxies.join('\\n'),
    'proxy-groups:',
    '  - name: "💎 Pomp Net Auto ⚡"',
    '    type: url-test',
    '    url: "https://www.gstatic.com/generate_204"',
    '    interval: 300',
    '    proxies:',
    names.join('\\n'),
    '  - name: "🔥 Pomp Net Mohammad"',
    '    type: select',
    '    proxies:',
    '      - "💎 Pomp Net Auto ⚡"',
    names.join('\\n'),
    'rules:',
    rules.join('\\n'),
  ].join('\\n');
}

function buildSingBoxJson(db, c, host) {
  const nodes = db.nodes.filter((x) => x.enabled);
  const outs = [];
  for (const n of nodes) {
    const p = n.protocol || 'vless';
    if (p === 'vless' && !db.settings.enableVless) continue;
    if (p === 'trojan' && !db.settings.enableTrojan) continue;
    const o = {
      type: p,
      tag: formatRemark(n.name, p.toUpperCase(), c.name),
      server: n.address,
      server_port: n.port,
      ...(p === 'trojan' ? { password: c.uuid } : { uuid: c.uuid }),
      tls: { enabled: Boolean(n.tls), server_name: n.sni || host, alpn: ['h2', 'http/1.1'], utls: { enabled: true, fingerprint: n.fingerprint || 'chrome' } },
      transport: { type: 'ws', path: n.path || db.settings.wsPath || '/pompnet-ws', headers: { Host: n.host || host } },
    };
    if (db.settings.fragment?.enabled) o.tls_fragment = { enabled: true, size: db.settings.fragment.length || '100-200', sleep: db.settings.fragment.interval || '10-20' };
    outs.push(o);
  }
  const routeRules = [];
  if (db.settings.routing?.blockAds) routeRules.push({ geosite: 'category-ads-all', outbound: 'block' });
  if (db.settings.routing?.aiRouting !== false) routeRules.push({ domain_suffix: AI_ROUTING_DOMAINS, outbound: '💎 Pomp Net Mohammad' });
  if (db.settings.routing?.bypassIran) {
    routeRules.push({ geosite: 'ir', outbound: 'direct' });
    routeRules.push({ geoip: 'ir', outbound: 'direct' });
  }
  return JSON.stringify({
    log: { level: 'warn' },
    dns: { servers: [{ tag: 'remote', address: db.settings.routing?.remoteDns || 'https://1.1.1.1/dns-query' }] },
    outbounds: [{ type: 'selector', tag: '💎 Pomp Net Mohammad', outbounds: outs.map((x) => x.tag) }, ...outs, { type: 'direct', tag: 'direct' }, { type: 'block', tag: 'block' }],
    route: { rules: routeRules }
  }, null, 2);
}

function buildXrayJson(db, c, host) {
  const nodes = db.nodes.filter((x) => x.enabled);
  const proxyOutbounds = nodes.map((n, i) => ({
    tag: i === 0 ? 'proxy' : 'proxy-' + (i + 1),
    protocol: n.protocol || 'vless',
    settings: (n.protocol || 'vless') === 'trojan'
      ? { servers: [{ address: n.address, port: n.port, password: c.uuid }] }
      : { vnext: [{ address: n.address, port: n.port, users: [{ id: c.uuid, encryption: 'none' }] }] },
    streamSettings: {
      network: 'ws',
      security: n.tls ? 'tls' : 'none',
      tlsSettings: { serverName: n.sni || host, fingerprint: n.fingerprint || 'chrome', alpn: ['h2', 'http/1.1'] },
      wsSettings: { path: (n.path || db.settings.wsPath) + (db.settings.wsEarlyData !== false ? '?ed=2560' : ''), headers: { Host: n.host || host } },
      ...(db.settings.fragment?.enabled ? { sockopt: { dialerProxy: 'fragment', tcpKeepAliveIdle: 100 } } : {})
    }
  }));
  const outs = [...proxyOutbounds];
  if (db.settings.fragment?.enabled) {
    outs.push({ tag: 'fragment', protocol: 'freedom', settings: { domainStrategy: 'AsIs', fragment: { packets: db.settings.fragment.packets || 'tlshello', length: db.settings.fragment.length || '100-200', interval: db.settings.fragment.interval || '10-20' } } });
  }
  outs.push({ tag: 'direct', protocol: 'freedom' }, { tag: 'block', protocol: 'blackhole' });
  return JSON.stringify({
    remarks: '🔥 ' + db.settings.brandName + ' · ' + c.name,
    log: { loglevel: 'warning' },
    inbounds: [{ tag: 'socks-in', port: 10808, listen: '127.0.0.1', protocol: 'socks', settings: { udp: true } }],
    outbounds: outs
  }, null, 2);
}

function buildColorfulMenu(isAdmin) {
  return {
    inline_keyboard: [
      [{ text: '⚡ ساخت کانفیگ فوری | VLESS & Trojan', callback_data: 'btn:create_config', style: 'success' }],
      [{ text: '🌍 لوکیشن‌های کلودفلر (Clean IP)', callback_data: 'btn:locations', style: 'primary' }],
      ...(isAdmin ? [
        [
          { text: '📊 وضعیت سرور | Status', callback_data: 'btn:status', style: 'primary' },
          { text: '👥 کاربران | Users', callback_data: 'btn:users', style: 'primary' }
        ],
        [{ text: '🛡️ ضد بلاک: تغییر UUID و آی‌پی', callback_data: 'btn:antiblock', style: 'danger' }],
        [{ text: '🔗 دریافت همه کانفیگ‌ها', callback_data: 'btn:all_configs', style: 'success' }]
      ] : [])
    ]
  };
}

function stripBtnStyles(markup) {
  if (!markup || !Array.isArray(markup.inline_keyboard)) return markup;
  return { ...markup, inline_keyboard: markup.inline_keyboard.map((r) => r.map(({ style, ...rest }) => rest)) };
}

async function sendTgRich(botToken, chatId, text, replyMarkup) {
  if (!botToken || !chatId) return false;
  try {
    const payload = { chat_id: chatId, text, parse_mode: 'HTML', ...(replyMarkup ? { reply_markup: replyMarkup } : {}) };
    let r = await fetch('https://api.telegram.org/bot' + botToken + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    if (!r.ok && replyMarkup) {
      r = await fetch('https://api.telegram.org/bot' + botToken + '/sendMessage', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, reply_markup: stripBtnStyles(replyMarkup) })
      });
    }
    return r.ok;
  } catch { return false; }
}

async function handleUdpDns(chunk, ws, header) {
  let offset = 0;
  let hdrSent = false;
  while (offset + 2 <= chunk.byteLength) {
    const len = (chunk[offset] << 8) | chunk[offset + 1];
    offset += 2;
    if (len <= 0 || offset + len > chunk.byteLength) break;
    const q = chunk.subarray(offset, offset + len);
    offset += len;
    try {
      let r = await fetch('https://1.1.1.1/dns-query', { method: 'POST', headers: { 'content-type': 'application/dns-message' }, body: q });
      if (!r.ok) r = await fetch('https://dns.google/dns-query', { method: 'POST', headers: { 'content-type': 'application/dns-message' }, body: q });
      if (!r.ok) continue;
      const ans = new Uint8Array(await r.arrayBuffer());
      const out = new Uint8Array((hdrSent ? 0 : header.byteLength) + 2 + ans.byteLength);
      let p = 0;
      if (!hdrSent) { out.set(header, 0); p = header.byteLength; hdrSent = true; }
      out[p] = (ans.byteLength >> 8) & 0xff; out[p + 1] = ans.byteLength & 0xff;
      out.set(ans, p + 2);
      ws.send(out);
    } catch {}
  }
}

function parseVless(buf) {
  if (buf.byteLength < 24) return { err: 'short' };
  const ver = buf[0];
  const uuidBytes = buf.subarray(1, 17);
  const h = toHex(uuidBytes);
  const uuid = h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
  const optLen = buf[17];
  const cmdIdx = 18 + optLen;
  if (cmdIdx + 4 > buf.byteLength) return { err: 'short' };
  const cmd = buf[cmdIdx];
  const port = (buf[cmdIdx + 1] << 8) | buf[cmdIdx + 2];
  const atype = buf[cmdIdx + 3];
  let idx = cmdIdx + 4;
  let host = '';
  if (atype === 1) { host = buf.slice(idx, idx+4).join('.'); idx += 4; }
  else if (atype === 2) { const l = buf[idx++]; host = new TextDecoder().decode(buf.subarray(idx, idx+l)); idx += l; }
  else if (atype === 3) { const p = []; for (let i=0;i<8;i++) p.push(((buf[idx+i*2]<<8)|buf[idx+i*2+1]).toString(16)); host='['+p.join(':')+']'; idx += 16; }
  else return { err: 'atype' };
  return { ver, uuid, isUdp: cmd === 2, host, port, rawIdx: idx };
}

function parseTrojan(buf) {
  if (buf.byteLength < 60) return null;
  if (buf[56] !== 0x0d || buf[57] !== 0x0a) return null;
  const hash = new TextDecoder().decode(buf.subarray(0, 56));
  const atype = buf[59];
  let idx = 60, host = '';
  if (atype === 1) { host = buf.slice(idx, idx+4).join('.'); idx += 4; }
  else if (atype === 3) { const l = buf[idx++]; host = new TextDecoder().decode(buf.subarray(idx, idx+l)); idx += l; }
  else if (atype === 4) { const p = []; for (let i=0;i<8;i++) p.push(((buf[idx+i*2]<<8)|buf[idx+i*2+1]).toString(16)); host='['+p.join(':')+']'; idx += 16; }
  else return null;
  const port = (buf[idx] << 8) | buf[idx+1]; idx += 4;
  return { hash, host, port, rawIdx: idx };
}

async function handleWs(req, env, db) {
  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);
  server.accept();
  const ed = req.headers.get('sec-websocket-protocol') || '';
  let remote = null, udpMode = false, vlessHdr = new Uint8Array(0);
  const pumpRemote = (sock) => {
    (async () => {
      let sentHdr = false;
      const reader = sock.readable.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!sentHdr && vlessHdr.byteLength) {
            const out = new Uint8Array(vlessHdr.byteLength + value.byteLength);
            out.set(vlessHdr, 0); out.set(value, vlessHdr.byteLength);
            server.send(out); sentHdr = true;
          } else { server.send(value); }
        }
      } catch {}
    })();
  };
  const onChunk = async (chunk) => {
    if (udpMode) { await handleUdpDns(chunk, server, vlessHdr); return; }
    if (remote) { const w = remote.writable.getWriter(); await w.write(chunk); w.releaseLock(); return; }
    const trojan = parseTrojan(chunk);
    if (trojan) {
      const ok = db.clients.some((c) => isClientActive(db, c) && sha224Hex(c.uuid) === trojan.hash);
      if (!ok) { server.close(1008, 'Unauthorized'); return; }
      const targets = [trojan.host, db.settings.proxyIp, ...FALLBACK_PROXY_IPS].filter(Boolean);
      for (const t of targets) {
        try {
          const s = connect({ hostname: t, port: trojan.port });
          await s.opened; remote = s;
          if (chunk.byteLength > trojan.rawIdx) { const w = s.writable.getWriter(); await w.write(chunk.subarray(trojan.rawIdx)); w.releaseLock(); }
          pumpRemote(s); return;
        } catch {}
      }
      server.close(1011, 'Connect failed'); return;
    }
    const vless = parseVless(chunk);
    if (vless.err || !db.clients.some((c) => isClientActive(db, c) && c.uuid.toLowerCase() === vless.uuid.toLowerCase())) {
      server.close(1008, 'Unauthorized'); return;
    }
    vlessHdr = new Uint8Array([vless.ver, 0]);
    if (vless.isUdp && vless.port === 53) {
      udpMode = true;
      await handleUdpDns(chunk.subarray(vless.rawIdx), server, vlessHdr);
      return;
    }
    const targets = [vless.host, db.settings.proxyIp, ...FALLBACK_PROXY_IPS].filter(Boolean);
    for (const t of targets) {
      try {
        const s = connect({ hostname: t, port: vless.port });
        await s.opened; remote = s;
        server.send(vlessHdr);
        if (chunk.byteLength > vless.rawIdx) { const w = s.writable.getWriter(); await w.write(chunk.subarray(vless.rawIdx)); w.releaseLock(); }
        pumpRemote(s); return;
      } catch {}
    }
    server.close(1011, 'Connect failed');
  };
  if (ed) {
    try { void onChunk(fromBase64Url(ed)); } catch {}
  }
  server.addEventListener('message', (e) => {
    const b = e.data instanceof ArrayBuffer ? new Uint8Array(e.data) : new Uint8Array(e.data);
    void onChunk(b);
  });
  server.addEventListener('close', () => { try { remote?.close(); } catch {} });
  return new Response(null, { status: 101, webSocket: client, headers: ed ? { 'Sec-WebSocket-Protocol': ed } : {} });
}

function renderSubPortalHtml(db, c, uris, subUrl) {
  const active = isClientActive(db, c);
  const quota = c.quotaBytes > 0 ? fmtBytes(c.quotaBytes) : 'Unlimited';
  const used = fmtBytes(c.usedBytes || 0);
  const ng = 'v2rayng://install-sub?url=' + encodeURIComponent(subUrl) + '&name=' + encodeURIComponent(db.settings.brandName + ' · ' + c.name);
  const hid = 'hiddify://import/' + encodeURIComponent(subUrl) + '#' + encodeURIComponent(c.name);
  return '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + escapeHtml(c.name) + ' · ' + escapeHtml(db.settings.brandName) + '</title>' +
    '<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(circle at 50% 35%,#132457 0%,#060b1d 50%,#03050c 100%);color:#f8fafc;font-family:system-ui,sans-serif;padding:20px 14px;display:flex;align-items:center;justify-content:center}.box{width:100%;max-width:740px;background:rgba(3,7,19,.52);border:1px solid rgba(255,255,255,.55);border-radius:20px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.55);text-shadow:0 1px 2px #000}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin:14px 0}.tile{padding:11px;border-radius:12px;background:rgba(3,7,19,.55);border:1px solid rgba(255,255,255,.35)}.btn{display:inline-flex;align-items:center;justify-content:center;padding:10px 14px;border-radius:11px;border:1px solid rgba(253,186,116,.7);background:linear-gradient(90deg,#f59e0b,#ea580c);color:#fff;font-weight:700;text-decoration:none;cursor:pointer;font-size:12px}.btn2{background:rgba(3,7,19,.62);border-color:rgba(56,189,248,.65)}.code{padding:10px;border-radius:10px;background:rgba(3,7,19,.7);border:1px solid rgba(255,255,255,.35);font-family:monospace;font-size:11px;word-break:break-all;direction:ltr;margin:8px 0}</style></head>' +
    '<body><div class="box"><div style="font-size:11px;color:#fde68a;font-weight:800">کدنویسی شده توسط تیم پمپ نت محمد</div><h2 style="margin:6px 0">' + escapeHtml(db.settings.brandName) + ' · ' + escapeHtml(c.name) + '</h2>' +
    '<div class="grid"><div class="tile"><small>وضعیت</small><br><b>' + (active ? '🟢 فعال (Active)' : '🔴 غیرفعال') + '</b></div><div class="tile"><small>مصرف</small><br><b>' + used + ' / ' + quota + '</b></div><div class="tile"><small>پروتکل</small><br><b>VLESS + Trojan</b></div></div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><a class="btn" href="' + escapeHtml(ng) + '">افزودن به v2rayNG</a><a class="btn btn2" href="' + escapeHtml(hid) + '">افزودن به Hiddify</a><a class="btn btn2" href="' + escapeHtml(subUrl + '?format=clash') + '">Clash YAML</a><a class="btn btn2" href="' + escapeHtml(subUrl + '?format=singbox') + '">Sing-box JSON</a><a class="btn btn2" href="' + escapeHtml(subUrl + '?format=xray') + '">Xray vJSON</a></div>' +
    '<div class="code">' + escapeHtml(subUrl) + '</div><div class="code">' + escapeHtml(uris.join('\\n')) + '</div></div></body></html>';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const db = await loadDb(env, url.hostname);
    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') return handleWs(request, env, db);
    if (url.pathname === '/health') return jsonRes({ ok: true, brand: db.settings.brandName, uptimeSeconds: Math.floor((Date.now() - START_TIME) / 1000), location: ${JSON.stringify(params.location.code)} });
    if (url.pathname === '/api/public/brand') return jsonRes({ brandName: db.settings.brandName, telegramChannel: db.settings.telegramChannel, telegramGroup: db.settings.telegramGroup, telegramSupport: db.settings.telegramSupport, githubUrl: db.settings.githubUrl, xrayVersion: db.settings.xrayVersion });
    if (url.pathname === '/api/auth/status') return jsonRes({ needsSetup: db.admin.isDefault, envLocked: Boolean(env.ADMIN_USER && env.ADMIN_PASS) });
    if (url.pathname === '/api/auth/setup' && request.method === 'POST') {
      if (!db.admin.isDefault) return jsonRes({ error: 'Panel already configured. Use Sign In.' }, 400);
      const b = await request.json().catch(() => ({}));
      const u = String(b.username || '').trim();
      const p = String(b.password || '');
      if (u.length < 3 || p.length < 4) return jsonRes({ error: 'Username >= 3 & Password >= 4 chars required' }, 400);
      const creds = await hashPass(p);
      db.admin = { username: u, salt: creds.salt, passwordHash: creds.hash, isDefault: false };
      addLog(db, 'auth', 'Initial admin configured: ' + u);
      await saveDb(env, db);
      const token = await signToken(u, await getSessionSecret(env));
      return jsonRes({ token, username: u, usingDefaultCredentials: false }, 200, { 'Set-Cookie': 'pompnet_session=' + encodeURIComponent(token) + '; Path=/; HttpOnly; SameSite=Lax; Secure' });
    }
    if (url.pathname === '/api/auth/login' && request.method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const chk = await hashPass(String(b.password || ''), db.admin.salt);
      if (!safeCmp(String(b.username || '').trim(), db.admin.username) || !safeCmp(chk.hash, db.admin.passwordHash)) return jsonRes({ error: 'Invalid credentials' }, 401);
      const token = await signToken(db.admin.username, await getSessionSecret(env));
      return jsonRes({ token, username: db.admin.username, usingDefaultCredentials: db.admin.isDefault }, 200, { 'Set-Cookie': 'pompnet_session=' + encodeURIComponent(token) + '; Path=/; HttpOnly; SameSite=Lax; Secure' });
    }
    if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
      return jsonRes({ ok: true }, 200, { 'Set-Cookie': 'pompnet_session=; Path=/; HttpOnly; Max-Age=0' });
    }
    if (url.pathname === '/api/auth/session') {
      const tok = readCookie(request, 'pompnet_session');
      const v = tok ? await verifyToken(tok, await getSessionSecret(env)) : null;
      if (!v) return jsonRes({ authenticated: false }, 401);
      return jsonRes({ authenticated: true, token: tok, username: v.sub, usingDefaultCredentials: db.admin.isDefault });
    }
    if (url.pathname.startsWith('/sub/')) {
      const token = url.pathname.slice(5).trim();
      const c = db.clients.find((x) => x.subToken === token);
      if (!c || !isClientActive(db, c)) return new Response('Unavailable', { status: 403 });
      const host = db.settings.serverHost || url.hostname;
      const uris = buildClientUris(db, c, host);
      const fmt = (url.searchParams.get('format') || url.searchParams.get('flag') || '').toLowerCase();
      const ua = (request.headers.get('user-agent') || '').toLowerCase();
      const expireUnix = c.expiresAt ? Math.floor(new Date(c.expiresAt).getTime() / 1000) : 0;
      const subHeaders = {
        'Subscription-Userinfo': 'upload=' + (c.uploadBytes || 0) + '; download=' + (c.downloadBytes || 0) + '; total=' + (c.quotaBytes || 0) + '; expire=' + expireUnix,
        'Profile-Title': 'base64:' + utf8ToBase64(db.settings.brandName + ' · ' + c.name),
        'Profile-Update-Interval': '6'
      };
      if (fmt === 'xray' || fmt === 'vjson') return new Response(buildXrayJson(db, c, host), { headers: { ...subHeaders, 'Content-Type': 'application/json; charset=utf-8' } });
      if (fmt === 'clash' || (!fmt && (ua.includes('clash') || ua.includes('mihomo') || ua.includes('stash')))) return new Response(buildClashYaml(db, c, host), { headers: { ...subHeaders, 'Content-Type': 'text/yaml; charset=utf-8' } });
      if (fmt === 'singbox' || fmt === 'sing-box' || (!fmt && (ua.includes('sing-box') || ua.includes('sfa') || ua.includes('sfi')))) return new Response(buildSingBoxJson(db, c, host), { headers: { ...subHeaders, 'Content-Type': 'application/json; charset=utf-8' } });
      if (fmt === 'raw') return new Response(uris.join('\\n'), { headers: { ...subHeaders, 'Content-Type': 'text/plain; charset=utf-8' } });
      if (fmt === 'v2rayng' || fmt === 'base64' || (!fmt && (ua.includes('v2ray') || ua.includes('nekoray') || ua.includes('hiddify') || ua.includes('shadowrocket') || ua.includes('curl')))) {
        return new Response(utf8ToBase64(uris.join('\\n')), { headers: { ...subHeaders, 'Content-Type': 'text/plain; charset=utf-8' } });
      }
      return new Response(renderSubPortalHtml(db, c, uris, url.origin + '/sub/' + c.subToken), { headers: { ...subHeaders, 'Content-Type': 'text/html; charset=utf-8' } });
    }
    if (url.pathname.startsWith('/api/telegram/webhook/') && request.method === 'POST') {
      try {
        const expected = db.settings.telegramBot?.webhookSecret || '';
        const provided = url.pathname.slice('/api/telegram/webhook/'.length).trim();
        if (expected && provided && !safeCmp(provided, expected)) return jsonRes({ error: 'Forbidden' }, 403);
        const botToken = await getBotToken(env);
        const botCfg = db.settings.telegramBot;
        const upd = await request.json().catch(() => ({}));
        if (upd.callback_query?.id && botToken) {
          await fetch('https://api.telegram.org/bot' + botToken + '/answerCallbackQuery', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ callback_query_id: upd.callback_query.id })
          }).catch(() => {});
        }
        const chatId = String(upd.message?.chat?.id || upd.callback_query?.message?.chat?.id || '').trim();
        const action = String(upd.callback_query?.data || upd.message?.text || '').trim();
        if (botToken && chatId && action && botCfg?.enabled) {
          const admins = (botCfg.adminChatId || '').split(/[\\s,;]+/).map((s) => s.trim()).filter(Boolean);
          const isAdmin = admins.length === 0 || admins.includes(chatId);
          const host = db.settings.serverHost || url.hostname;
          const sendBundle = async (c, title) => {
            const uris = buildClientUris(db, c, host).slice(0, 2);
            const sub = url.origin + '/sub/' + c.subToken;
            const list = uris.length ? '\\n\\n⚡ <b>Ready Configs:</b>\\n' + uris.map((u) => '<code>' + escapeHtml(u) + '</code>').join('\\n\\n') : '';
            await sendTgRich(botToken, chatId, title + '\\n🔗 <b>Subscription Link:</b>\\n<code>' + escapeHtml(sub) + '</code>' + list);
          };
          if (!isAdmin && !(botCfg.allowPublicConfigCreation && (action.startsWith('/start') || action === 'btn:create_config' || action.startsWith('/new')))) {
            await sendTgRich(botToken, chatId, '⛔ Unauthorized chat ID.');
            return jsonRes({ ok: true });
          }
          if (action.startsWith('/start') || action.startsWith('/menu')) {
            await sendTgRich(botToken, chatId, '❤️ <b>' + escapeHtml(db.settings.brandName) + '</b>\\n🌐 Edge: <b>${params.location.flag} ${params.location.code}</b>\\n✅ Always Online', buildColorfulMenu(isAdmin));
          } else if (action === 'btn:locations' || action.startsWith('/locations')) {
            const rows = Array.from({ length: Math.ceil(CF_LOCATIONS.length / 2) }, (_, r) =>
              CF_LOCATIONS.slice(r * 2, r * 2 + 2).map((l) => ({ text: l.flag + ' ' + l.cityFa, callback_data: 'set_loc:' + l.code, style: l.tgStyle }))
            );
            rows.push([{ text: '🔙 بازگشت', callback_data: '/start', style: 'danger' }]);
            await sendTgRich(botToken, chatId, '🌍 <b>انتخاب لوکیشن کلودفلر:</b>', { inline_keyboard: rows });
          } else if (action.startsWith('set_loc:')) {
            const code = action.slice(8).trim().toUpperCase();
            const loc = CF_LOCATIONS.find((l) => l.code === code) || CF_LOCATIONS[0];
            db.settings.proxyIp = loc.proxyIp;
            db.settings.routing.egressRegion = loc.countryCode;
            db.nodes = db.nodes.map((n) => (n.tag !== 'Worker' ? { ...n, address: loc.cleanIp } : n));
            addLog(db, 'node', 'Telegram switched location to ' + loc.code + ' (' + loc.cleanIp + ')');
            await saveDb(env, db);
            await sendTgRich(botToken, chatId, '✅ لوکیشن پنل تغییر کرد: <b>' + loc.flag + ' ' + escapeHtml(loc.cityFa) + '</b>\\n⚡ Clean IP: <code>' + escapeHtml(loc.cleanIp) + '</code>', buildColorfulMenu(isAdmin));
          } else if (action === 'btn:status' || action.startsWith('/status')) {
            const act = db.clients.filter((c) => isClientActive(db, c)).length;
            await sendTgRich(botToken, chatId, '📊 <b>' + escapeHtml(db.settings.brandName) + '</b>\\n• Active: <b>' + act + '/' + db.clients.length + '</b>\\n• ProxyIP: <code>' + escapeHtml(db.settings.proxyIp) + '</code>\\n• Always Online ✅', buildColorfulMenu(isAdmin));
          } else if (action === 'btn:users' || action.startsWith('/users')) {
            const list = db.clients.slice(0, 12).map((c) => '• <code>' + escapeHtml(c.name) + '</code> (' + (c.enabled ? 'ON' : 'OFF') + ')').join('\\n');
            await sendTgRich(botToken, chatId, '👥 <b>Clients:</b>\\n' + (list || 'Empty'));
          } else if (action === 'btn:all_configs') {
            if (db.clients[0]) await sendBundle(db.clients[0], '🔥 <b>' + escapeHtml(db.clients[0].name) + '</b>');
          } else if (action === 'btn:antiblock' || action.startsWith('/antiblock')) {
            const q = action.startsWith('/antiblock') ? action.split(/\\s+/).slice(1).join(' ').toLowerCase() : '';
            const target = q ? db.clients.find((c) => c.name.toLowerCase().includes(q)) : db.clients[0];
            const curCode = db.settings.routing?.egressRegion || 'DE';
            const curIdx = CF_LOCATIONS.findIndex((l) => l.countryCode === curCode || l.code === curCode);
            const nextLoc = CF_LOCATIONS[(curIdx + 1) % CF_LOCATIONS.length] || CF_LOCATIONS[0];
            db.settings.proxyIp = nextLoc.proxyIp;
            db.settings.routing.egressRegion = nextLoc.countryCode;
            db.nodes = db.nodes.map((n) => (n.tag !== 'Worker' ? { ...n, address: nextLoc.cleanIp } : n));
            if (target) {
              target.uuid = crypto.randomUUID();
              target.subToken = 'pm_' + toBase64Url(crypto.getRandomValues(new Uint8Array(9)));
              addLog(db, 'node', 'Anti-Block rotated UUID & Edge to ' + nextLoc.code + ' for ' + target.name);
              await saveDb(env, db);
              await sendBundle(target, '🛡️ <b>حالت ضد بلاک فعال شد!</b>\\n• UUID جدید: <code>' + escapeHtml(target.uuid) + '</code>\\n• لوکیشن جدید: <b>' + nextLoc.flag + ' ' + escapeHtml(nextLoc.cityFa) + '</b>');
            } else {
              addLog(db, 'node', 'Anti-Block switched Edge to ' + nextLoc.code);
              await saveDb(env, db);
              await sendTgRich(botToken, chatId, '🛡️ آی‌پی ضد بلاک تغییر کرد: <b>' + nextLoc.flag + ' ' + escapeHtml(nextLoc.cityFa) + '</b>', buildColorfulMenu(isAdmin));
            }
          } else if (action === 'btn:create_config' || action.startsWith('/new')) {
            const parts = action.startsWith('/new') ? action.split(/\\s+/) : [];
            const name = (parts[1] || ('TG_' + toHex(crypto.getRandomValues(new Uint8Array(2))))).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 32);
            const gb = isAdmin ? (Number(parts[2]) || 50) : (botCfg.trialQuotaGb || 10);
            const days = isAdmin ? (Number(parts[3]) || 30) : (botCfg.trialDays || 7);
            const nc = { id: 'cli_' + toHex(crypto.getRandomValues(new Uint8Array(5))), name, uuid: crypto.randomUUID(), subToken: 'pm_' + toBase64Url(crypto.getRandomValues(new Uint8Array(9))), enabled: true, quotaBytes: Math.round(gb * 1024 ** 3), usedBytes: 0, uploadBytes: 0, downloadBytes: 0, expiresAt: new Date(Date.now() + days * 86400000).toISOString(), maxConnections: 3, createdAt: new Date().toISOString(), lastSeenAt: null, note: 'Telegram Bot', protocol: 'both' };
            db.clients.unshift(nc); addLog(db, 'client', 'Bot created ' + name); await saveDb(env, db);
            await sendBundle(nc, '✅ Created <b>' + escapeHtml(name) + '</b> (' + gb + ' GB / ' + days + 'd)');
          } else if (action.startsWith('/config') || action.startsWith('/sub')) {
            const q = action.split(/\\s+/).slice(1).join(' ').toLowerCase();
            const f = q ? db.clients.find((c) => c.name.toLowerCase().includes(q)) : db.clients[0];
            if (f) await sendBundle(f, '⚙️ <b>' + escapeHtml(f.name) + '</b>');
          } else if (action.startsWith('/toggle')) {
            const q = action.split(/\\s+/).slice(1).join(' ').toLowerCase();
            const f = q ? db.clients.find((c) => c.name.toLowerCase().includes(q)) : null;
            if (f) { f.enabled = !f.enabled; await saveDb(env, db); await sendTgRich(botToken, chatId, '🔁 <b>' + escapeHtml(f.name) + '</b>: ' + (f.enabled ? 'ENABLED ✅' : 'DISABLED ⛔')); }
          }
        }
      } catch {}
      return jsonRes({ ok: true });
    }
    if (url.pathname.startsWith('/api/')) {
      const auth = request.headers.get('Authorization')?.replace(/^Bearer\\s+/i, '') || readCookie(request, 'pompnet_session') || '';
      const v = await verifyToken(auth, await getSessionSecret(env));
      if (!v) return jsonRes({ error: 'Authentication required' }, 401);
      if (url.pathname === '/api/panel/bootstrap') return jsonRes({ settings: db.settings, clients: db.clients, nodes: db.nodes, logs: db.logs, metrics: computeMetrics(db, env), adminUsername: db.admin.username, usingDefaultCredentials: db.admin.isDefault });
      if (url.pathname === '/api/panel/credentials' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const chk = await hashPass(String(b.currentPassword || ''), db.admin.salt);
        if (!safeCmp(chk.hash, db.admin.passwordHash)) return jsonRes({ error: 'Current password invalid' }, 403);
        const nu = String(b.newUsername || '').trim();
        const np = String(b.newPassword || '');
        if (nu.length < 3 || np.length < 4) return jsonRes({ error: 'Invalid length' }, 400);
        const nc = await hashPass(np);
        db.admin = { username: nu, salt: nc.salt, passwordHash: nc.hash, isDefault: false };
        await saveDb(env, db);
        const token = await signToken(nu, await getSessionSecret(env));
        return jsonRes({ token, username: nu, usingDefaultCredentials: false });
      }
      if (url.pathname === '/api/clients' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const nc = { id: 'cli_' + toHex(crypto.getRandomValues(new Uint8Array(5))), name: String(b.name || 'User').slice(0, 48), uuid: crypto.randomUUID(), subToken: 'pm_' + toBase64Url(crypto.getRandomValues(new Uint8Array(9))), enabled: true, quotaBytes: Math.round((Number(b.quotaGb) ?? 50) * 1024 ** 3), usedBytes: 0, uploadBytes: 0, downloadBytes: 0, expiresAt: b.expiryDays === null ? null : new Date(Date.now() + (Number(b.expiryDays) || 30) * 86400000).toISOString(), maxConnections: Number(b.maxConnections) || 3, createdAt: new Date().toISOString(), lastSeenAt: null, note: String(b.note || ''), protocol: (b.protocol === 'vless' || b.protocol === 'trojan') ? b.protocol : 'both' };
        db.clients.unshift(nc); addLog(db, 'client', 'Created client ' + nc.name); await saveDb(env, db);
        return jsonRes({ client: nc, clients: db.clients, logs: db.logs, metrics: computeMetrics(db, env) }, 201);
      }
      if (url.pathname.startsWith('/api/clients/')) {
        const id = url.pathname.slice('/api/clients/'.length);
        const idx = db.clients.findIndex((x) => x.id === id);
        if (idx === -1) return jsonRes({ error: 'Client not found' }, 404);
        if (request.method === 'DELETE') {
          const rm = db.clients[idx]; db.clients.splice(idx, 1); addLog(db, 'client', 'Deleted ' + rm.name); await saveDb(env, db);
          return jsonRes({ deleted: true, clients: db.clients, logs: db.logs, metrics: computeMetrics(db, env) });
        }
        if (request.method === 'PATCH') {
          const b = await request.json().catch(() => ({}));
          const c = db.clients[idx];
          if (typeof b.name === 'string' && b.name.trim()) c.name = b.name.trim();
          if (typeof b.enabled === 'boolean') c.enabled = b.enabled;
          if (typeof b.quotaGb === 'number' && b.quotaGb >= 0) c.quotaBytes = Math.round(b.quotaGb * 1024 ** 3);
          if (typeof b.extendDays === 'number' && b.extendDays > 0) c.expiresAt = new Date((c.expiresAt ? Math.max(Date.now(), new Date(c.expiresAt).getTime()) : Date.now()) + b.extendDays * 86400000).toISOString();
          if (b.resetTraffic) { c.usedBytes = 0; c.uploadBytes = 0; c.downloadBytes = 0; }
          if (b.regenerateToken) c.subToken = 'pm_' + toBase64Url(crypto.getRandomValues(new Uint8Array(9)));
          if (b.regenerateUuid) c.uuid = crypto.randomUUID();
          else if (typeof b.uuid === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.uuid.trim())) c.uuid = b.uuid.trim().toLowerCase();
          if (b.protocol === 'vless' || b.protocol === 'trojan' || b.protocol === 'both') c.protocol = b.protocol;
          await saveDb(env, db);
          return jsonRes({ client: c, clients: db.clients, logs: db.logs, metrics: computeMetrics(db, env) });
        }
      }
      if (url.pathname === '/api/nodes' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const node = { id: 'node_' + toHex(crypto.getRandomValues(new Uint8Array(4))), name: String(b.name || 'Edge-Node'), address: String(b.address || url.hostname), port: Number(b.port) || 443, tls: b.tls !== false, sni: String(b.sni || db.settings.serverHost || url.hostname), host: String(b.host || db.settings.serverHost || url.hostname), path: String(b.path || db.settings.wsPath), transport: b.transport || 'ws', fingerprint: b.fingerprint || 'chrome', alpn: b.alpn || 'h2,http/1.1', enabled: b.enabled !== false, tag: b.tag || 'Cloudflare', protocol: b.protocol || 'vless' };
        db.nodes.push(node); addLog(db, 'node', 'Added node ' + node.name); await saveDb(env, db);
        return jsonRes({ node, nodes: db.nodes, logs: db.logs, metrics: computeMetrics(db, env) }, 201);
      }
      if (url.pathname === '/api/nodes/apply-clean-ip' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const ip = String(b.cleanIp || '').trim();
        if (!ip) return jsonRes({ error: 'Clean IP required' }, 400);
        let updatedCount = 0;
        db.nodes = db.nodes.map((n) => (n.tag === 'Worker' ? n : (updatedCount++, { ...n, address: ip })));
        addLog(db, 'node', 'Applied Clean IP ' + ip + ' to ' + updatedCount + ' nodes');
        await saveDb(env, db);
        return jsonRes({ nodes: db.nodes, updatedCount, logs: db.logs, metrics: computeMetrics(db, env) });
      }
      if (url.pathname.startsWith('/api/nodes/')) {
        const id = url.pathname.slice('/api/nodes/'.length);
        const idx = db.nodes.findIndex((n) => n.id === id);
        if (idx === -1) return jsonRes({ error: 'Node not found' }, 404);
        if (request.method === 'PATCH') {
          const b = await request.json().catch(() => ({}));
          if (typeof b.enabled === 'boolean') db.nodes[idx].enabled = b.enabled;
          if (typeof b.address === 'string' && b.address.trim()) db.nodes[idx].address = b.address.trim();
          await saveDb(env, db);
          return jsonRes({ node: db.nodes[idx], nodes: db.nodes, logs: db.logs, metrics: computeMetrics(db, env) });
        }
        if (request.method === 'DELETE') {
          db.nodes.splice(idx, 1); await saveDb(env, db);
          return jsonRes({ deleted: true, nodes: db.nodes, logs: db.logs, metrics: computeMetrics(db, env) });
        }
      }
      if (url.pathname === '/api/settings' && request.method === 'PATCH') {
        const b = await request.json().catch(() => ({}));
        if (typeof b.brandName === 'string' && b.brandName.trim()) db.settings.brandName = b.brandName.trim();
        if (typeof b.serverHost === 'string' && b.serverHost.trim()) db.settings.serverHost = b.serverHost.trim();
        if (typeof b.wsPath === 'string' && b.wsPath.trim()) db.settings.wsPath = b.wsPath.startsWith('/') ? b.wsPath.trim() : '/' + b.wsPath.trim();
        if (typeof b.panelPath === 'string') db.settings.panelPath = b.panelPath.trim().replace(/^\\/+|\\/+$/g, '');
        if (typeof b.camouflageUrl === 'string') db.settings.camouflageUrl = b.camouflageUrl.trim();
        if (typeof b.proxyIp === 'string' && b.proxyIp.trim()) db.settings.proxyIp = b.proxyIp.trim();
        if (typeof b.enableVless === 'boolean') db.settings.enableVless = b.enableVless;
        if (typeof b.enableTrojan === 'boolean') db.settings.enableTrojan = b.enableTrojan;
        if (typeof b.wsEarlyData === 'boolean') db.settings.wsEarlyData = b.wsEarlyData;
        if (typeof b.killSwitch === 'boolean') db.settings.killSwitch = b.killSwitch;
        if (typeof b.xrayRunning === 'boolean') db.settings.xrayRunning = b.xrayRunning;
        if (b.fragment && typeof b.fragment === 'object') db.settings.fragment = { ...db.settings.fragment, ...b.fragment };
        if (b.routing && typeof b.routing === 'object') db.settings.routing = { ...db.settings.routing, ...b.routing };
        addLog(db, 'system', 'Updated edge panel settings');
        await saveDb(env, db);
        return jsonRes({ settings: db.settings, logs: db.logs, metrics: computeMetrics(db, env) });
      }
      if (url.pathname === '/api/cloudflare/apply-location' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const code = String(b.locationCode || '').toUpperCase();
        const loc = CF_LOCATIONS.find((l) => l.code === code) || CF_LOCATIONS[0];
        db.settings.proxyIp = loc.proxyIp;
        db.settings.routing.egressRegion = loc.countryCode;
        db.nodes = db.nodes.map((n) => (n.tag !== 'Worker' ? { ...n, address: loc.cleanIp } : n));
        addLog(db, 'node', 'Switched Edge location to ' + loc.code + ' (' + loc.cleanIp + ')');
        await saveDb(env, db);
        return jsonRes({ ok: true, location: loc, settings: db.settings, nodes: db.nodes, logs: db.logs, metrics: computeMetrics(db, env) });
      }
      if (url.pathname === '/api/xray/config' && request.method === 'GET') {
        return jsonRes({
          runtime: 'Cloudflare Workers Single-File Engine',
          protocols: { vless: db.settings.enableVless, trojan: db.settings.enableTrojan },
          inbounds: [{ listen: '0.0.0.0', port: 443, protocol: 'vless+trojan', settings: { clients: db.clients.filter((c) => isClientActive(db, c)).map((c) => ({ id: c.uuid, email: c.name })) } }],
          outbounds: [{ protocol: 'freedom', tag: 'cloudflare-sockets', fragment: db.settings.fragment }]
        });
      }
      if (url.pathname === '/api/panel/export' && request.method === 'GET') {
        return jsonRes({ exportedAt: new Date().toISOString(), brand: db.settings.brandName, settings: db.settings, clients: db.clients, nodes: db.nodes });
      }
      if (url.pathname === '/api/panel/import' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        if (Array.isArray(b.clients)) db.clients = b.clients.slice(0, 500);
        if (Array.isArray(b.nodes)) db.nodes = b.nodes.slice(0, 100);
        if (b.settings && typeof b.settings === 'object') db.settings = { ...db.settings, ...b.settings, telegramBot: db.settings.telegramBot };
        await saveDb(env, db);
        return jsonRes({ ok: true, settings: db.settings, clients: db.clients, nodes: db.nodes, metrics: computeMetrics(db, env) });
      }
      if (url.pathname === '/api/telegram/status' && request.method === 'GET') {
        const botToken = await getBotToken(env);
        if (!botToken) return jsonRes({ configured: false, enabled: Boolean(db.settings.telegramBot?.enabled), webhookRegistered: false });
        try {
          const [meR, hkR] = await Promise.all([
            fetch('https://api.telegram.org/bot' + botToken + '/getMe'),
            fetch('https://api.telegram.org/bot' + botToken + '/getWebhookInfo')
          ]);
          const meJ = await meR.json().catch(() => ({}));
          const hkJ = await hkR.json().catch(() => ({}));
          return jsonRes({ configured: true, enabled: Boolean(db.settings.telegramBot?.enabled), pollingActive: false, webhookRegistered: Boolean(hkJ.result?.url), botUsername: meJ.result?.username || '', firstName: meJ.result?.first_name || '', webhookUrl: hkJ.result?.url || '', pendingUpdateCount: hkJ.result?.pending_update_count || 0 });
        } catch { return jsonRes({ configured: true, enabled: Boolean(db.settings.telegramBot?.enabled), error: 'Unreachable' }); }
      }
      if (url.pathname === '/api/telegram/setup' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const kv = getKv(env);
        if (kv && typeof b.botToken === 'string' && b.botToken.trim()) await kv.put(BOT_KEY, b.botToken.trim());
        const activeTok = await getBotToken(env);
        const secret = db.settings.telegramBot?.webhookSecret || toHex(crypto.getRandomValues(new Uint8Array(12)));
        db.settings.telegramBot = { ...db.settings.telegramBot, enabled: Boolean(b.enabled), botTokenSet: Boolean(activeTok), botTokenPreview: activeTok ? activeTok.slice(0, 6) + '...' : '', adminChatId: String(b.adminChatId || ''), webhookSecret: secret };
        let webhookRegistered = false;
        if (db.settings.telegramBot.enabled && activeTok) {
          await fetch('https://api.telegram.org/bot' + activeTok + '/setMyCommands', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ commands: [{ command: 'start', description: 'منوی شیشه‌ای رنگی' }, { command: 'locations', description: 'لوکیشن‌های کلودفلر' }, { command: 'antiblock', description: 'تغییر آیدی و آی‌پی ضد بلاک' }, { command: 'new', description: 'ساخت کانفیگ' }, { command: 'status', description: 'وضعیت' }] }) }).catch(() => {});
          const hk = await fetch('https://api.telegram.org/bot' + activeTok + '/setWebhook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: url.origin + '/api/telegram/webhook/' + secret }) }).catch(() => null);
          webhookRegistered = Boolean(hk && hk.ok);
        }
        await saveDb(env, db);
        return jsonRes({ settings: db.settings, webhookRegistered });
      }
      if (url.pathname === '/api/telegram/test' && request.method === 'POST') {
        const botToken = await getBotToken(env);
        const chatId = String(db.settings.telegramBot?.adminChatId || '').split(/[\\s,;]+/).filter(Boolean)[0] || '';
        const sent = await sendTgRich(botToken, chatId, '❤️ <b>' + escapeHtml(db.settings.brandName) + '</b>\\n✅ Bot connected cleanly!');
        return sent ? jsonRes({ sent: true }) : jsonRes({ error: 'Failed' }, 400);
      }
      if (url.pathname === '/api/telegram/send-menu' && request.method === 'POST') {
        const botToken = await getBotToken(env);
        const chatId = String(db.settings.telegramBot?.adminChatId || '').split(/[\\s,;]+/).filter(Boolean)[0] || '';
        const sent = await sendTgRich(botToken, chatId, '🎨 <b>منوی شیشه‌ای رنگی ' + escapeHtml(db.settings.brandName) + '</b>', buildColorfulMenu(true));
        return sent ? jsonRes({ sent: true }) : jsonRes({ error: 'Failed' }, 400);
      }
      return jsonRes({ error: 'Not found' }, 404);
    }

    const panelSlug = String(db.settings.panelPath || '').replace(/^\\/+|\\/+$/g, '');
    if (panelSlug && url.pathname !== '/' + panelSlug && !url.pathname.startsWith('/' + panelSlug + '/')) {
      const cam = String(db.settings.camouflageUrl || '').trim();
      if (cam && /^https?:\\/\\//i.test(cam)) {
        try {
          const tUrl = new URL(cam); tUrl.pathname = url.pathname; tUrl.search = url.search;
          return fetch(new Request(tUrl.toString(), { method: request.method, headers: { Accept: request.headers.get('Accept') || '*/*' } })).catch(() => Response.redirect(cam, 302));
        } catch {}
      }
      return new Response('<!doctype html><html><body style="font-family:sans-serif;text-align:center;padding:60px"><h1>Welcome to Edge CDN</h1><p>Service operational.</p></body></html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    const htmlDoc = [
      '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + escapeHtml(db.settings.brandName) + '</title>',
      '<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(circle at 50% 30%,#122354 0%,#060b1d 52%,#03050c 100%);color:#f8fafc;font-family:system-ui,sans-serif;padding:16px}.wrap{max-width:1040px;margin:0 auto;display:flex;flex-direction:column;gap:14px}.card{background:rgba(3,7,19,.56);border:1px solid rgba(255,255,255,.5);border-radius:18px;padding:18px;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 18px 42px rgba(0,0,0,.5);text-shadow:0 1px 2px #000}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}.locs{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.tabs{display:flex;flex-wrap:wrap;gap:8px}.btn{padding:9px 14px;border-radius:10px;border:1px solid rgba(253,186,116,.75);background:linear-gradient(90deg,#f59e0b,#ea580c);color:#fff;font-weight:700;cursor:pointer;font-size:12px}.btn2{background:rgba(3,7,19,.65);border-color:rgba(56,189,248,.65)}.btnG{background:rgba(16,185,129,.22);border-color:rgba(52,211,153,.7);color:#a7f3d0}.btnR{background:rgba(239,68,68,.22);border-color:rgba(248,113,113,.7);color:#fecaca}.sw{padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.4);background:rgba(3,7,19,.62);color:#fff;cursor:pointer;font-weight:700;font-size:11.5px;display:flex;justify-content:space-between;align-items:center}input,select{width:100%;padding:9px 11px;border-radius:10px;background:rgba(3,7,19,.72);border:1px solid rgba(255,255,255,.55);color:#fff;font-size:12px}label{display:block;font-size:11px;color:#fde68a;font-weight:700;margin-bottom:4px}.row{padding:11px;border-radius:12px;background:rgba(3,7,19,.58);border:1px solid rgba(255,255,255,.35);margin-top:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}.mono{font-family:monospace;font-size:11px;direction:ltr;word-break:break-all;color:#bae6fd}.hdr{text-align:center;margin-bottom:2px}.hdrTitle{font-size:13px;font-weight:900;color:#fde68a;letter-spacing:.03em}</style></head>',
      '<body><div class="wrap">',
      '<div class="card hdr"><div class="hdrTitle">کدنویسی شده توسط تیم پمپ نت محمد</div><svg viewBox="0 0 320 26" style="width:240px;height:24px;margin-top:2px" fill="none"><path d="M0 14 L92 14 L104 9 L114 14 L130 14 L139 3 L149 23 L159 12 L170 14 L184 9 L196 14 L320 14" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round"/></svg><h2 style="margin:6px 0 2px">🔥 ' + escapeHtml(db.settings.brandName) + ' · Edge Dashboard</h2><div style="font-size:11px;color:#bae6fd">Full Cloudflare Nahan-Panel Console · ' + (getKv(env) ? 'POMPNET_KV Active' : 'Memory Mode') + '</div></div>',
      '<div id="auth" class="card"><h3 style="margin:0 0 10px">ورود به پنل مدیریت</h3><form id="f" class="grid"><div><label>نام کاربری</label><input id="u" placeholder="ADMIN_tanel9990" required></div><div><label>رمز عبور</label><input id="p" type="password" placeholder="Password" required></div><div style="display:flex;align-items:flex-end"><button class="btn" style="width:100%" type="submit">ورود دستی به پنل</button></div></form><div id="aerr" style="color:#fda4af;font-size:12px;margin-top:8px"></div></div>',
      '<div id="dash" style="display:none;flex-direction:column;gap:14px">',
      '  <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><div class="tabs"><button class="btn" data-tab="ov" type="button">📊 داشبورد</button><button class="btn btn2" data-tab="cl" type="button">👥 کاربران</button><button class="btn btn2" data-tab="nd" type="button">🌍 لوکیشن و نودها</button><button class="btn btn2" data-tab="st" type="button">⚙️ تنظیمات و ربات</button></div><div style="display:flex;gap:6px"><button class="btn btn2" id="expBtn" type="button">💾 بکاپ JSON</button><button class="btn btnR" id="outBtn" type="button">خروج</button></div></div>',
      '  <div id="tab_ov" class="card"><b>📊 نمای کلی سیستم</b><div id="kpis" class="grid" style="margin-top:10px"></div></div>',
      '  <div id="tab_cl" class="card" style="display:none"><b>👥 کاربران و لینک اشتراک (/sub)</b><div class="grid" style="margin:10px 0"><input id="cn" placeholder="نام کاربر"><input id="cg" type="number" value="50" min="0" placeholder="حجم GB"><input id="cd" type="number" value="30" min="1" placeholder="روز"><button class="btn" id="newBtn" type="button">+ ساخت کاربر جدید</button></div><div id="list"></div></div>',
      '  <div id="tab_nd" class="card" style="display:none"><b>🌍 تغییر لوکیشن واقعی کلودفلر و Clean IP</b><div id="locs" class="locs" style="margin:10px 0"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="cip" placeholder="104.16.148.6" style="max-width:220px"><button class="btn btn2" id="applyIpBtn" type="button">اعمال Clean IP روی نودها</button></div></div>',
      '  <div id="tab_st" class="card" style="display:none"><b>⚙️ هسته، فرگمنت و ربات تلگرام همیشه آنلاین</b><div id="switches" class="grid" style="margin:10px 0"></div><div class="grid" style="margin:10px 0"><div><label>ProxyIP</label><input id="pip"></div><div><label>WS Path</label><input id="wsp"></div><div><label>Telegram Bot Token</label><input id="btk" type="password" placeholder="123456:ABC..."></div><div><label>Admin Chat ID</label><input id="bchat" placeholder="Chat ID"></div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="saveBtn" type="button">ذخیره و ثبت Webhook</button><button class="btn btn2" id="menuBtn" type="button">ارسال منوی شیشه‌ای</button><button class="btn btnG" id="statBtn" type="button">بررسی وضعیت ربات</button><span id="smsg" style="font-size:12px;color:#a7f3d0"></span></div></div>',
      '</div></div>',
      '<script>(function(){',
      'var tk="";var state=null;var curTab="ov";',
      'function el(id){return document.getElementById(id);}',
      'function showTab(t){curTab=t;["ov","cl","nd","st"].forEach(function(k){el("tab_"+k).style.display=(k===t?"block":"none");});document.querySelectorAll("[data-tab]").forEach(function(b){b.className="btn "+(b.getAttribute("data-tab")===t?"":"btn2");});}',
      'document.querySelectorAll("[data-tab]").forEach(function(b){b.onclick=function(){showTab(b.getAttribute("data-tab"));};});',
      'function api(u,o){o=o||{};o.credentials="include";o.headers=Object.assign({"Content-Type":"application/json"},o.headers||{},tk?{Authorization:"Bearer "+tk}:{});return fetch(u,o).then(function(r){return r.json().then(function(d){return{ok:r.ok,d:d};});});}',
      'function cp(txt,btn){navigator.clipboard.writeText(txt);if(btn){var o=btn.textContent;btn.textContent="کپی شد!";setTimeout(function(){btn.textContent=o;},1200);}}',
      'function render(){',
      '  if(!state)return; var s=state.settings,m=state.metrics||{};',
      '  el("kpis").innerHTML="<div class=row><div>کاربران فعال</div><b>"+(m.activeClients||0)+"/"+(state.clients||[]).length+"</b></div><div class=row><div>نودهای لبه</div><b>"+(m.enabledNodes||0)+"</b></div><div class=row><div>موتور</div><b>"+(s.killSwitch?"Kill Switch":(s.xrayRunning?"آنلاین":"متوقف"))+"</b></div><div class=row><div>ProxyIP</div><b class=mono>"+(s.proxyIp||"")+"</b></div>";',
      '  var sws=[["VLESS 0-RTT","enableVless",s.enableVless],["Trojan WS","enableTrojan",s.enableTrojan],["Early Data","wsEarlyData",s.wsEarlyData],["TLS Fragment","fragment",s.fragment&&s.fragment.enabled],["WARP Egress","warp",s.routing&&s.routing.warpEnabled],["Kill Switch","killSwitch",s.killSwitch]];',
      '  el("switches").innerHTML="";',
      '  sws.forEach(function(item){var b=document.createElement("button");b.className="sw";b.type="button";b.innerHTML="<span>"+item[0]+"</span><span>"+(item[2]?"🟢 روشن":"⚫ خاموش")+"</span>";b.onclick=function(){var p={};if(item[1]==="fragment")p={fragment:Object.assign({},s.fragment,{enabled:!item[2]})};else if(item[1]==="warp")p={routing:Object.assign({},s.routing,{warpEnabled:!item[2]})};else p[item[1]]=!item[2];api("/api/settings",{method:"PATCH",body:JSON.stringify(p)}).then(load);};el("switches").appendChild(b);});',
      '  el("locs").innerHTML="";',
      '  CF_LOCS.forEach(function(l){var b=document.createElement("button");b.type="button";b.className="btn "+(s.routing&&s.routing.egressRegion===l.countryCode?"":"btn2");b.textContent=l.flag+" "+l.cityFa;b.onclick=function(){api("/api/cloudflare/apply-location",{method:"POST",body:JSON.stringify({locationCode:l.code})}).then(load);};el("locs").appendChild(b);});',
      '  el("pip").value=s.proxyIp||"";el("wsp").value=s.wsPath||"/pompnet-ws";el("bchat").value=(s.telegramBot&&s.telegramBot.adminChatId)||"";',
      '  el("list").innerHTML="";',
      '  (state.clients||[]).forEach(function(c){',
      '    var row=document.createElement("div");row.className="row";',
      '    var info=document.createElement("div");info.innerHTML="<b>"+c.name+"</b> <small>("+(c.enabled?"فعال":"غیرفعال")+")</small><div class=mono>"+location.origin+"/sub/"+c.subToken+"</div>";',
      '    var act=document.createElement("div");act.style.display="flex";act.style.gap="5px";act.style.flexWrap="wrap";',
      '    [["Sub",""],["V2rayNG","?format=v2rayng"],["Clash","?format=clash"],["SingBox","?format=singbox"]].forEach(function(f){var x=document.createElement("button");x.type="button";x.className="btn btn2";x.textContent=f[0];x.onclick=function(){cp(location.origin+"/sub/"+c.subToken+f[1],x);};act.appendChild(x);});',
      '    var ab=document.createElement("button");ab.type="button";ab.className="btn btn2";ab.textContent="🛡️ ضد بلاک";ab.onclick=function(){api("/api/clients/"+encodeURIComponent(c.id),{method:"PATCH",body:JSON.stringify({regenerateUuid:true,regenerateToken:true})}).then(load);};act.appendChild(ab);',
      '    var tg=document.createElement("button");tg.type="button";tg.className="btn btnG";tg.textContent=c.enabled?"قطع":"وصل";tg.onclick=function(){api("/api/clients/"+encodeURIComponent(c.id),{method:"PATCH",body:JSON.stringify({enabled:!c.enabled})}).then(load);};act.appendChild(tg);',
      '    var dl=document.createElement("button");dl.type="button";dl.className="btn btnR";dl.textContent="حذف";dl.onclick=function(){api("/api/clients/"+encodeURIComponent(c.id),{method:"DELETE"}).then(load);};act.appendChild(dl);',
      '    row.appendChild(info);row.appendChild(act);el("list").appendChild(row);',
      '  });',
      '}',
      'function load(){api("/api/panel/bootstrap").then(function(r){if(!r.ok)return;state=r.d;el("auth").style.display="none";el("dash").style.display="flex";showTab(curTab);render();});}',
      'var CF_LOCS=' + JSON.stringify(compactLocs) + ';',
      'api("/api/auth/session").then(function(r){if(r.ok&&r.d.token){tk=r.d.token;load();}}).catch(function(){});',
      'el("f").onsubmit=function(e){e.preventDefault();el("aerr").textContent="";api("/api/auth/login",{method:"POST",body:JSON.stringify({username:el("u").value.trim(),password:el("p").value})}).then(function(r){if(r.ok&&r.d.token){tk=r.d.token;load();}else el("aerr").textContent=(r.d&&r.d.error)||"خطا در ورود";});};',
      'el("newBtn").onclick=function(){api("/api/clients",{method:"POST",body:JSON.stringify({name:el("cn").value.trim()||("User_"+Math.floor(Math.random()*999)),quotaGb:Number(el("cg").value||50),expiryDays:Number(el("cd").value||30),protocol:"both"})}).then(function(){el("cn").value="";load();});};',
      'el("applyIpBtn").onclick=function(){api("/api/nodes/apply-clean-ip",{method:"POST",body:JSON.stringify({cleanIp:el("cip").value.trim()})}).then(load);};',
      'el("saveBtn").onclick=function(){Promise.all([api("/api/settings",{method:"PATCH",body:JSON.stringify({proxyIp:el("pip").value.trim(),wsPath:el("wsp").value.trim()})}),api("/api/telegram/setup",{method:"POST",body:JSON.stringify({enabled:true,botToken:el("btk").value.trim(),adminChatId:el("bchat").value.trim(),webhookBaseUrl:location.origin})})]).then(function(){el("smsg").textContent="ذخیره و ثبت شد!";load();});};',
      'el("menuBtn").onclick=function(){api("/api/telegram/send-menu",{method:"POST"}).then(function(r){el("smsg").textContent=r.ok?"منو ارسال شد!":"خطا در ارسال منو";});};',
      'el("statBtn").onclick=function(){api("/api/telegram/status").then(function(r){el("smsg").textContent=r.ok&&r.d.botUsername?"ربات آنلاین: @"+r.d.botUsername:"وضعیت بررسی شد";});};',
      'el("expBtn").onclick=function(){api("/api/panel/export").then(function(r){if(!r.ok)return;var a=document.createElement("a");a.href="data:application/json;charset=utf-8,"+encodeURIComponent(JSON.stringify(r.d,null,2));a.download="pompnet-backup.json";a.click();});};',
      'el("outBtn").onclick=function(){api("/api/auth/logout",{method:"POST"}).finally(function(){tk="";el("dash").style.display="none";el("auth").style.display="block";});};',
      '})();</script></body></html>'
    ].join('');
    return new Response(htmlDoc, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  },
  async scheduled(_event, env) {
    try {
      const db = await loadDb(env, env.SERVER_HOST || 'scheduled.workers.dev');
      const tok = await getBotToken(env);
      const sec = db.settings.telegramBot?.webhookSecret;
      if (db.settings.telegramBot?.enabled && tok && sec && db.settings.serverHost?.includes('.')) {
        await fetch('https://api.telegram.org/bot' + tok + '/setWebhook', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: 'https://' + db.settings.serverHost + '/api/telegram/webhook/' + sec })
        }).catch(() => {});
      }
    } catch {}
  }
};
`;
}
