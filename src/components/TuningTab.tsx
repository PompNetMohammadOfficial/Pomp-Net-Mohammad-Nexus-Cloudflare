import React, {useState} from 'react';
import {AlertTriangle, ArrowLeftRight, Flame, Globe2, Save, Shield, ShieldAlert, Sparkles, Wifi, Zap} from 'lucide-react';
import type {PanelLang, Translations} from '../i18n/translations.ts';
import type {PanelSettings, TlsFingerprint} from '../types/panel.ts';

interface TuningTabProps {
  settings: PanelSettings;
  t: Translations;
  lang: PanelLang;
  onSaveTuning: (payload: Partial<PanelSettings>) => Promise<void>;
}

export const TuningTab: React.FC<TuningTabProps> = ({settings, t, onSaveTuning}) => {
  const [enableVless, setEnableVless] = useState(settings.enableVless);
  const [enableTrojan, setEnableTrojan] = useState(settings.enableTrojan);
  const [killSwitch, setKillSwitch] = useState(settings.killSwitch);
  const [camouflageUrl, setCamouflageUrl] = useState(settings.camouflageUrl);
  const [proxyIpPool, setProxyIpPool] = useState(settings.proxyIp || 'cdn.xn--b6gac.eu.org');

  const [wsEarlyData, setWsEarlyData] = useState(settings.wsEarlyData !== false);
  const [muxEnabled, setMuxEnabled] = useState(Boolean(settings.muxEnabled));
  const [muxConcurrency, setMuxConcurrency] = useState(settings.muxConcurrency || 8);
  const [defaultFingerprint, setDefaultFingerprint] = useState<TlsFingerprint>(
    settings.defaultFingerprint || 'chrome',
  );
  const [defaultAlpn, setDefaultAlpn] = useState(settings.defaultAlpn || 'h2,http/1.1');
  const [tlsMask, setTlsMask] = useState(settings.tlsMask || 'modern');

  const [fragEnabled, setFragEnabled] = useState(settings.fragment.enabled);
  const [fragPackets, setFragPackets] = useState(settings.fragment.packets);
  const [fragLength, setFragLength] = useState(settings.fragment.length);
  const [fragInterval, setFragInterval] = useState(settings.fragment.interval);

  const [remoteDns, setRemoteDns] = useState(settings.routing.remoteDns);
  const [bypassIran, setBypassIran] = useState(settings.routing.bypassIran);
  const [blockAds, setBlockAds] = useState(settings.routing.blockAds);
  const [aiRouting, setAiRouting] = useState(settings.routing.aiRouting !== false);
  const [warpEnabled, setWarpEnabled] = useState(settings.routing.warpEnabled);
  const [warpLicenseKey, setWarpLicenseKey] = useState(settings.routing.warpLicenseKey);
  const [egressRegion, setEgressRegion] = useState(settings.routing.egressRegion || 'auto');

  const [chainEnabled, setChainEnabled] = useState(Boolean(settings.chainProxy?.enabled));
  const [chainType, setChainType] = useState<'socks5' | 'http'>(settings.chainProxy?.type || 'socks5');
  const [chainServer, setChainServer] = useState(settings.chainProxy?.server || '');
  const [chainPort, setChainPort] = useState(String(settings.chainProxy?.port || 1080));
  const [chainUser, setChainUser] = useState(settings.chainProxy?.username || '');
  const [chainPass, setChainPass] = useState(settings.chainProxy?.password || '');

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const applyPreset = (
    preset: 'speed' | 'antiban' | 'stealth' | 'mci' | 'mtn' | 'tci' | 'rightel',
  ) => {
    if (preset === 'speed') {
      setWsEarlyData(true);
      setFragEnabled(false);
      setMuxEnabled(false);
      setDefaultFingerprint('chrome');
      setWarpEnabled(false);
      setBypassIran(true);
      setBlockAds(true);
    } else if (preset === 'antiban') {
      setWsEarlyData(true);
      setFragEnabled(true);
      setFragPackets('tlshello');
      setFragLength('10-30');
      setFragInterval('10-20');
      setMuxEnabled(true);
      setMuxConcurrency(8);
      setDefaultFingerprint('randomized');
      setBypassIran(true);
      setBlockAds(true);
      setEnableVless(true);
      setEnableTrojan(true);
    } else if (preset === 'mci') {
      // همراه اول (MCI)
      setWsEarlyData(true);
      setFragEnabled(true);
      setFragPackets('tlshello');
      setFragLength('10-30');
      setFragInterval('10-20');
      setDefaultFingerprint('chrome');
      setMuxEnabled(true);
      setMuxConcurrency(8);
      setEgressRegion('fra');
      setBypassIran(true);
      setBlockAds(true);
    } else if (preset === 'mtn') {
      // ایرانسل (Irancell)
      setWsEarlyData(true);
      setFragEnabled(true);
      setFragPackets('1-3');
      setFragLength('50-100');
      setFragInterval('15-25');
      setDefaultFingerprint('ios');
      setMuxEnabled(true);
      setMuxConcurrency(8);
      setEgressRegion('ams');
      setBypassIran(true);
      setBlockAds(true);
    } else if (preset === 'tci') {
      // مخابرات و اینترنت ثابت (TCI / ADSL / Fiber)
      setWsEarlyData(true);
      setFragEnabled(true);
      setFragPackets('tlshello');
      setFragLength('100-200');
      setFragInterval('5-15');
      setDefaultFingerprint('firefox');
      setMuxEnabled(false);
      setEgressRegion('hel');
      setBypassIran(true);
      setBlockAds(true);
    } else if (preset === 'rightel') {
      // رایتل (RighTel)
      setWsEarlyData(true);
      setFragEnabled(true);
      setFragPackets('1-3');
      setFragLength('20-50');
      setFragInterval('10-20');
      setDefaultFingerprint('randomized');
      setMuxEnabled(true);
      setEgressRegion('fra');
      setBypassIran(true);
      setBlockAds(true);
    } else {
      setWsEarlyData(true);
      setFragEnabled(true);
      setFragPackets('1-3');
      setFragLength('50-100');
      setFragInterval('15-25');
      setMuxEnabled(true);
      setDefaultFingerprint('ios');
      setWarpEnabled(true);
      setRemoteDns('https://1.1.1.1/dns-query');
      setCamouflageUrl('https://www.cloudflare.com');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      await onSaveTuning({
        enableVless,
        enableTrojan,
        killSwitch,
        camouflageUrl: camouflageUrl.trim(),
        proxyIp: proxyIpPool.trim(),
        wsEarlyData,
        muxEnabled,
        muxConcurrency: Number(muxConcurrency) || 8,
        defaultFingerprint,
        defaultAlpn,
        tlsMask,
        fragment: {
          enabled: fragEnabled,
          packets: fragPackets.trim() || 'tlshello',
          length: fragLength.trim() || '100-200',
          interval: fragInterval.trim() || '10-20',
        },
        routing: {
          remoteDns: remoteDns.trim() || 'https://1.1.1.1/dns-query',
          bypassIran,
          blockAds,
          aiRouting,
          warpEnabled,
          warpLicenseKey: warpLicenseKey.trim(),
          egressRegion,
        },
        chainProxy: {
          enabled: chainEnabled,
          type: chainType,
          server: chainServer.trim(),
          port: Number(chainPort) || 1080,
          username: chainUser.trim(),
          password: chainPass,
        },
      });
      setSavedMsg(t.tuning.saved);
      setTimeout(() => setSavedMsg(''), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="neon-panel-surface rounded-2xl p-4 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="text-base font-bold text-white">{t.tuning.title}</h2>
              <p className="text-xs text-sky-100 mt-0.5">{t.tuning.sub}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {savedMsg && <span className="text-xs font-medium text-emerald-400">{savedMsg}</span>}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {t.tuning.saveBtn}
            </button>
          </div>
        </div>

        {/* One-Click Speed & Anti-Ban Presets */}
        <div className="pt-3 border-t border-amber-500/20">
          <div className="text-xs font-semibold text-amber-100/85 mb-2.5">{t.tuning.presetsTitle}</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => applyPreset('speed')}
              className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#030614]/44 hover:bg-amber-500/15 border border-amber-500/30 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Zap className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{t.tuning.presetSpeed}</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset('antiban')}
              className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#030614]/44 hover:bg-orange-500/15 border border-orange-500/35 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-orange-400 shrink-0" />
              <span>{t.tuning.presetAntiBan}</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset('stealth')}
              className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#030614]/44 hover:bg-sky-500/15 border border-sky-400/30 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Flame className="w-4 h-4 text-sky-400 shrink-0" />
              <span>{t.tuning.presetStealth}</span>
            </button>
          </div>
        </div>

        {/* Pomp Net Iranian Operator Profiles */}
        <div className="pt-3 border-t border-amber-500/20">
          <div className="flex items-center justify-between mb-2.5">
            <div className="text-xs font-semibold text-amber-100/85">
              پروفایل‌های هوشمند اپراتورهای ایران (Pomp Net Operator Presets)
            </div>
            <span className="text-[10px] text-amber-400 font-mono">1-Click Optimize</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => applyPreset('mci')}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#030614]/44 hover:bg-sky-500/20 border border-sky-500/30 text-xs font-semibold text-sky-200 transition-colors cursor-pointer"
            >
              <span>همراه اول (MCI)</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset('mtn')}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#030614]/44 hover:bg-amber-500/20 border border-amber-500/30 text-xs font-semibold text-amber-200 transition-colors cursor-pointer"
            >
              <span>ایرانسل (MTN)</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset('rightel')}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#030614]/44 hover:bg-orange-500/20 border border-orange-500/30 text-xs font-semibold text-orange-200 transition-colors cursor-pointer"
            >
              <span>رایتل (RighTel)</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset('tci')}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#030614]/44 hover:bg-emerald-500/20 border border-emerald-500/30 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer"
            >
              <span>مخابرات / ثابت (TCI)</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Fragment & 0-RTT Acceleration */}
        <div className="lg:col-span-6 neon-panel-surface rounded-2xl p-4 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-amber-500/20 pb-3">
            <Wifi className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="text-base font-bold text-white">{t.tuning.fragmentTitle}</h3>
              <p className="text-xs text-sky-100">{t.tuning.fragmentSub}</p>
            </div>
          </div>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#030614]/44 border border-amber-500/25 cursor-pointer">
            <span className="text-xs font-medium text-slate-100">{t.tuning.enableFragment}</span>
            <input
              type="checkbox"
              checked={fragEnabled}
              onChange={(e) => setFragEnabled(e.target.checked)}
              className="w-4 h-4 accent-amber-500"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">{t.tuning.packets}</label>
              <select
                value={fragPackets}
                onChange={(e) => setFragPackets(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
              >
                <option value="tlshello">tlshello</option>
                <option value="1-3">1-3</option>
                <option value="1-5">1-5</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">{t.tuning.length}</label>
              <input
                type="text"
                dir="ltr"
                value={fragLength}
                onChange={(e) => setFragLength(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">{t.tuning.interval}</label>
              <input
                type="text"
                dir="ltr"
                value={fragInterval}
                onChange={(e) => setFragInterval(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
              />
            </div>
          </div>

          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#030614]/44 border border-amber-500/25 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-slate-100">{t.tuning.wsEarlyData}</div>
              <div className="text-[11px] text-sky-100 mt-0.5">{t.tuning.wsEarlyDataDesc}</div>
            </div>
            <input
              type="checkbox"
              checked={wsEarlyData}
              onChange={(e) => setWsEarlyData(e.target.checked)}
              className="mt-1 w-4 h-4 accent-amber-500 shrink-0"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#030614]/44 border border-amber-500/20 cursor-pointer">
              <span className="text-xs text-slate-100">{t.tuning.muxEnabled}</span>
              <input
                type="checkbox"
                checked={muxEnabled}
                onChange={(e) => setMuxEnabled(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
            </label>
            <div>
              <label className="block text-xs text-slate-300 mb-1">{t.tuning.defaultFingerprint}</label>
              <select
                value={defaultFingerprint}
                onChange={(e) => setDefaultFingerprint(e.target.value as TlsFingerprint)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
              >
                <option value="chrome">chrome (Recommended)</option>
                <option value="randomized">randomized (Anti-Ban)</option>
                <option value="firefox">firefox</option>
                <option value="safari">safari</option>
                <option value="ios">ios</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">{t.tuning.defaultAlpn}</label>
              <select
                value={defaultAlpn}
                onChange={(e) => setDefaultAlpn(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
              >
                <option value="h2,http/1.1">h2,http/1.1 (Standard)</option>
                <option value="h3,h2,http/1.1">h3,h2,http/1.1 (QUIC + H2)</option>
                <option value="http/1.1">http/1.1 (Bypass Strict DPI)</option>
                <option value="h2">h2 Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">{t.tuning.tlsMask}</label>
              <select
                value={tlsMask}
                onChange={(e) => setTlsMask(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
              >
                <option value="modern">Modern TLS Auto</option>
                <option value="tls13">Strict TLS 1.3 Only</option>
                <option value="chrome">Chrome Cipher Mask</option>
                <option value="firefox">Firefox ChaCha20 Mask</option>
              </select>
            </div>
          </div>
        </div>

        {/* Routing, DNS & WARP + ProxyIP Pool */}
        <div className="lg:col-span-6 neon-panel-surface rounded-2xl p-4 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-amber-500/20 pb-3">
            <Globe2 className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-base font-bold text-white">{t.tuning.routingTitle}</h3>
              <p className="text-xs text-sky-100">{t.tuning.routingSub}</p>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">{t.tuning.remoteDns}</label>
            <input
              type="text"
              value={remoteDns}
              onChange={(e) => setRemoteDns(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">{t.tuning.proxyIpPool}</label>
            <input
              type="text"
              value={proxyIpPool}
              onChange={(e) => setProxyIpPool(e.target.value)}
              dir="ltr"
              placeholder="cdn.xn--b6gac.eu.org, workers.cloudflare.cyou"
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs text-slate-300">{t.tuning.egressRegion}</label>
              <span className="text-[10px] text-amber-400 font-mono">Pomp Net Engine</span>
            </div>
            <select
              value={egressRegion}
              onChange={(e) => setEgressRegion(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs text-white"
            >
              <option value="auto">Auto Anycast (Fastest Edge / سریع‌ترین لبه)</option>
              <option value="fra">Frankfurt, Germany (FRA) - فرانکفورت آلمان</option>
              <option value="ams">Amsterdam, Netherlands (AMS) - آمستردام هلند</option>
              <option value="lhr">London, United Kingdom (LHR) - لندن انگلستان</option>
              <option value="hel">Helsinki, Finland (HEL) - هلسینکی فنلاند</option>
              <option value="nrt">Tokyo, Japan (NRT) - توکیو ژاپن</option>
              <option value="sin">Singapore (SIN) - سنگاپور</option>
              <option value="lax">Los Angeles, USA (LAX) - لوس آنجلس آمریکا</option>
              <option value="zrh">Zurich, Switzerland (ZRH) - زوریخ سوئیس</option>
            </select>
            <p className="text-[11px] text-sky-100 mt-1">{t.tuning.egressRegionDesc}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#030614]/44 border border-amber-500/20 cursor-pointer">
              <span className="text-xs text-slate-100">{t.tuning.bypassIran}</span>
              <input
                type="checkbox"
                checked={bypassIran}
                onChange={(e) => setBypassIran(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#030614]/44 border border-amber-500/20 cursor-pointer">
              <span className="text-xs text-slate-100">{t.tuning.blockAds}</span>
              <input
                type="checkbox"
                checked={blockAds}
                onChange={(e) => setBlockAds(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
            </label>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-[#030614]/44 border border-sky-400/25 cursor-pointer">
            <span className="text-xs text-sky-100 font-medium">{t.tuning.aiRouting}</span>
            <input
              type="checkbox"
              checked={aiRouting}
              onChange={(e) => setAiRouting(e.target.checked)}
              className="w-4 h-4 accent-sky-500"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#030614]/44 border border-amber-500/20 cursor-pointer">
              <span className="text-xs text-slate-100">{t.tuning.warpEnable}</span>
              <input
                type="checkbox"
                checked={warpEnabled}
                onChange={(e) => setWarpEnabled(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
            </label>
            <div>
              <label className="block text-xs text-slate-300 mb-1">{t.tuning.warpKey}</label>
              <input
                type="text"
                value={warpLicenseKey}
                onChange={(e) => setWarpLicenseKey(e.target.value)}
                dir="ltr"
                placeholder="xxxxxxxx-xxxxxxxx-xxxxxxxx"
                className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Camouflage, Protocols & Kill Switch */}
      <div className="neon-panel-surface rounded-2xl p-4 space-y-5">
        <div className="flex items-center gap-2.5 border-b border-amber-500/20 pb-3">
          <Shield className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="text-base font-bold text-white">{t.tuning.camouflageTitle}</h3>
            <p className="text-xs text-sky-100">{t.tuning.camouflageSub}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">
              {t.tuning.camouflageUrl}
            </label>
            <input
              type="url"
              value={camouflageUrl}
              onChange={(e) => setCamouflageUrl(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
            />
          </div>

          <div className="flex items-center gap-4 pt-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={enableVless}
                onChange={(e) => setEnableVless(e.target.checked)}
                className="w-4 h-4 accent-sky-500"
              />
              VLESS Engine
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={enableTrojan}
                onChange={(e) => setEnableTrojan(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
              Trojan Engine
            </label>
          </div>

          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer ${
              killSwitch
                ? 'bg-red-500/15 border-red-500 text-red-100'
                : 'bg-[#030614]/44 border-amber-500/25 text-slate-100'
            }`}
          >
            <input
              type="checkbox"
              checked={killSwitch}
              onChange={(e) => setKillSwitch(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-red-500"
            />
            <div>
              <div className="text-xs font-bold inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                {t.tuning.killSwitch}
              </div>
              <p className="text-[11px] opacity-75 mt-0.5">{t.tuning.killSwitchDesc}</p>
            </div>
          </label>
        </div>
      </div>

      {/* Chain Proxy / Upstream Relay */}
      <div className="neon-panel-surface rounded-2xl p-4 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-3">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="text-base font-bold text-white">{t.tuning.chainTitle}</h3>
              <p className="text-xs text-sky-100">{t.tuning.chainSub}</p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/25 text-xs font-semibold text-slate-100 cursor-pointer">
            <input
              type="checkbox"
              checked={chainEnabled}
              onChange={(e) => setChainEnabled(e.target.checked)}
              className="w-4 h-4 accent-amber-500"
            />
            {t.tuning.chainEnabled}
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">{t.tuning.chainType}</label>
            <select
              value={chainType}
              onChange={(e) => setChainType(e.target.value === 'http' ? 'http' : 'socks5')}
              className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
            >
              <option value="socks5">SOCKS5</option>
              <option value="http">HTTP</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs text-slate-300 mb-1.5">{t.tuning.chainServer}</label>
            <input
              type="text"
              dir="ltr"
              value={chainServer}
              onChange={(e) => setChainServer(e.target.value)}
              placeholder="127.0.0.1 or relay.example.com"
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">{t.tuning.chainPort}</label>
            <input
              type="number"
              min={1}
              max={65535}
              dir="ltr"
              value={chainPort}
              onChange={(e) => setChainPort(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">{t.tuning.chainUser}</label>
            <input
              type="text"
              dir="ltr"
              value={chainUser}
              onChange={(e) => setChainUser(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2.5 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
            />
          </div>
        </div>

        <div className="max-w-sm">
          <label className="block text-xs text-slate-300 mb-1.5">{t.tuning.chainPass}</label>
          <input
            type="password"
            dir="ltr"
            autoComplete="off"
            value={chainPass}
            onChange={(e) => setChainPass(e.target.value)}
            placeholder="Optional"
            className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-xs font-mono text-white"
          />
        </div>
      </div>
    </form>
  );
};
