import React, {useState} from 'react';
import {Eye, EyeOff, Heart, KeyRound, Languages, Lock, ShieldCheck, User} from 'lucide-react';
import {motion} from 'motion/react';
import type {PanelLang, Translations} from '../i18n/translations.ts';
import type {PublicBrandInfo} from '../types/panel.ts';
import {CommunityDock} from './CommunityDock.tsx';
import {PompNetBrand} from './PompNetBrand.tsx';

interface LoginScreenProps {
  brand: PublicBrandInfo;
  lang: PanelLang;
  t: Translations;
  onToggleLang: () => void;
  onLoginSuccess: (token: string, username: string, isDefault: boolean) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  brand,
  lang,
  t,
  onToggleLang,
  onLoginSuccess,
}) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({username: username.trim(), password}),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        usingDefaultCredentials?: boolean;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setError(data.error || 'Authentication failed');
        setLoading(false);
        return;
      }
      onLoginSuccess(
        data.token,
        data.username || username.trim(),
        Boolean(data.usingDefaultCredentials),
      );
    } catch {
      setError('Unable to reach panel server. Check connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir={t.dir}
      className="min-h-screen w-full bg-[#080510] relative flex flex-col justify-between px-4 py-6 overflow-hidden"
    >
      {/* Ambient Neon Purple + Crimson Heartbeat Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_center,rgba(147,51,234,0.24),transparent_55%),radial-gradient(circle_at_20%_80%,rgba(255,35,75,0.14),transparent_45%)]"
      />

      {/* Top Team Attribution Ribbon & Language Toggle */}
      <div className="relative z-10 max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-[#130b24]/90 border border-purple-500/30 shadow-[0_6px_24px_rgba(147,51,234,0.18)]">
          <Heart className="w-4 h-4 text-[#ff234b] fill-[#ff234b] shrink-0 animate-pulse" />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span className="font-bold text-white">{t.teamBanner.badge}</span>
            <span className="text-purple-400/70 hidden sm:inline">—</span>
            <span className="text-purple-200/80 hidden sm:inline">{t.teamBanner.quote}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleLang}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#130b24] hover:bg-[#1d1136] border border-purple-500/30 text-xs font-semibold text-purple-100 transition-colors cursor-pointer"
        >
          <Languages className="w-4 h-4 text-[#ff234b]" />
          {t.switchLangLabel} ({lang === 'fa' ? 'EN' : 'FA'})
        </button>
      </div>

      <motion.div
        initial={{opacity: 0, y: 12}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.28}}
        className="relative z-10 max-w-md w-full mx-auto my-auto"
      >
        <div className="flex flex-col items-center text-center mb-7">
          <div dir="ltr">
            <PompNetBrand brandName={brand.brandName} size="lg" showEcg />
          </div>
          <p className="mt-4 text-sm text-purple-200/75 max-w-sm leading-relaxed">
            {t.login.subtitle}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="neon-panel-surface neon-panel-glow rounded-2xl p-7 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-purple-500/20 pb-4">
            <div>
              <h1 className="text-lg font-bold text-white">{t.login.heading}</h1>
              <p className="text-xs text-purple-300/70 mt-0.5">{t.login.desc}</p>
            </div>
            <ShieldCheck className="w-5 h-5 text-purple-400 shrink-0" />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/10 border border-red-500/35 px-4 py-2.5 text-xs font-medium text-red-200"
            >
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-xs font-medium text-purple-200/85 mb-1.5">
                {t.login.username}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-purple-400/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-username"
                  type="text"
                  dir="ltr"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0614] border border-purple-500/30 text-sm text-white font-mono placeholder:text-purple-400/40 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/25 transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-purple-200/85 mb-1.5">
                {t.login.password}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-purple-400/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="admin"
                  required
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-[#0a0614] border border-purple-500/30 text-sm text-white font-mono placeholder:text-purple-400/40 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/25 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-purple-300/70 hover:text-white transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-purple-300/75 pt-0.5">
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#ff234b]" />
              {t.login.defaultHint}{' '}
              <code className="text-purple-200 font-mono">admin</code> /{' '}
              <code className="text-purple-200 font-mono">admin</code>
            </span>
            <button
              type="button"
              onClick={() => {
                setUsername('admin');
                setPassword('admin');
              }}
              className="text-purple-300 hover:text-white underline underline-offset-2 transition-colors"
            >
              {t.login.fillDefault}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-[#ff234b] hover:brightness-110 text-white text-sm font-semibold shadow-[0_8px_28px_rgba(168,85,247,0.4)] transition-all disabled:opacity-60 cursor-pointer"
          >
            {loading ? t.login.submitting : t.login.submit}
          </button>
        </form>

      </motion.div>

      {/* Special Community & GitHub Dock below panel */}
      <div className="relative z-10 max-w-6xl w-full mx-auto">
        <CommunityDock brand={brand} t={t} />
      </div>

      <footer className="relative z-10 text-center text-xs text-purple-300/55 pt-6">
        {t.teamBanner.badge} · {brand.brandName} · Xray-core v{brand.xrayVersion}
      </footer>
    </div>
  );
};
