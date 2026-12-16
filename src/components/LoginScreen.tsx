import React, {useEffect, useState} from 'react';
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
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {needsSetup?: boolean} | null) => {
        if (data?.needsSetup) {
          setNeedsSetup(true);
          setMode('setup');
        }
      })
      .catch(() => {
        // Fallback to standard login mode
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'setup' ? '/api/auth/setup' : '/api/auth/login';
      const res = await fetch(endpoint, {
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
      className="min-h-screen w-full bg-[#07090d] relative flex flex-col justify-between px-4 sm:px-6 py-5 overflow-hidden"
    >
      {/* POMP NET MOHAMMAD — obsidian steel and crimson login atmosphere */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 cyber-grid-bg opacity-80" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_65%_50%_at_50%_0%,rgba(148,163,184,0.13),transparent_62%),radial-gradient(circle_at_15%_85%,rgba(255,35,75,0.16),transparent_45%),radial-gradient(circle_at_85%_85%,rgba(148,163,184,0.08),transparent_45%)]"
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-200/75 min-w-0">
          <Heart className="w-3.5 h-3.5 text-[#ff234b] fill-[#ff234b] shrink-0" />
          <span className="truncate">{t.teamBanner.badge}</span>
        </div>

        <button
          type="button"
          onClick={onToggleLang}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#171b22]/90 hover:bg-[#242a33] border border-slate-500/30 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Languages className="w-4 h-4 text-[#ff234b]" />
          {t.switchLangLabel} ({lang === 'fa' ? 'EN' : 'FA'})
        </button>
      </header>

      <motion.div
        initial={{opacity: 0, y: 14}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
        className="relative z-10 max-w-md w-full mx-auto my-auto py-6"
      >
        <div className="flex flex-col items-center text-center mb-7">
          <div dir="ltr">
            <PompNetBrand brandName={brand.brandName} size="lg" showEcg />
          </div>
          <p className="mt-3.5 text-xs sm:text-[13px] text-slate-200/75 max-w-sm leading-relaxed text-balance">
            {t.teamBanner.quote}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="neon-panel-surface neon-panel-glow rounded-2xl overflow-hidden"
        >
          {/* Signature crimson heartbeat light line */}
          <div
            aria-hidden="true"
            className="h-[2px] w-full bg-gradient-to-r from-slate-600/20 via-[#ff234b] to-slate-500/20"
          />

          <div className="p-6 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-500/20 pb-4">
              <div>
                <h1 className="text-lg font-bold text-white tracking-tight">
                  {mode === 'setup' ? t.login.setupHeading : t.login.heading}
                </h1>
                <p className="text-xs text-slate-300/75 mt-1 leading-relaxed">
                  {mode === 'setup' ? t.login.setupDesc : t.login.desc}
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-slate-500/10 border border-slate-400/25 flex items-center justify-center shrink-0">
                {mode === 'setup' ? (
                  <KeyRound className="w-4 h-4 text-[#ff234b]" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-slate-300" />
                )}
              </div>
            </div>

            {needsSetup && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#070310] border border-slate-500/25">
                <button
                  type="button"
                  onClick={() => {
                    setMode('setup');
                    setError('');
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    mode === 'setup'
                      ? 'bg-gradient-to-r from-slate-600 to-[#ff234b] text-white shadow-[0_4px_14px_rgba(255,35,75,0.28)]'
                      : 'text-slate-200/75 hover:text-white'
                  }`}
                >
                  {t.login.setupTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-slate-600/80 text-white shadow-[0_4px_14px_rgba(148,163,184,0.12)]'
                      : 'text-slate-200/75 hover:text-white'
                  }`}
                >
                  {t.login.signInTab}
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-500/12 border border-red-500/35 px-4 py-2.5 text-xs font-medium text-red-200"
              >
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="login-username" className="block text-xs font-medium text-slate-200/85 mb-1.5">
                  {t.login.username}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-username"
                    type="text"
                    dir="ltr"
                    autoComplete="username"
                    minLength={3}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter admin username"
                    required
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#070310] border border-slate-500/30 text-sm text-white font-mono placeholder:text-slate-400/35 focus:outline-none focus:border-[#ff234b]/70 focus:ring-2 focus:ring-slate-500/25 transition-all"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-200/85 mb-1.5">
                  {t.login.password}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                    minLength={mode === 'setup' ? 12 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-[#070310] border border-slate-500/30 text-sm text-white font-mono placeholder:text-slate-400/35 focus:outline-none focus:border-[#ff234b]/70 focus:ring-2 focus:ring-slate-500/25 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-300/70 hover:text-white transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {needsSetup && mode === 'setup' && (
              <p className="text-[11px] text-slate-300/75 leading-relaxed">{t.login.setupHint}</p>
            )}

            <motion.button
              type="submit"
              disabled={loading}
              whileTap={{scale: 0.99}}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-slate-600 via-red-600 to-[#ff234b] hover:brightness-110 text-white text-sm font-semibold shadow-[0_10px_28px_rgba(255,35,75,0.16)] transition-all disabled:opacity-60 cursor-pointer"
            >
              {loading
                ? t.login.submitting
                : mode === 'setup'
                  ? t.login.setupSubmit
                  : t.login.submit}
            </motion.button>
          </div>
        </form>
      </motion.div>

      {/* Compact Horizontal Community Links Strip */}
      <div className="relative z-10 max-w-5xl w-full mx-auto">
        <CommunityDock brand={brand} t={t} />
      </div>

      <footer dir="rtl" className="relative z-10 max-w-5xl w-full mx-auto mt-5 pt-4 border-t border-slate-400/15 text-center">
        <div className="text-xs font-semibold tracking-wide text-slate-100/85">کدنویسی و توسعه توسط تیم <span className="text-[#ff234b]">POMP NET MOHAMMAD</span></div>
        <div className="mt-1 text-[10px] tracking-[0.18em] text-slate-400/65">PRIVATE EDGE CONTROL · BUILT WITH PRECISION</div>
      </footer>
    </div>
  );
};
