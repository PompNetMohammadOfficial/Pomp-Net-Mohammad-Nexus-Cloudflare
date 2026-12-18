import type {ProxyNode, VpnClient} from '../types/panel.ts';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** idx).toFixed(idx >= 3 ? 2 : 1)} ${units[idx]}`;
}

export function formatUptime(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function getClientStatus(client: VpnClient): {
  key: 'active' | 'disabled' | 'over_quota' | 'expired';
  label: string;
} {
  if (!client.enabled) {
    return {key: 'disabled', label: 'Disabled'};
  }
  if (client.quotaBytes > 0 && client.usedBytes >= client.quotaBytes) {
    return {key: 'over_quota', label: 'Quota Reached'};
  }
  if (client.expiresAt && new Date(client.expiresAt).getTime() <= Date.now()) {
    return {key: 'expired', label: 'Expired'};
  }
  return {key: 'active', label: 'Active'};
}

export function getRemainingDaysLabel(expiresAt: string | null, lang: 'fa' | 'en' = 'en'): string {
  if (!expiresAt) return lang === 'fa' ? 'نامحدود' : 'Unlimited';
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return lang === 'fa' ? 'منقضی' : 'Expired';
  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return lang === 'fa' ? `${days} روز` : `${days}d left`;
}

function formatConfigRemark(nodeName: string, protoLabel: string, clientName: string): string {
  const normalized = nodeName.toLowerCase();
  const base = normalized.includes('pomp net') ? nodeName : `💎 Pomp Net Mohammad ⚡ ${nodeName}`;
  return `${base} [${protoLabel}] · ${clientName}`;
}

export function buildVlessLink(
  client: VpnClient,
  node: ProxyNode,
  defaultHost: string,
  earlyData = true,
): string {
  const params = new URLSearchParams();
  params.set('encryption', 'none');
  params.set('type', node.transport);
  params.set('security', node.tls ? 'tls' : 'none');

  if (node.tls) {
    params.set('sni', node.sni || defaultHost);
    params.set('fp', node.fingerprint || 'chrome');
    if (node.alpn) params.set('alpn', node.alpn);
  }

  if (node.transport === 'ws' || node.transport === 'xhttp') {
    params.set('host', node.host || defaultHost);
    const basePath = node.path || '/pompnet-ws';
    params.set('path', earlyData && !basePath.includes('ed=') ? `${basePath}?ed=2560` : basePath);
  } else if (node.transport === 'grpc') {
    params.set('serviceName', (node.path || '/pompnet-grpc').replace(/^\//, ''));
    params.set('mode', 'gun');
  }

  const remark = encodeURIComponent(formatConfigRemark(node.name, '⚡ VLESS', client.name));
  return `vless://${client.uuid}@${node.address}:${node.port}?${params.toString()}#${remark}`;
}

export function buildTrojanLink(
  client: VpnClient,
  node: ProxyNode,
  defaultHost: string,
  earlyData = true,
): string {
  const params = new URLSearchParams();
  params.set('type', node.transport);
  params.set('security', node.tls ? 'tls' : 'none');

  if (node.tls) {
    params.set('sni', node.sni || defaultHost);
    params.set('fp', node.fingerprint || 'chrome');
    if (node.alpn) params.set('alpn', node.alpn);
  }

  if (node.transport === 'ws' || node.transport === 'xhttp') {
    params.set('host', node.host || defaultHost);
    const basePath = node.path || '/pompnet-ws';
    params.set('path', earlyData && !basePath.includes('ed=') ? `${basePath}?ed=2560` : basePath);
  } else if (node.transport === 'grpc') {
    params.set('serviceName', (node.path || '/pompnet-grpc').replace(/^\//, ''));
  }

  const remark = encodeURIComponent(formatConfigRemark(node.name, '🛡️ Trojan', client.name));
  return `trojan://${encodeURIComponent(client.uuid)}@${node.address}:${node.port}?${params.toString()}#${remark}`;
}

export function buildSubscriptionUrl(subToken: string): string {
  if (typeof window === 'undefined') return `/sub/${subToken}`;
  return `${window.location.origin}/sub/${subToken}`;
}

export function telegramUrl(handle: string): string {
  const clean = handle.trim().replace(/^@/, '');
  return `https://t.me/${encodeURIComponent(clean)}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
