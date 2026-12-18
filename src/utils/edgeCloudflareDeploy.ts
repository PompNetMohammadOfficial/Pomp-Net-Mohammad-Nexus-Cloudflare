import {findCloudflareLocation} from '../data/cloudflareLocations.ts';
import type {LiveDeployResult, PanelSettings, ProxyNode, VpnClient} from '../types/panel.ts';
import {buildStandaloneEdgeWorkerSource} from './standaloneEdgeWorkerSource.ts';

interface CfApiEnvelope<T> {
  success: boolean;
  result: T;
  errors?: Array<{code: number; message: string}>;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hashPasswordWeb(password: string): Promise<{salt: string; hash: string}> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = toHex(saltBytes);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: new TextEncoder().encode(salt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return {salt, hash: toHex(new Uint8Array(bits))};
}

function sanitizeWorkerSlug(raw: string, fallback: string): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);
  return clean.length >= 3 ? clean : fallback;
}

async function cfEdgeFetch<T>(endpoint: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`https://api.cloudflare.com/client/v4${endpoint}`, {
    ...init,
    headers,
  });
  const text = await res.text();
  let json: CfApiEnvelope<T>;
  try {
    json = JSON.parse(text) as CfApiEnvelope<T>;
  } catch {
    throw new Error(`Cloudflare API error (${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.ok || !json.success) {
    const errMsg = json.errors?.map((e) => `${e.code}: ${e.message}`).join('; ') || text.slice(0, 200);
    throw new Error(`Cloudflare API (${endpoint}): ${errMsg}`);
  }
  return json.result;
}

export async function deployCloudflareWorkerFromEdge(input: {
  cfApiToken: string;
  cfAccountId?: string;
  workerName?: string;
  locationCode?: string;
  adminUser?: string;
  adminPass?: string;
  wsPath?: string;
  proxyIp?: string;
  telegramBotToken?: string;
  telegramAdminId?: string;
  currentSettings: PanelSettings;
  currentClients: VpnClient[];
  currentNodes: ProxyNode[];
}): Promise<LiveDeployResult> {
  const cfToken = input.cfApiToken.trim();
  if (cfToken.length < 16) {
    throw new Error('Valid Cloudflare API Token is required.');
  }

  const loc = findCloudflareLocation(input.locationCode);
  const workerName = sanitizeWorkerSlug(
    input.workerName || `pompnet-${loc.code.toLowerCase()}`,
    `pompnet-${loc.code.toLowerCase()}`,
  );
  const adminUser = (input.adminUser || '').trim() || 'ADMIN_tanel9990';
  const adminPass = input.adminPass && input.adminPass.trim().length > 0 ? input.adminPass : 'ADMIN_tanel999000';
  const rawWs = (input.wsPath || input.currentSettings.wsPath || '/pompnet-ws').trim();
  const wsPath = rawWs.startsWith('/') ? rawWs : `/${rawWs}`;
  const proxyIp = (input.proxyIp || loc.proxyIp).trim() || loc.proxyIp;
  const steps: Array<{label: string; detail: string; status: 'done' | 'info'}> = [];

  await cfEdgeFetch<{id: string; status: string}>('/user/tokens/verify', cfToken);
  steps.push({label: 'Cloudflare Token Verified', detail: 'API token verified', status: 'done'});

  const accounts = await cfEdgeFetch<Array<{id: string; name: string}>>('/accounts?per_page=20', cfToken);
  if (!accounts || accounts.length === 0) {
    throw new Error('No Cloudflare accounts accessible with this API token.');
  }
  const cleanAccountId = (input.cfAccountId || '').trim();
  const targetAccount = cleanAccountId
    ? accounts.find((a) => a.id === cleanAccountId) || accounts[0]
    : accounts[0];
  const accountId = targetAccount.id;
  steps.push({
    label: 'Account Resolved',
    detail: `${targetAccount.name} (${accountId.slice(0, 8)}...)`,
    status: 'done',
  });

  let subdomain = '';
  try {
    const subRes = await cfEdgeFetch<{subdomain: string}>(`/accounts/${accountId}/workers/subdomain`, cfToken);
    subdomain = subRes.subdomain;
  } catch {
    const fallbackSlug = sanitizeWorkerSlug(`pompnet-${accountId.slice(0, 6)}`, 'pompnet-edge');
    try {
      const created = await cfEdgeFetch<{subdomain: string}>(
        `/accounts/${accountId}/workers/subdomain`,
        cfToken,
        {
          method: 'POST',
          body: JSON.stringify({subdomain: fallbackSlug}),
        },
      );
      subdomain = created.subdomain;
    } catch {
      throw new Error(
        'Workers subdomain (*.workers.dev) is not initialized yet. Open Cloudflare Dashboard -> Workers & Pages once to claim a subdomain.',
      );
    }
  }

  const workerHost = `${workerName}.${subdomain}.workers.dev`;
  const panelUrl = `https://${workerHost}`;
  steps.push({
    label: `Location Edge Ready (${loc.flag} ${loc.code})`,
    detail: `${workerHost} -> ${loc.cleanIp}`,
    status: 'done',
  });

  const namespaces = await cfEdgeFetch<Array<{id: string; title: string}>>(
    `/accounts/${accountId}/storage/kv/namespaces?per_page=100`,
    cfToken,
  );
  let kv = namespaces.find((ns) => ns.title === 'POMPNET_KV');
  if (!kv) {
    kv = await cfEdgeFetch<{id: string; title: string}>(
      `/accounts/${accountId}/storage/kv/namespaces`,
      cfToken,
      {
        method: 'POST',
        body: JSON.stringify({title: 'POMPNET_KV'}),
      },
    );
  }
  steps.push({label: 'KV Namespace Ready', detail: `POMPNET_KV (${kv.id})`, status: 'done'});

  const adminCreds = await hashPasswordWeb(adminPass);
  const webhookSecret = toHex(crypto.getRandomValues(new Uint8Array(12)));
  const cleanBotToken = (input.telegramBotToken || '').trim();
  const cleanAdminChat = (input.telegramAdminId || '').trim();

  const seededClients: VpnClient[] =
    input.currentClients.length > 0
      ? input.currentClients.map((c) => ({...c}))
      : [
          {
            id: 'cli_mohammad_vip',
            name: 'Mohammad-VIP',
            uuid: crypto.randomUUID(),
            subToken: `pm_${toBase64Url(crypto.getRandomValues(new Uint8Array(9)))}`,
            enabled: true,
            quotaBytes: 150 * 1024 ** 3,
            usedBytes: 0,
            uploadBytes: 0,
            downloadBytes: 0,
            expiresAt: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
            maxConnections: 4,
            createdAt: new Date().toISOString(),
            lastSeenAt: null,
            note: `Cloudflare Edge (${loc.code})`,
            protocol: 'both',
          },
        ];

  const seededNodes: ProxyNode[] = input.currentNodes.map((n) => ({
    ...n,
    sni: workerHost,
    host: workerHost,
    path: wsPath,
    address: n.tag === 'Worker' ? workerHost : n.tag === 'Cloudflare' ? loc.cleanIp : n.address,
  }));

  const seedPayload = {
    admin: {
      username: adminUser,
      salt: adminCreds.salt,
      passwordHash: adminCreds.hash,
      isDefault: adminUser === 'ADMIN_tanel9990' && adminPass === 'ADMIN_tanel999000',
    },
    settings: {
      ...input.currentSettings,
      serverHost: workerHost,
      wsPath,
      proxyIp,
      routing: {
        ...input.currentSettings.routing,
        egressRegion: loc.countryCode,
      },
      telegramBot: {
        enabled: Boolean(cleanBotToken),
        botTokenSet: Boolean(cleanBotToken),
        botTokenPreview: cleanBotToken ? `${cleanBotToken.slice(0, 6)}...` : '',
        adminChatId: cleanAdminChat,
        webhookSecret,
        notifyLogins: true,
        notifyNewClients: true,
        allowPublicConfigCreation: Boolean(input.currentSettings.telegramBot?.allowPublicConfigCreation),
        trialQuotaGb: input.currentSettings.telegramBot?.trialQuotaGb ?? 10,
        trialDays: input.currentSettings.telegramBot?.trialDays ?? 7,
      },
    },
    clients: seededClients,
    nodes: seededNodes,
    logs: [
      {
        id: `log_${toHex(crypto.getRandomValues(new Uint8Array(4)))}`,
        timestamp: new Date().toISOString(),
        type: 'system',
        message: `Live edge panel deployed to ${loc.flag} ${loc.cityEn} (${loc.code}) on ${workerHost}`,
      },
    ],
  };

  const kvPutRes = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${kv.id}/values/pompnet%3Adb%3Av1`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${cfToken}`,
        'Content-Type': 'text/plain; charset=utf-8',
      },
      body: JSON.stringify(seedPayload),
    },
  );
  if (!kvPutRes.ok) {
    throw new Error(`Failed to seed KV state: ${await kvPutRes.text()}`);
  }

  if (cleanBotToken) {
    await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${kv.id}/values/pompnet%3Abot_token%3Av1`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${cfToken}`,
          'Content-Type': 'text/plain; charset=utf-8',
        },
        body: cleanBotToken,
      },
    );
  }

  const workerCode = buildStandaloneEdgeWorkerSource({
    brandName: input.currentSettings.brandName || 'POMP NET MOHAMMAD',
    serverHost: workerHost,
    wsPath,
    proxyIp,
    location: loc,
    telegramChannel: input.currentSettings.telegramChannel,
    telegramGroup: input.currentSettings.telegramGroup,
    telegramSupport: input.currentSettings.telegramSupport,
    githubUrl: input.currentSettings.githubUrl,
  });

  const sessionSecret = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const metadata = {
    main_module: 'worker.mjs',
    compatibility_date: '2026-12-01',
    compatibility_flags: ['nodejs_compat'],
    bindings: [
      {type: 'kv_namespace', name: 'POMPNET_KV', namespace_id: kv.id},
      {type: 'plain_text', name: 'WS_PATH', text: wsPath},
      {type: 'plain_text', name: 'SERVER_HOST', text: workerHost},
      {type: 'plain_text', name: 'PROXY_IP', text: proxyIp},
      {type: 'secret_text', name: 'SESSION_SECRET', text: sessionSecret},
      ...(cleanBotToken ? [{type: 'secret_text', name: 'TELEGRAM_BOT_TOKEN', text: cleanBotToken}] : []),
      ...(cleanAdminChat ? [{type: 'plain_text', name: 'TELEGRAM_ADMIN_ID', text: cleanAdminChat}] : []),
    ],
  };

  const scriptForm = new FormData();
  scriptForm.append('metadata', new Blob([JSON.stringify(metadata)], {type: 'application/json'}));
  scriptForm.append(
    'worker.mjs',
    new Blob([workerCode], {type: 'application/javascript+module'}),
    'worker.mjs',
  );

  await cfEdgeFetch<unknown>(`/accounts/${accountId}/workers/scripts/${workerName}`, cfToken, {
    method: 'PUT',
    body: scriptForm,
  });
  steps.push({label: 'Edge Worker Published', detail: `Script "${workerName}" active`, status: 'done'});

  await cfEdgeFetch<unknown>(`/accounts/${accountId}/workers/scripts/${workerName}/subdomain`, cfToken, {
    method: 'POST',
    body: JSON.stringify({enabled: true}),
  });
  steps.push({label: 'Public Route Enabled', detail: panelUrl, status: 'done'});

  if (cleanBotToken) {
    try {
      const hookUrl = `${panelUrl}/api/telegram/webhook/${webhookSecret}`;
      await fetch(`https://api.telegram.org/bot${cleanBotToken}/setWebhook`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({url: hookUrl}),
        signal: AbortSignal.timeout(4500),
      });
    } catch {
      // Zero-lock fail-safe
    }
  }

  const sampleToken = seededClients[0]?.subToken || 'pm_vip';
  return {
    ok: true,
    mode: 'cloudflare',
    panelUrl,
    subExampleUrl: `${panelUrl}/sub/${sampleToken}`,
    adminUsername: adminUser,
    adminPassword: adminPass,
    workerName,
    accountId,
    kvNamespaceId: kv.id,
    steps,
  };
}
