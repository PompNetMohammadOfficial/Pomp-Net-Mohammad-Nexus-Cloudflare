import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import sodium from 'libsodium-wrappers';
import {findCloudflareLocation} from './src/data/cloudflareLocations.ts';
import type {LiveDeployResult, PanelSettings, ProxyNode, VpnClient} from './src/types/panel.ts';

interface CloudflareApiResponse<T> {
  success: boolean;
  result: T;
  errors?: Array<{code: number; message: string}>;
}

export interface DirectDeployInput {
  cfApiToken: string;
  cfAccountId?: string;
  workerName: string;
  locationCode?: string;
  adminUser: string;
  adminPass: string;
  proxyIp: string;
  wsPath: string;
  telegramBotToken?: string;
  telegramAdminId?: string;
  currentSettings: PanelSettings;
  currentClients: VpnClient[];
  currentNodes: ProxyNode[];
}

export interface GitHubDeployInput extends DirectDeployInput {
  ghToken: string;
  repoName: string;
}

function hashPasswordPbkdf2(password: string): {salt: string; hash: string} {
  const saltBytes = crypto.randomBytes(16);
  const derived = crypto.pbkdf2Sync(password, saltBytes, 100000, 32, 'sha256');
  return {
    salt: saltBytes.toString('hex'),
    hash: derived.toString('hex'),
  };
}

function sanitizeSlug(raw: string, fallback: string): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);
  return clean.length >= 3 ? clean : fallback;
}

async function cfFetch<T>(
  endpoint: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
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
  let json: CloudflareApiResponse<T>;
  try {
    json = JSON.parse(text) as CloudflareApiResponse<T>;
  } catch {
    throw new Error(`Cloudflare API error (${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.ok || !json.success) {
    const errMsg = json.errors?.map((e) => `${e.code}: ${e.message}`).join('; ') || text.slice(0, 200);
    throw new Error(`Cloudflare API (${endpoint}): ${errMsg}`);
  }
  return json.result;
}

async function ghFetch<T>(
  endpoint: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('Accept', 'application/vnd.github+json');
  headers.set('User-Agent', 'PompNet-Mohammad-Deployer');
  headers.set('X-GitHub-Api-Version', '2022-11-28');
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`https://api.github.com${endpoint}`, {
    ...init,
    headers,
  });
  if (res.status === 204) {
    return undefined as T;
  }
  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = {message: text};
  }
  if (!res.ok) {
    const msg =
      typeof parsed === 'object' && parsed && 'message' in parsed
        ? String((parsed as {message: unknown}).message)
        : text.slice(0, 200);
    throw new Error(`GitHub API (${endpoint} -> ${res.status}): ${msg}`);
  }
  return parsed as T;
}

async function provisionCloudflareResources(
  cfApiToken: string,
  requestedAccountId: string | undefined,
  workerName: string,
  adminUser: string,
  adminPass: string,
  proxyIp: string,
  wsPath: string,
  currentSettings: PanelSettings,
  currentClients: VpnClient[],
  currentNodes: ProxyNode[],
  overrideGithubUrl?: string,
  telegramBotToken?: string,
  telegramAdminId?: string,
  locationCode?: string,
): Promise<{
  accountId: string;
  subdomain: string;
  kvNamespaceId: string;
  panelUrl: string;
  subExampleUrl: string;
  webhookSecret: string;
  steps: Array<{label: string; detail: string; status: 'done' | 'info'}>;
}> {
  const loc = findCloudflareLocation(locationCode);
  const steps: Array<{label: string; detail: string; status: 'done' | 'info'}> = [];

  await cfFetch<{id: string; status: string}>('/user/tokens/verify', cfApiToken);
  steps.push({label: 'Cloudflare Token Verified', detail: 'Bearer token authenticated', status: 'done'});

  const accounts = await cfFetch<Array<{id: string; name: string}>>('/accounts?per_page=20', cfApiToken);
  if (!accounts || accounts.length === 0) {
    throw new Error('No Cloudflare accounts accessible with this API token.');
  }
  const cleanAccountId = (requestedAccountId || '').trim();
  const targetAccount = cleanAccountId
    ? accounts.find((a) => a.id === cleanAccountId) || {id: cleanAccountId, name: 'Selected Account'}
    : accounts[0];
  const accountId = targetAccount.id;
  steps.push({
    label: 'Account Resolved',
    detail: `${targetAccount.name} (${accountId.slice(0, 8)}...)`,
    status: 'done',
  });

  let subdomain = '';
  try {
    const subRes = await cfFetch<{subdomain: string}>(`/accounts/${accountId}/workers/subdomain`, cfApiToken);
    subdomain = subRes.subdomain;
  } catch {
    const fallbackSlug = sanitizeSlug(`pompnet-${accountId.slice(0, 6)}`, 'pompnet-edge');
    try {
      const created = await cfFetch<{subdomain: string}>(`/accounts/${accountId}/workers/subdomain`, cfApiToken, {
        method: 'POST',
        body: JSON.stringify({subdomain: fallbackSlug}),
      });
      subdomain = created.subdomain;
    } catch {
      throw new Error(
        'Workers subdomain (*.workers.dev) is not initialized on this Cloudflare account. Open Cloudflare Dashboard -> Workers & Pages once to claim your free workers.dev subdomain.',
      );
    }
  }

  const workerHost = `${workerName}.${subdomain}.workers.dev`;
  const panelUrl = `https://${workerHost}`;
  steps.push({label: 'Workers Subdomain Ready', detail: workerHost, status: 'done'});

  const namespaces = await cfFetch<Array<{id: string; title: string}>>(
    `/accounts/${accountId}/storage/kv/namespaces?per_page=100`,
    cfApiToken,
  );
  let kv = namespaces.find((ns) => ns.title === 'POMPNET_KV');
  if (!kv) {
    kv = await cfFetch<{id: string; title: string}>(
      `/accounts/${accountId}/storage/kv/namespaces`,
      cfApiToken,
      {
        method: 'POST',
        body: JSON.stringify({title: 'POMPNET_KV'}),
      },
    );
  }
  steps.push({label: 'KV Namespace Provisioned', detail: `POMPNET_KV (${kv.id})`, status: 'done'});

  const adminCreds = hashPasswordPbkdf2(adminPass);
  const seededClients: VpnClient[] =
    currentClients.length > 0
      ? currentClients.map((c) => ({...c}))
      : [
          {
            id: 'cli_mohammad_vip',
            name: 'Mohammad-VIP',
            uuid: crypto.randomUUID(),
            subToken: `pm_${crypto.randomBytes(9).toString('base64url')}`,
            enabled: true,
            quotaBytes: 150 * 1024 ** 3,
            usedBytes: 0,
            uploadBytes: 0,
            downloadBytes: 0,
            expiresAt: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
            maxConnections: 4,
            createdAt: new Date().toISOString(),
            lastSeenAt: null,
            note: 'Primary Cloudflare Edge Line',
            protocol: 'both',
          },
        ];

  const seededNodes: ProxyNode[] = currentNodes.map((n, idx) => ({
    ...n,
    sni: workerHost,
    host: workerHost,
    path: wsPath,
    address: n.tag === 'Worker' ? workerHost : idx === 0 && locationCode ? loc.cleanIp : n.address,
  }));

  const cleanBotToken = (telegramBotToken || '').trim();
  const cleanAdminChat = (telegramAdminId || currentSettings.telegramBot?.adminChatId || '').trim();
  const webhookSecret =
    currentSettings.telegramBot?.webhookSecret || crypto.randomBytes(12).toString('hex');

  const seedPayload = {
    admin: {
      username: adminUser,
      salt: adminCreds.salt,
      passwordHash: adminCreds.hash,
      isDefault: adminUser === 'ADMIN_tanel9990' && adminPass === 'ADMIN_tanel999000',
    },
    settings: {
      ...currentSettings,
      serverHost: workerHost,
      wsPath,
      proxyIp: proxyIp || loc.proxyIp,
      routing: {
        ...currentSettings.routing,
        egressRegion: locationCode ? loc.countryCode : currentSettings.routing?.egressRegion || loc.countryCode,
      },
      githubUrl: overrideGithubUrl || currentSettings.githubUrl,
      telegramBot: {
        enabled: Boolean(cleanBotToken) || Boolean(currentSettings.telegramBot?.enabled),
        botTokenSet: Boolean(cleanBotToken),
        botTokenPreview: cleanBotToken ? `${cleanBotToken.slice(0, 6)}...` : '',
        adminChatId: cleanAdminChat,
        webhookSecret,
        notifyLogins: currentSettings.telegramBot?.notifyLogins !== false,
        notifyNewClients: currentSettings.telegramBot?.notifyNewClients !== false,
        allowPublicConfigCreation: Boolean(currentSettings.telegramBot?.allowPublicConfigCreation),
        trialQuotaGb: currentSettings.telegramBot?.trialQuotaGb ?? 10,
        trialDays: currentSettings.telegramBot?.trialDays ?? 7,
      },
    },
    clients: seededClients,
    nodes: seededNodes,
    logs: [
      {
        id: `log_${crypto.randomBytes(4).toString('hex')}`,
        timestamp: new Date().toISOString(),
        type: 'system',
        message: `Live panel provisioned on ${workerHost} by Pomp Net Mohammad Auto-Deployer`,
      },
    ],
  };

  const kvPutRes = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${kv.id}/values/pompnet%3Adb%3Av1`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${cfApiToken}`,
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
          Authorization: `Bearer ${cfApiToken}`,
          'Content-Type': 'text/plain; charset=utf-8',
        },
        body: cleanBotToken,
      },
    );
  }

  steps.push({
    label: 'Database & Credentials Seeded',
    detail: `User "${adminUser}" initialized in POMPNET_KV`,
    status: 'done',
  });

  const sampleToken = seededClients[0]?.subToken || 'pompnet_vip_mohammad01';
  return {
    accountId,
    subdomain,
    kvNamespaceId: kv.id,
    panelUrl,
    subExampleUrl: `${panelUrl}/sub/${sampleToken}`,
    webhookSecret,
    steps,
  };
}

function walkFiles(dirPath: string, rootDir: string, out: string[] = []): string[] {
  const entries = fs.readdirSync(dirPath, {withFileTypes: true});
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, rootDir, out);
    } else if (entry.isFile()) {
      const rel = `/${path.relative(rootDir, full).replaceAll(path.sep, '/')}`;
      out.push(rel);
    }
  }
  return out;
}

export async function deployToCloudflareLive(input: DirectDeployInput): Promise<LiveDeployResult> {
  const cfToken = input.cfApiToken.trim();
  if (cfToken.length < 16) {
    throw new Error('Valid Cloudflare API Token is required.');
  }
  const workerName = sanitizeSlug(input.workerName || '', 'pomp-net-mohammad');
  const adminUser = (input.adminUser || '').trim() || 'ADMIN_tanel9990';
  const adminPass = input.adminPass && input.adminPass.length > 0 ? input.adminPass : 'ADMIN_tanel999000';
  if (adminUser.length < 3 || adminUser.length > 32) {
    throw new Error('Admin username must be between 3 and 32 characters.');
  }
  if (adminPass.length < 4 || adminPass.length > 64) {
    throw new Error('Admin password must be between 4 and 64 characters.');
  }
  const wsPath = input.wsPath.trim().startsWith('/') ? input.wsPath.trim() : `/${input.wsPath.trim()}`;
  const loc = findCloudflareLocation(input.locationCode);
  const proxyIp = (input.proxyIp || loc.proxyIp).trim() || loc.proxyIp;

  const prov = await provisionCloudflareResources(
    cfToken,
    input.cfAccountId,
    workerName,
    adminUser,
    adminPass,
    proxyIp,
    wsPath,
    input.currentSettings,
    input.currentClients,
    input.currentNodes,
    undefined,
    input.telegramBotToken,
    input.telegramAdminId,
    input.locationCode,
  );
  const steps = [...prov.steps];

  // Ensure frontend dist/ bundle exists
  const distDir = path.resolve(process.cwd(), 'dist');
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    const {build} = await import('vite');
    await build({logLevel: 'silent'});
  }
  const relFiles = walkFiles(distDir, distDir);
  if (relFiles.length === 0) {
    throw new Error('Frontend build (dist/) is empty.');
  }

  // Build Cloudflare Workers Assets Manifest
  const manifest: Record<string, {hash: string; size: number}> = {};
  const hashToBuffer = new Map<string, Buffer>();
  for (const rel of relFiles) {
    const abs = path.resolve(distDir, rel.slice(1));
    if (!abs.startsWith(distDir + path.sep)) continue;
    const buf = fs.readFileSync(abs);
    const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32);
    manifest[rel] = {hash, size: buf.byteLength};
    hashToBuffer.set(hash, buf);
  }

  const sessionRes = await cfFetch<{jwt: string; buckets?: string[][]}>(
    `/accounts/${prov.accountId}/workers/scripts/${workerName}/assets-upload-session`,
    cfToken,
    {
      method: 'POST',
      body: JSON.stringify({manifest}),
    },
  );

  let completionJwt = sessionRes.jwt;
  const buckets = sessionRes.buckets || [];
  for (const bucket of buckets) {
    const formData = new FormData();
    for (const hash of bucket) {
      const buf = hashToBuffer.get(hash);
      if (!buf) continue;
      formData.append(hash, buf.toString('base64'));
    }
    const uploadRes = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${prov.accountId}/workers/assets/upload?base64=true`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${completionJwt}`,
        },
        body: formData,
      },
    );
    const uploadJson = (await uploadRes.json()) as CloudflareApiResponse<{jwt?: string}>;
    if (!uploadRes.ok || !uploadJson.success) {
      throw new Error(`Cloudflare Assets upload failed: ${JSON.stringify(uploadJson.errors || uploadJson)}`);
    }
    if (uploadJson.result?.jwt) {
      completionJwt = uploadJson.result.jwt;
    }
  }
  steps.push({
    label: 'Static Panel UI Uploaded',
    detail: `${relFiles.length} asset files synced to Cloudflare edge`,
    status: 'done',
  });

  // Compile worker/index.ts to single ESM bundle in memory
  const workerEntry = path.resolve(process.cwd(), 'worker/index.ts');
  const compiled = await esbuild.build({
    entryPoints: [workerEntry],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    external: ['cloudflare:sockets'],
  });
  const workerCode = compiled.outputFiles?.[0]?.text;
  if (!workerCode) {
    throw new Error('Failed to bundle worker/index.ts');
  }

  const workerHost = `${workerName}.${prov.subdomain}.workers.dev`;
  const sessionSecret = crypto.randomBytes(32).toString('hex');
  const metadata = {
    main_module: 'worker.mjs',
    compatibility_date: '2026-12-01',
    compatibility_flags: ['nodejs_compat'],
    assets: {
      jwt: completionJwt,
      config: {
        not_found_handling: 'single-page-application',
        run_worker_first: ['/api/*', '/sub/*', `${wsPath}*`],
      },
    },
    bindings: [
      {type: 'assets', name: 'ASSETS'},
      {type: 'kv_namespace', name: 'POMPNET_KV', namespace_id: prov.kvNamespaceId},
      {type: 'plain_text', name: 'WS_PATH', text: wsPath},
      {type: 'plain_text', name: 'SERVER_HOST', text: workerHost},
      {type: 'plain_text', name: 'PROXY_IP', text: proxyIp},
      {type: 'secret_text', name: 'SESSION_SECRET', text: sessionSecret},
      ...(input.telegramBotToken?.trim()
        ? [{type: 'secret_text', name: 'TELEGRAM_BOT_TOKEN', text: input.telegramBotToken.trim()}]
        : []),
      ...(input.telegramAdminId?.trim()
        ? [{type: 'plain_text', name: 'TELEGRAM_ADMIN_ID', text: input.telegramAdminId.trim()}]
        : []),
    ],
  };

  const scriptForm = new FormData();
  scriptForm.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], {type: 'application/json'}),
  );
  scriptForm.append(
    'worker.mjs',
    new Blob([workerCode], {type: 'application/javascript+module'}),
    'worker.mjs',
  );

  await cfFetch<unknown>(
    `/accounts/${prov.accountId}/workers/scripts/${workerName}`,
    cfToken,
    {
      method: 'PUT',
      body: scriptForm,
    },
  );
  steps.push({label: 'Worker Engine Published', detail: `Script "${workerName}" live on Cloudflare`, status: 'done'});

  await cfFetch<unknown>(
    `/accounts/${prov.accountId}/workers/scripts/${workerName}/subdomain`,
    cfToken,
    {
      method: 'POST',
      body: JSON.stringify({enabled: true}),
    },
  );
  steps.push({label: 'Public workers.dev Route Active', detail: prov.panelUrl, status: 'done'});

  if (input.telegramBotToken?.trim()) {
    try {
      const hookUrl = `${prov.panelUrl}/api/telegram/webhook/${prov.webhookSecret}`;
      const hookRes = await fetch(
        `https://api.telegram.org/bot${input.telegramBotToken.trim()}/setWebhook`,
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({url: hookUrl}),
          signal: AbortSignal.timeout(4500),
        },
      );
      if (hookRes.ok) {
        steps.push({
          label: 'Telegram Bot Webhook Linked',
          detail: `/api/telegram/webhook/${prov.webhookSecret.slice(0, 6)}...`,
          status: 'done',
        });
      }
    } catch {
      // Zero-lock fail-safe: ignore Telegram outage during deploy
    }
  }

  return {
    ok: true,
    mode: 'cloudflare',
    panelUrl: prov.panelUrl,
    subExampleUrl: prov.subExampleUrl,
    adminUsername: adminUser,
    adminPassword: adminPass,
    workerName,
    accountId: prov.accountId,
    kvNamespaceId: prov.kvNamespaceId,
    steps,
  };
}

function collectSourceFilesForGitHub(
  rootDir: string,
  wranglerTomlOverride: string,
): Array<{path: string; contentB64: string}> {
  const skipDirs = new Set(['node_modules', 'dist', '.git', 'data', '.aistudio']);
  const skipFiles = new Set(['.env', 'package-lock.json']);
  const files: Array<{path: string; contentB64: string}> = [];

  const walk = (dir: string) => {
    const entries = fs.readdirSync(dir, {withFileTypes: true});
    for (const entry of entries) {
      if (skipDirs.has(entry.name) || skipFiles.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const rel = path.relative(rootDir, full).replaceAll(path.sep, '/');
        if (rel === 'wrangler.toml') {
          files.push({
            path: rel,
            contentB64: Buffer.from(wranglerTomlOverride, 'utf8').toString('base64'),
          });
        } else {
          const stat = fs.statSync(full);
          if (stat.size <= 5 * 1024 * 1024) {
            files.push({
              path: rel,
              contentB64: fs.readFileSync(full).toString('base64'),
            });
          }
        }
      }
    }
  };

  walk(rootDir);
  return files;
}

async function encryptGitHubSecret(publicKeyB64: string, secretValue: string): Promise<string> {
  await sodium.ready;
  const binKey = sodium.from_base64(publicKeyB64, sodium.base64_variants.ORIGINAL);
  const binSec = sodium.from_string(secretValue);
  const encrypted = sodium.crypto_box_seal(binSec, binKey);
  return sodium.to_base64(encrypted, sodium.base64_variants.ORIGINAL);
}

export async function deployToGitHubLive(input: GitHubDeployInput): Promise<LiveDeployResult> {
  const ghToken = input.ghToken.trim();
  const cfToken = input.cfApiToken.trim();
  if (ghToken.length < 16) {
    throw new Error('Valid GitHub Personal Access Token is required.');
  }
  if (cfToken.length < 16) {
    throw new Error('Valid Cloudflare API Token is required so GitHub Actions can deploy your Worker.');
  }

  const workerName = sanitizeSlug(input.workerName, 'pomp-net-mohammad');
  const repoName = sanitizeSlug(input.repoName, 'pomp-net-mohammad');
  const adminUser = input.adminUser.trim();
  const adminPass = input.adminPass;
  if (adminUser.length < 3 || adminUser.length > 32) {
    throw new Error('Admin username must be between 3 and 32 characters.');
  }
  if (adminPass.length < 4 || adminPass.length > 64) {
    throw new Error('Admin password must be between 4 and 64 characters.');
  }
  const wsPath = input.wsPath.trim().startsWith('/') ? input.wsPath.trim() : `/${input.wsPath.trim()}`;
  const proxyIp = input.proxyIp.trim() || 'cdn.xn--b6gac.eu.org';

  // 1. Verify GitHub account
  const ghUser = await ghFetch<{login: string}>('/user', ghToken);
  const owner = ghUser.login;
  const repoUrl = `https://github.com/${owner}/${repoName}`;
  const steps: Array<{label: string; detail: string; status: 'done' | 'info'}> = [
    {label: 'GitHub Account Verified', detail: `${owner} (${repoUrl})`, status: 'done'},
  ];

  // 2. Provision Cloudflare KV + Seed DB with custom credentials
  const prov = await provisionCloudflareResources(
    cfToken,
    input.cfAccountId,
    workerName,
    adminUser,
    adminPass,
    proxyIp,
    wsPath,
    input.currentSettings,
    input.currentClients,
    input.currentNodes,
    repoUrl,
    input.telegramBotToken,
    input.telegramAdminId,
  );
  steps.push(...prov.steps);

  // 3. Ensure GitHub repository exists
  let defaultBranch = 'main';
  let repoExists = true;
  try {
    const repoInfo = await ghFetch<{default_branch: string}>(`/repos/${owner}/${repoName}`, ghToken);
    defaultBranch = repoInfo.default_branch || 'main';
  } catch {
    repoExists = false;
  }

  if (!repoExists) {
    const createdRepo = await ghFetch<{default_branch: string}>('/user/repos', ghToken, {
      method: 'POST',
      body: JSON.stringify({
        name: repoName,
        private: false,
        auto_init: true,
        description: 'Pomp Net Mohammad — Cloudflare Workers VLESS & Trojan Panel',
      }),
    });
    defaultBranch = createdRepo.default_branch || 'main';
    await new Promise((r) => setTimeout(r, 1500));
    steps.push({label: 'GitHub Repository Created', detail: repoUrl, status: 'done'});
  } else {
    steps.push({label: 'GitHub Repository Found', detail: repoUrl, status: 'done'});
  }

  // Ensure branch head exists
  let baseCommitSha = '';
  try {
    const refRes = await ghFetch<{object: {sha: string}}>(
      `/repos/${owner}/${repoName}/git/ref/heads/${defaultBranch}`,
      ghToken,
    );
    baseCommitSha = refRes.object.sha;
  } catch {
    await ghFetch<unknown>(`/repos/${owner}/${repoName}/contents/README.md`, ghToken, {
      method: 'PUT',
      body: JSON.stringify({
        message: 'chore: initialize Pomp Net Mohammad repository',
        content: Buffer.from(`# Pomp Net Mohammad\n\nDeployed via Auto-Deployer.\n`).toString('base64'),
      }),
    });
    const refRes = await ghFetch<{object: {sha: string}}>(
      `/repos/${owner}/${repoName}/git/ref/heads/${defaultBranch}`,
      ghToken,
    );
    baseCommitSha = refRes.object.sha;
  }

  const baseCommit = await ghFetch<{tree: {sha: string}}>(
    `/repos/${owner}/${repoName}/git/commits/${baseCommitSha}`,
    ghToken,
  );

  // 4. Push project source files + real wrangler.toml via Git Data API
  const workerHost = `${workerName}.${prov.subdomain}.workers.dev`;
  const customWranglerToml = `name = "${workerName}"
main = "worker/index.ts"
compatibility_date = "2026-12-01"
compatibility_flags = ["nodejs_compat"]
workers_dev = true

[assets]
directory = "./dist"
binding = "ASSETS"
not_found_handling = "single-page-application"
run_worker_first = ["/api/*", "/sub/*", "${wsPath}*"]

[[kv_namespaces]]
binding = "POMPNET_KV"
id = "${prov.kvNamespaceId}"

[vars]
WS_PATH = "${wsPath}"
SERVER_HOST = "${workerHost}"
PROXY_IP = "${proxyIp}"
`;

  const sourceFiles = collectSourceFilesForGitHub(process.cwd(), customWranglerToml);
  const treeItems: Array<{path: string; mode: '100644'; type: 'blob'; sha: string}> = [];

  for (let i = 0; i < sourceFiles.length; i += 8) {
    const chunk = sourceFiles.slice(i, i + 8);
    const createdBlobs = await Promise.all(
      chunk.map(async (f) => {
        const blob = await ghFetch<{sha: string}>(`/repos/${owner}/${repoName}/git/blobs`, ghToken, {
          method: 'POST',
          body: JSON.stringify({
            content: f.contentB64,
            encoding: 'base64',
          }),
        });
        return {path: f.path, mode: '100644' as const, type: 'blob' as const, sha: blob.sha};
      }),
    );
    treeItems.push(...createdBlobs);
  }

  const newTree = await ghFetch<{sha: string}>(`/repos/${owner}/${repoName}/git/trees`, ghToken, {
    method: 'POST',
    body: JSON.stringify({
      base_tree: baseCommit.tree.sha,
      tree: treeItems,
    }),
  });

  const newCommit = await ghFetch<{sha: string}>(`/repos/${owner}/${repoName}/git/commits`, ghToken, {
    method: 'POST',
    body: JSON.stringify({
      message: `deploy: configure Pomp Net Mohammad (${workerHost})`,
      tree: newTree.sha,
      parents: [baseCommitSha],
    }),
  });

  await ghFetch<unknown>(`/repos/${owner}/${repoName}/git/refs/heads/${defaultBranch}`, ghToken, {
    method: 'PATCH',
    body: JSON.stringify({sha: newCommit.sha, force: true}),
  });
  steps.push({
    label: 'Source & wrangler.toml Pushed',
    detail: `${sourceFiles.length} files committed to ${defaultBranch}`,
    status: 'done',
  });

  // 5. Upload encrypted GitHub Actions Secrets
  const pubKey = await ghFetch<{key_id: string; key: string}>(
    `/repos/${owner}/${repoName}/actions/secrets/public-key`,
    ghToken,
  );
  const secretsToSet: Array<[string, string]> = [
    ['CLOUDFLARE_API_TOKEN', cfToken],
    ['CLOUDFLARE_ACCOUNT_ID', prov.accountId],
    ...(input.telegramBotToken?.trim()
      ? [['TELEGRAM_BOT_TOKEN', input.telegramBotToken.trim()] as [string, string]]
      : []),
    ...(input.telegramAdminId?.trim()
      ? [['TELEGRAM_ADMIN_ID', input.telegramAdminId.trim()] as [string, string]]
      : []),
  ];
  for (const [secretName, secretVal] of secretsToSet) {
    const encryptedValue = await encryptGitHubSecret(pubKey.key, secretVal);
    await ghFetch<unknown>(`/repos/${owner}/${repoName}/actions/secrets/${secretName}`, ghToken, {
      method: 'PUT',
      body: JSON.stringify({
        encrypted_value: encryptedValue,
        key_id: pubKey.key_id,
      }),
    });
  }
  steps.push({
    label: 'GitHub Actions Secrets Encrypted',
    detail: secretsToSet.map(([k]) => k).join(', '),
    status: 'done',
  });

  // 6. Trigger workflow dispatch (push already triggers on main, dispatch guarantees immediate run)
  try {
    await ghFetch<unknown>(
      `/repos/${owner}/${repoName}/actions/workflows/deploy-cloudflare.yml/dispatches`,
      ghToken,
      {
        method: 'POST',
        body: JSON.stringify({ref: defaultBranch}),
      },
    );
    steps.push({
      label: 'GitHub Actions Deploy Triggered',
      detail: 'Workflow running on GitHub Ubuntu runner',
      status: 'done',
    });
  } catch {
    steps.push({
      label: 'Push Triggered Workflow',
      detail: 'Workflow starts automatically from main branch push',
      status: 'info',
    });
  }

  return {
    ok: true,
    mode: 'github',
    panelUrl: prov.panelUrl,
    subExampleUrl: prov.subExampleUrl,
    adminUsername: adminUser,
    adminPassword: adminPass,
    workerName,
    accountId: prov.accountId,
    kvNamespaceId: prov.kvNamespaceId,
    githubRepoUrl: repoUrl,
    githubActionsUrl: `${repoUrl}/actions`,
    steps,
  };
}

export async function buildSingleWorkerBundle(settings: PanelSettings): Promise<string> {
  const workerEntry = path.resolve(process.cwd(), 'worker/index.ts');
  const compiled = await esbuild.build({
    entryPoints: [workerEntry],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: false,
    external: ['cloudflare:sockets'],
  });
  const code = compiled.outputFiles?.[0]?.text;
  if (!code) {
    throw new Error('Failed to bundle worker/index.ts');
  }
  const banner = [
    `// ============================================================================`,
    `// ${settings.brandName} — Single-File Cloudflare Worker (_worker.js)`,
    `// Coded by Pomp Net Mohammad Team | ${settings.telegramChannel} | ${settings.telegramSupport}`,
    `// Bindings: POMPNET_KV (KV Namespace) or POMPNET_DB (D1), optional ASSETS`,
    `// Default Env Vars: WS_PATH=${settings.wsPath}, PROXY_IP=${settings.proxyIp}`,
    `// ============================================================================`,
    ``,
  ].join('\n');
  return banner + code;
}

export interface MirrorPublishInput {
  ghToken: string;
  repo: string; // owner/repo
  branch: string;
  entries: Array<{clientName: string; subToken: string; base64Payload: string}>;
}

export async function publishGitHubSubMirror(
  input: MirrorPublishInput,
): Promise<{
  repo: string;
  branch: string;
  syncedAt: string;
  mirrors: Array<{clientName: string; subToken: string; rawUrl: string}>;
}> {
  const ghToken = input.ghToken.trim();
  if (ghToken.length < 16) {
    throw new Error('Valid GitHub Personal Access Token is required.');
  }
  const repoClean = input.repo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '').replace(/\/+$/, '');
  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repoClean)) {
    throw new Error('Repository must be in "owner/repo" format.');
  }
  const branchClean = input.branch.trim() || 'main';
  if (!/^[a-zA-Z0-9._/-]{1,64}$/.test(branchClean)) {
    throw new Error('Invalid branch name.');
  }

  const mirrors: Array<{clientName: string; subToken: string; rawUrl: string}> = [];
  for (const item of input.entries) {
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(item.subToken)) continue;
    const filePath = `subs/${item.subToken}.txt`;
    let existingSha: string | undefined;
    try {
      const existing = await ghFetch<{sha: string}>(
        `/repos/${repoClean}/contents/${filePath}?ref=${encodeURIComponent(branchClean)}`,
        ghToken,
      );
      existingSha = existing.sha;
    } catch {
      existingSha = undefined;
    }

    await ghFetch<unknown>(`/repos/${repoClean}/contents/${filePath}`, ghToken, {
      method: 'PUT',
      body: JSON.stringify({
        message: `mirror: sync subscription ${item.clientName}`,
        content: Buffer.from(item.base64Payload, 'utf8').toString('base64'),
        branch: branchClean,
        ...(existingSha ? {sha: existingSha} : {}),
      }),
    });

    mirrors.push({
      clientName: item.clientName,
      subToken: item.subToken,
      rawUrl: `https://raw.githubusercontent.com/${repoClean}/${branchClean}/${filePath}`,
    });
  }

  return {
    repo: repoClean,
    branch: branchClean,
    syncedAt: new Date().toISOString(),
    mirrors,
  };
}

