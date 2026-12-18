import React, {useRef, useState} from 'react';
import {Download, KeyRound, Save, ShieldAlert, Sliders, Upload} from 'lucide-react';
import type {Translations} from '../i18n/translations.ts';
import type {PanelSettings} from '../types/panel.ts';

interface SettingsTabProps {
  settings: PanelSettings;
  adminUsername: string;
  usingDefaultCredentials: boolean;
  authToken: string;
  t: Translations;
  onSaveSettings: (payload: Partial<PanelSettings>) => Promise<void>;
  onBackupRestored?: () => Promise<void>;
  onCredentialsUpdated: (token: string, username: string, isDefault: boolean) => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  adminUsername,
  usingDefaultCredentials,
  authToken,
  t,
  onSaveSettings,
  onBackupRestored,
  onCredentialsUpdated,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importingBackup, setImportingBackup] = useState(false);
  const [brandName, setBrandName] = useState(settings.brandName);
  const [serverHost, setServerHost] = useState(settings.serverHost);
  const [inboundPort, setInboundPort] = useState(String(settings.inboundPort));
  const [wsPath, setWsPath] = useState(settings.wsPath);
  const [panelPath, setPanelPath] = useState(settings.panelPath);
  const [creditTotal, setCreditTotal] = useState(String(settings.railwayMonthlyCreditUsd));
  const [creditUsed, setCreditUsed] = useState(String(settings.railwayUsedCreditUsd));
  const [telegramChannel, setTelegramChannel] = useState(settings.telegramChannel);
  const [telegramGroup, setTelegramGroup] = useState(settings.telegramGroup);
  const [telegramSupport, setTelegramSupport] = useState(settings.telegramSupport);
  const [githubUrl, setGithubUrl] = useState(settings.githubUrl);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState(adminUsername);
  const [newPassword, setNewPassword] = useState('');
  const [credError, setCredError] = useState('');
  const [credSuccess, setCredSuccess] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);

  const handleSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSavedMsg('');
    try {
      await onSaveSettings({
        brandName: brandName.trim() || 'Pomp Net Mohammad',
        serverHost: serverHost.trim(),
        inboundPort: Number(inboundPort) || 443,
        wsPath: wsPath.trim() || '/pompnet-ws',
        panelPath: panelPath.trim(),
        railwayMonthlyCreditUsd: Math.max(0, Number(creditTotal) || 0),
        railwayUsedCreditUsd: Math.max(0, Number(creditUsed) || 0),
        telegramChannel: telegramChannel.trim(),
        telegramGroup: telegramGroup.trim(),
        telegramSupport: telegramSupport.trim(),
        githubUrl: githubUrl.trim(),
      });
      setSettingsSavedMsg(t.settings.savedMsg);
      setTimeout(() => setSettingsSavedMsg(''), 2500);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCredSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredError('');
    setCredSuccess('');
    setSavingCreds(true);
    try {
      const res = await fetch('/api/panel/credentials', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          currentPassword,
          newUsername: newUsername.trim(),
          newPassword,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        usingDefaultCredentials?: boolean;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setCredError(data.error || 'Could not update credentials');
        return;
      }
      onCredentialsUpdated(
        data.token,
        data.username || newUsername.trim(),
        Boolean(data.usingDefaultCredentials),
      );
      setCurrentPassword('');
      setNewPassword('');
      setCredSuccess('OK');
    } catch {
      setCredError('Network error');
    } finally {
      setSavingCreds(false);
    }
  };

  const handleExportBackup = async () => {
    const res = await fetch('/api/panel/export', {
      credentials: 'include',
      headers: {Authorization: `Bearer ${authToken}`},
    });
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pomp-net-mohammad-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingBackup(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch('/api/panel/import', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(parsed),
      });
      if (res.ok) {
        setSettingsSavedMsg('بکاپ با موفقیت بازیابی شد!');
        if (onBackupRestored) await onBackupRestored();
        setTimeout(() => setSettingsSavedMsg(''), 2600);
      }
    } catch {
      setSettingsSavedMsg('فایل بکاپ نامعتبر است');
    } finally {
      setImportingBackup(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <form
        onSubmit={handleSettingsSubmit}
        className="lg:col-span-7 neon-panel-surface rounded-2xl p-4 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 pb-4">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-base font-bold text-white">{t.settings.panelTitle}</h2>
              <p className="text-xs text-sky-100">{t.settings.panelSub}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportBackup}
              className="hidden"
            />
            <button
              type="button"
              disabled={importingBackup}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#030614]/44 hover:bg-white/15 border border-sky-400/35 text-xs font-medium text-sky-100 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {importingBackup ? '...' : 'بازیابی بکاپ'}
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#030614]/44 hover:bg-white/15 border border-white/25 text-xs font-medium text-amber-100 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t.settings.exportJson}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
              {t.settings.brandName}
            </label>
            <input
              type="text"
              dir="ltr"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
              {t.settings.serverHost}
            </label>
            <input
              type="text"
              dir="ltr"
              value={serverHost}
              onChange={(e) => setServerHost(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm font-mono text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
              {t.settings.inboundPort}
            </label>
            <input
              type="number"
              value={inboundPort}
              onChange={(e) => setInboundPort(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
              {t.settings.wsPath}
            </label>
            <input
              type="text"
              dir="ltr"
              value={wsPath}
              onChange={(e) => setWsPath(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
              {t.settings.panelPath}
            </label>
            <input
              type="text"
              dir="ltr"
              value={panelPath}
              onChange={(e) => setPanelPath(e.target.value)}
              placeholder="optional"
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm font-mono text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
              {t.settings.creditTotal}
            </label>
            <input
              type="number"
              step="0.01"
              value={creditTotal}
              onChange={(e) => setCreditTotal(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
              {t.settings.creditUsed}
            </label>
            <input
              type="number"
              step="0.01"
              value={creditUsed}
              onChange={(e) => setCreditUsed(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm font-mono text-white"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-amber-500/20">
          <h3 className="text-xs font-semibold text-amber-100/90 mb-3">
            {t.settings.communityHeading}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-sky-100 mb-1">{t.settings.channel}</label>
              <input
                type="text"
                dir="ltr"
                value={telegramChannel}
                onChange={(e) => setTelegramChannel(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-sky-100 mb-1">{t.settings.group}</label>
              <input
                type="text"
                dir="ltr"
                value={telegramGroup}
                onChange={(e) => setTelegramGroup(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-sky-100 mb-1">{t.settings.support}</label>
              <input
                type="text"
                dir="ltr"
                value={telegramSupport}
                onChange={(e) => setTelegramSupport(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-sky-100 mb-1">{t.settings.github}</label>
              <input
                type="url"
                dir="ltr"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm font-mono text-white"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-emerald-400 font-medium">{settingsSavedMsg}</span>
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {t.settings.saveConfig}
          </button>
        </div>
      </form>

      <form
        onSubmit={handleCredSubmit}
        className="lg:col-span-5 neon-panel-surface rounded-2xl p-4 space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-amber-500/20 pb-4">
          <KeyRound className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-base font-bold text-white">{t.settings.credsTitle}</h2>
            <p className="text-xs text-sky-100">
              {t.settings.currentLogin}{' '}
              <span className="font-mono text-amber-200">{adminUsername}</span>
            </p>
          </div>
        </div>

        {usingDefaultCredentials && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{t.settings.defaultWarning}</span>
          </div>
        )}

        {credError && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/35 px-3 py-2 text-xs text-red-200">
            {credError}
          </div>
        )}
        {credSuccess && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 px-3 py-2 text-xs text-emerald-200">
            Credentials updated &amp; hashed.
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
            {t.settings.currentPass}
          </label>
          <input
            type="password"
            required
            dir="ltr"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="ADMIN_tanel9990"
            className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
            {t.settings.newUser}
          </label>
          <input
            type="text"
            required
            minLength={3}
            dir="ltr"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-amber-100/85 mb-1.5">
            {t.settings.newPass}
          </label>
          <input
            type="password"
            required
            minLength={4}
            dir="ltr"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="••••"
            className="w-full px-3 py-2 rounded-xl bg-[#030614]/44 border border-amber-500/30 text-sm text-white"
          />
        </div>

        <button
          type="submit"
          disabled={savingCreds}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer"
        >
          {t.settings.updateCreds}
        </button>
      </form>
    </div>
  );
};
