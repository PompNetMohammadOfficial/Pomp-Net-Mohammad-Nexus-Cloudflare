import React, {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {Check, Copy, ExternalLink, QrCode, X} from 'lucide-react';
import type {ProxyNode, VpnClient} from '../types/panel.ts';
import {buildSubscriptionUrl, buildTrojanLink, buildVlessLink, copyText} from '../utils/format.ts';

interface QrModalProps {
  client: VpnClient | null;
  nodes: ProxyNode[];
  serverHost: string;
  onClose: () => void;
}

export const QrModal: React.FC<QrModalProps> = ({client, nodes, serverHost, onClose}) => {
  const [selectedMode, setSelectedMode] = useState<'sub' | string>('sub');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const enabledNodes = nodes.filter((n) => n.enabled);
  const subUrl = client ? buildSubscriptionUrl(client.subToken) : '';

  const activeUri =
    !client
      ? ''
      : selectedMode === 'sub'
        ? subUrl
        : (() => {
            const node = enabledNodes.find((n) => n.id === selectedMode) || enabledNodes[0];
            if (!node) return subUrl;
            return node.protocol === 'trojan'
              ? buildTrojanLink(client, node, serverHost)
              : buildVlessLink(client, node, serverHost);
          })();

  useEffect(() => {
    if (!activeUri) return;
    let cancelled = false;
    QRCode.toDataURL(activeUri, {
      width: 240,
      margin: 2,
      color: {
        dark: '#070b16',
        light: '#f8fafc',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [activeUri]);

  if (!client) return null;

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    }
  };

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Client Subscription QR"
    >
      <div className="w-full max-w-2xl rounded-2xl neon-panel-surface neon-panel-glow overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-amber-500/20">
          <div className="flex items-center gap-3 min-w-0">
            <QrCode className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-100 truncate">
                {client.name} · Universal Sub &amp; VLESS/Trojan QR
              </h3>
              <p className="text-xs text-sky-100 font-mono truncate">{client.uuid}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-sky-100 hover:text-white hover:bg-amber-500/15 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-4 items-start">
          <div className="flex flex-col items-center gap-3">
            <div className="w-60 h-60 rounded-xl bg-[#f8fafc] p-2 flex items-center justify-center border border-amber-400/45 shadow-[0_0_24px_rgba(245,158,11,0.28)]">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR code for ${client.name}`} className="w-full h-full rounded-lg" />
              ) : (
                <span className="text-xs text-slate-800 font-medium">Generating QR...</span>
              )}
            </div>
            <p className="text-xs text-center text-sky-100">
              Scan with v2rayNG, Hiddify, Shadowrocket, or Clash Meta
            </p>
          </div>

          <div className="flex flex-col gap-4 min-w-0">
            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-2">
                QR Target Source
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedMode('sub')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedMode === 'sub'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white'
                      : 'bg-[#030614]/44 text-slate-200 hover:bg-amber-500/15 border border-amber-500/20'
                  }`}
                >
                  Universal Sub Link
                </button>
                {enabledNodes.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedMode(node.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedMode === node.id
                        ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white'
                        : 'bg-[#030614]/44 text-slate-200 hover:bg-amber-500/15 border border-amber-500/20'
                    }`}
                  >
                    {node.name} ({(node.protocol || 'vless').toUpperCase()})
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
                Active URI
              </label>
              <div className="flex items-center gap-2 bg-[#030614]/44 border border-amber-500/25 rounded-xl px-3 py-2.5">
                <code className="text-xs text-sky-200 truncate flex-1">{activeUri}</code>
                <button
                  type="button"
                  onClick={() => handleCopy('active', activeUri)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'active' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'active' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-amber-100/85 mb-2">
                Client Format Endpoints
              </span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  {label: 'v2rayNG (Base64)', suffix: '?format=v2rayng'},
                  {label: 'Xray JSON (vJSON)', suffix: '?format=vjson'},
                  {label: 'Clash Meta YAML', suffix: '?format=clash'},
                  {label: 'sing-box JSON', suffix: '?format=singbox'},
                  {label: 'Raw URI List', suffix: '?format=raw'},
                ].map((fmt) => {
                  const url = `${subUrl}${fmt.suffix}`;
                  return (
                    <button
                      key={fmt.suffix}
                      type="button"
                      onClick={() => handleCopy(fmt.suffix, url)}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#030614]/44 hover:bg-sky-500/15 border border-sky-400/20 text-xs text-slate-200 transition-colors cursor-pointer"
                    >
                      <span className="truncate">{fmt.label}</span>
                      {copiedKey === fmt.suffix ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-amber-500/15">
              <a
                href={subUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Client Web Portal
              </a>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#030614]/44 hover:bg-slate-800 border border-slate-700/50 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
