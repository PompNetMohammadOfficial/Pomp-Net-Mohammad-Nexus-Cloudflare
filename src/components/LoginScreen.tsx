import React, {useEffect, useId, useState} from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Github,
  Globe,
  HelpCircle,
  KeyRound,
  Languages,
  Lock,
  Send,
  Shield,
  ShieldCheck,
  User,
  Zap,
} from 'lucide-react';
import {motion} from 'motion/react';
import type {PanelLang, Translations} from '../i18n/translations.ts';
import type {PublicBrandInfo} from '../types/panel.ts';
import {telegramUrl} from '../utils/format.ts';
import {AmbientFireWaterLayer} from './AmbientFireWaterLayer.tsx';

interface LoginScreenProps {
  brand: PublicBrandInfo;
  lang: PanelLang;
  t: Translations;
  onToggleLang: () => void;
  onLoginSuccess: (token: string, username: string, isDefault: boolean) => void;
}

const HERO_ARTWORK = '/assets/aistudio/file_00000000bfb88210997f12d65063ae40_110f0c26.png';

export const LoginScreen: React.FC<LoginScreenProps> = ({
  brand,
  lang,
  t,
  onToggleLang,
  onLoginSuccess,
}) => {
  const uid = useId().replace(/:/g, '');
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/auth/status', {credentials: 'include'})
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
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          username: username.trim(),
          password,
          rememberMe,
        }),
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
      className="min-h-screen w-full bg-[#03050c] relative flex flex-col justify-between px-3 sm:px-6 py-3 sm:py-4 overflow-hidden"
    >
      {/* Full un-zoomed untouched cosmic orb + galaxy artwork + calm animated fire/water motion */}
      <img
        src={HERO_ARTWORK}
        alt="Pomp Net Mohammad"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 w-full h-full object-contain object-center select-none"
      />
      <AmbientFireWaterLayer />

      {/* Top Floating Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#030614]/38 border border-white/45 text-[10px] sm:text-[10.5px] text-amber-200 crystal-text-shadow min-w-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_16px_rgba(0,0,0,0.45)]">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate font-semibold">{t.teamBanner.badge}</span>
        </div>

        <button
          type="button"
          onClick={onToggleLang}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#030614]/38 hover:bg-[#030614]/55 border border-white/45 text-[10.5px] font-semibold text-white crystal-text-shadow transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_16px_rgba(0,0,0,0.45)]"
        >
          <Languages className="w-3.5 h-3.5 text-amber-300" />
          {t.switchLangLabel} ({lang === 'fa' ? 'EN' : 'FA'})
        </button>
      </header>

      {/* Main Content: Slender High-Contrast Crystal-Glass Auth Card (Docked to bottom on mobile, side on desktop - never blocking central orb) */}
      <main
        dir="ltr"
        className="relative z-10 max-w-6xl w-full mx-auto flex-1 flex flex-col justify-end lg:justify-center items-center lg:items-end px-3 sm:px-6 py-2 sm:py-4 pointer-events-none"
      >
        <motion.form
          dir={t.dir}
          onSubmit={handleSubmit}
          initial={{opacity: 0, y: 12}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.25, ease: [0.16, 1, 0.3, 1]}}
          className="pointer-events-auto w-full max-w-[340px] sm:max-w-[350px] lg:mr-4 xl:mr-8 mb-1.5 lg:mb-0 rounded-2xl bg-[#030614]/38 border border-white/50 shadow-[0_18px_46px_rgba(0,0,0,0.65),0_0_30px_rgba(249,115,22,0.3),inset_0_1px_0_rgba(255,255,255,0.6)] backdrop-blur-md overflow-hidden crystal-text-shadow"
        >
          {/* Specular Top Amber-Sapphire Rim */}
          <div
            aria-hidden="true"
            className="h-[1.5px] w-full bg-gradient-to-r from-sky-400/75 via-amber-400 to-orange-500/75"
          />

          <div className="p-3.5 sm:p-4 space-y-2.5">
            {/* Compact Flame-Shield Emblem + POMP NET / MOHAMMAD Header */}
            <div className="flex flex-col items-center text-center">
              <div className="w-10 h-10 rounded-xl bg-[#030614]/45 border border-amber-400/75 flex items-center justify-center shadow-[0_0_20px_rgba(249,115,22,0.42),inset_0_1px_0_rgba(255,255,255,0.45)] mb-1.5">
                <svg viewBox="0 0 48 48" className="w-6 h-6 animate-heartbeat" fill="none" aria-hidden="true">
                  <defs>
                    <linearGradient id={`login-shield-${uid}`} x1="6" y1="3" x2="42" y2="46">
                      <stop offset="0%" stopColor="#fde68a" />
                      <stop offset="50%" stopColor="#f97316" />
                      <stop offset="100%" stopColor="#38bdf8" />
                    </linearGradient>
                    <linearGradient id={`login-flame-${uid}`} x1="24" y1="11" x2="24" y2="34">
                      <stop offset="0%" stopColor="#fef08a" />
                      <stop offset="52%" stopColor="#fb923c" />
                      <stop offset="100%" stopColor="#ea580c" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M24 3L6 10.5V23.5C6 34.4 13.7 43.3 24 46C34.3 43.3 42 34.4 42 23.5V10.5L24 3Z"
                    fill="#070B16"
                    stroke={`url(#login-shield-${uid})`}
                    strokeWidth="2.5"
                  />
                  <path
                    d="M24.2 11.5C24.2 11.5 32 18.1 32 25.3C32 29.8 28.4 33.5 24 33.5C19.6 33.5 16 29.8 16 25.3C16 22 18 18.8 20.1 16.8C20.2 19.2 21.5 20.3 22.3 20.5C21.6 17.3 22.7 14 24.2 11.5Z"
                    fill={`url(#login-flame-${uid})`}
                  />
                </svg>
              </div>

              <h1
                dir="ltr"
                className="text-lg font-black tracking-[0.14em] brand-gradient-text leading-none"
              >
                POMP NET
              </h1>
              <p
                dir="ltr"
                className="mt-0.5 text-[9px] font-bold tracking-[0.28em] text-amber-300 uppercase"
              >
                MOHAMMAD
              </p>
              <p dir="ltr" className="mt-0.5 text-[9.5px] text-sky-200 font-medium">
                Cloudflare Edge Panel • Dual VLESS &amp; Trojan
              </p>
            </div>

            {/* Edge Ready Status Indicator */}
            <div className="flex items-center justify-center gap-1.5 py-1 px-2 rounded-lg bg-emerald-500/10 border border-emerald-400/25 text-[10px] text-emerald-300 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>هسته لبه کلودفلر آماده اتصال (Edge Ready)</span>
            </div>

            {/* First-Run Account Creator / Existing Login Switcher */}
            {needsSetup ? (
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#030614]/45 border border-white/40">
                <button
                  type="button"
                  onClick={() => {
                    setMode('setup');
                    setError('');
                  }}
                  className={`py-1.5 px-2 rounded-md text-[10.5px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    mode === 'setup'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                      : 'text-white/90 hover:text-white'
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
                  className={`py-1.5 px-2 rounded-md text-[10.5px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-sky-500/45 border border-sky-400/70 text-white'
                      : 'text-white/90 hover:text-white'
                  }`}
                >
                  {t.login.signInTab}
                </button>
              </div>
            ) : null}

            {/* 1-Tap Quick Credentials Fill Button */}
            <button
              type="button"
              onClick={() => {
                setUsername('ADMIN_tanel9990');
                setPassword('ADMIN_tanel9990');
                setError('');
              }}
              className="w-full py-1.5 px-2 rounded-lg bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-amber-500/15 hover:from-amber-500/25 hover:to-orange-500/25 border border-amber-400/35 text-[10.5px] font-mono font-bold text-amber-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>ورود سریع با ADMIN_tanel9990</span>
            </button>

            {error && (
              <div
                role="alert"
                className="rounded-lg bg-red-600/35 border border-red-400/75 px-3 py-1.5 text-[11px] font-medium text-white"
              >
                {error}
              </div>
            )}

            {/* Snug High-Contrast Inputs */}
            <div className="space-y-2">
              <div>
                <label htmlFor="login-username" className="sr-only">
                  {t.login.username}
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-amber-300 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-username"
                    type="text"
                    dir="ltr"
                    autoComplete="username"
                    minLength={3}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={mode === 'setup' ? 'Create Username (e.g. ADMIN_tanel9990)' : 'Username'}
                    required
                    className="w-full pl-9 pr-3 py-1.5 sm:py-2 rounded-lg bg-[#030614]/45 border border-white/45 text-xs text-white font-mono placeholder:text-slate-200 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/45 crystal-text-shadow transition-all"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="sr-only">
                  {t.login.password}
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-amber-300 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                    minLength={4}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'setup' ? 'Create Password' : 'Password'}
                    required
                    className="w-full pl-9 pr-9 py-1.5 sm:py-2 rounded-lg bg-[#030614]/45 border border-white/45 text-xs text-white font-mono placeholder:text-slate-200 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/45 crystal-text-shadow transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-sky-100 hover:text-amber-300 transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {needsSetup && mode === 'setup' && (
              <p className="text-[10px] text-amber-200 leading-relaxed">{t.login.setupHint}</p>
            )}

            {/* Molten Orange Login CTA */}
            <motion.button
              type="submit"
              disabled={loading}
              whileTap={{scale: 0.99}}
              className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white text-xs font-bold shadow-[0_8px_22px_rgba(249,115,22,0.45)] border border-amber-300/45 transition-all disabled:opacity-60 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>
                {loading
                  ? t.login.submitting
                  : mode === 'setup'
                    ? t.login.setupSubmit
                    : t.login.submit}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </motion.button>

            {/* Remember Me + Forgot Password Row */}
            <div className="flex items-center justify-between gap-2 text-[10.5px] pt-0.5">
              <button
                type="button"
                onClick={() => setRememberMe((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-amber-200 hover:text-white cursor-pointer select-none"
              >
                <span
                  className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors ${
                    rememberMe
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-[#090e1c]/60 border-white/30'
                  }`}
                >
                  {rememberMe && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                <span>{lang === 'fa' ? 'ورود خودکار' : 'Remember Me'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowForgotHint((prev) => !prev)}
                className="inline-flex items-center gap-1 text-sky-200 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-3 h-3" />
                <span>{lang === 'fa' ? 'راهنمای رمز' : 'Forgot Password?'}</span>
              </button>
            </div>

            {showForgotHint && (
              <div className="rounded-lg bg-[#030614]/44 border border-sky-400/45 p-2.5 text-[10px] text-sky-100 space-y-1.5">
                {needsSetup ? (
                  <>
                    <p className="leading-relaxed">
                      {lang === 'fa'
                        ? 'رمز پیش‌فرض اولیه ADMIN_tanel9990 است. می‌توانید همین الان اکانت خود را بسازید یا با رمز پیش‌فرض وارد شوید:'
                        : 'Initial default credentials are ADMIN_tanel9990. Create a custom account above or sign in with defaults:'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setUsername('ADMIN_tanel9990');
                        setPassword('ADMIN_tanel9990');
                      }}
                      className="px-2 py-1 rounded-md bg-amber-500/25 border border-amber-400/45 text-amber-200 font-mono text-[10px] hover:bg-amber-500/35 transition-colors cursor-pointer"
                    >
                      Fill ADMIN_tanel9990
                    </button>
                  </>
                ) : (
                  <p className="leading-relaxed">
                    {lang === 'fa'
                      ? 'رمز شما ذخیره شده است. برای بازیابی، متغیرهای ADMIN_USER و ADMIN_PASS را در تنظیمات کلودفلر یا سرور تغییر دهید.'
                      : 'Your credentials are securely stored. Update ADMIN_USER and ADMIN_PASS in Cloudflare Worker or server settings to reset.'}
                  </p>
                )}
              </div>
            )}
            <p dir="ltr" className="text-center text-[10px] italic text-amber-200/80 pt-0.5">
              &ldquo;Connect the World • Ultra Fast &amp; Secure&rdquo;
            </p>
          </div>
        </motion.form>
      </main>

      {/* Bottom Compact Glass Strip */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto">
        <div className="rounded-xl bg-[#030614]/38 border border-white/42 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-white crystal-text-shadow shadow-[inset_0_1px_0_rgba(255,255,255,0.42)]">
          <div dir="ltr" className="flex items-center gap-2.5 font-semibold">
            <span className="text-amber-200">POMP NET © 2026</span>
            <span className="text-white/30">·</span>
            <a
              href={telegramUrl(brand.telegramChannel)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sky-300 hover:text-amber-300 transition-colors"
            >
              <Send className="w-3 h-3" />
              <span>{brand.telegramChannel}</span>
            </a>
            <a
              href={brand.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-amber-300 hover:text-white transition-colors"
            >
              <Github className="w-3 h-3" />
              <span>GitHub</span>
            </a>
          </div>

          <div dir="ltr" className="flex flex-wrap items-center gap-3 text-[10px] font-medium">
            <span className="inline-flex items-center gap-1 text-amber-300 whitespace-nowrap">
              <Zap className="w-3 h-3" /> Ultra Fast
            </span>
            <span className="inline-flex items-center gap-1 text-sky-300 whitespace-nowrap">
              <Shield className="w-3 h-3" /> Secure Connection
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-300 whitespace-nowrap">
              <Globe className="w-3 h-3" /> Global Access
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
