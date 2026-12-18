import React, {useEffect, useId, useState} from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Github,
  Globe,
  HelpCircle,
  Languages,
  Lock,
  Send,
  Shield,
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
  onLoginSuccess: (
    token: string,
    username: string,
    isDefault: boolean,
    role?: 'admin' | 'customer',
  ) => void;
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
  const [mode, setMode] = useState<'login' | 'setup' | 'register'>('login');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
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
      const endpoint =
        mode === 'setup'
          ? '/api/auth/setup'
          : mode === 'register'
            ? '/api/auth/register'
            : '/api/auth/login';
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
        role?: 'admin' | 'customer';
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
        data.role === 'customer' ? 'customer' : 'admin',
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

      {/* Top Signature Attribution Header + Custom Animated ECG Heartbeat */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-start justify-between gap-3 pt-1">
        <div className="w-20 hidden sm:block shrink-0" aria-hidden="true" />

        <div className="flex flex-col items-center justify-center text-center mx-auto px-4 py-1.5 rounded-2xl bg-[#030614]/65 border border-amber-300/60 shadow-[0_0_28px_rgba(249,115,22,0.28),inset_0_1px_0_rgba(255,255,255,0.5)]">
          <div className="inline-flex items-center gap-2 crystal-text-shadow">
            <span className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,1)] animate-ping shrink-0" />
            <span className="text-xs sm:text-sm font-black tracking-wide brand-gradient-text">
              {lang === 'fa'
                ? 'کدنویسی شده توسط تیم پمپ نت محمد'
                : 'Coded by Pomp Net Mohammad Team'}
            </span>
            <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,1)] animate-pulse shrink-0" />
          </div>

          {/* Special Custom Animated ECG Cardiac Heartbeat Wave Directly Underneath */}
          <svg
            viewBox="0 0 320 28"
            className="w-56 sm:w-72 h-6 mt-0.5 overflow-visible"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`login-ecg-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.25" />
                <stop offset="28%" stopColor="#38bdf8" />
                <stop offset="50%" stopColor="#fde047" />
                <stop offset="68%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#ec4899" stopOpacity="0.3" />
              </linearGradient>
            </defs>
            {/* Subtle Baseline Track */}
            <path
              d="M0 16 L84 16 L96 16 L104 11 L112 16 L124 16 L132 20 L141 3 L151 25 L160 13 L168 16 L180 16 L190 10 L200 16 L320 16"
              stroke="rgba(255, 255, 255, 0.25)"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Glowing Animated Cardiac Pulse Sweep */}
            <path
              d="M0 16 L84 16 L96 16 L104 11 L112 16 L124 16 L132 20 L141 3 L151 25 L160 13 L168 16 L180 16 L190 10 L200 16 L320 16"
              stroke={`url(#login-ecg-grad-${uid})`}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-ecg-cardiac"
            />
            {/* Pulsing Heart Peak Core */}
            <circle cx="141" cy="3" r="2.7" fill="#fef08a" className="animate-pulse" />
          </svg>
        </div>

        <button
          type="button"
          onClick={onToggleLang}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#030614]/65 hover:bg-[#030614]/80 border border-white/60 text-[10.5px] font-bold text-white crystal-text-shadow transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]"
        >
          <Languages className="w-3.5 h-3.5 text-amber-300" />
          {t.switchLangLabel} ({lang === 'fa' ? 'EN' : 'FA'})
        </button>
      </header>

      {/* Main Content: Centered Expansive Razor-Clear Crystal-Glass Console (Zero Matte Blur) */}
      <main className="relative z-10 max-w-6xl w-full mx-auto flex-1 flex items-center justify-center px-1 sm:px-4 py-4">
        <motion.form
          dir={t.dir}
          onSubmit={handleSubmit}
          initial={{opacity: 0, scale: 0.985}}
          animate={{opacity: 1, scale: 1}}
          transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
          className="w-full max-w-5xl rounded-3xl crystal-pane-clear overflow-hidden"
        >
          {/* Specular Top Amber-Sapphire Rim */}
          <div
            aria-hidden="true"
            className="h-[2px] w-full bg-gradient-to-r from-sky-400/90 via-amber-400 to-orange-500/90"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Brand & Real Edge Core Capabilities Showcase */}
            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-5 border-b lg:border-b-0 lg:border-e border-white/25">
              <div className="space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-transparent border border-amber-400/85 flex items-center justify-center shadow-[0_0_24px_rgba(249,115,22,0.42),inset_0_1px_0_rgba(255,255,255,0.65)] shrink-0">
                    <svg viewBox="0 0 48 48" className="w-8 h-8 animate-heartbeat" fill="none" aria-hidden="true">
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
                  <div className="min-w-0">
                    <h1
                      dir="ltr"
                      className="text-2xl sm:text-3xl font-black tracking-[0.14em] brand-gradient-text leading-none"
                    >
                      POMP NET
                    </h1>
                    <p
                      dir="ltr"
                      className="mt-1 text-xs font-bold tracking-[0.3em] text-amber-300 uppercase"
                    >
                      MOHAMMAD
                    </p>
                    <p dir="ltr" className="mt-1 text-[11px] text-sky-100 font-semibold">
                      Cloudflare Edge Panel · Dual VLESS &amp; Trojan
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <p dir="ltr" className="text-xs font-semibold italic text-amber-200">
                  &ldquo;Connect the World • Ultra Fast &amp; Always Online&rdquo;
                </p>
                <p className="text-xs text-sky-100 leading-relaxed">
                  {lang === 'fa'
                    ? 'کنترل پنل اختصاصی مدیریت کاربران، تغییر لوکیشن کلودفلر، آی‌پی تمیز و اتصال پایدار.'
                    : 'Dedicated control console for edge routing, user subscriptions, and instant Cloudflare deployment.'}
                </p>
              </div>
            </div>

            {/* Manual Authentication Form Column */}
            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center space-y-4">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  {mode === 'setup'
                    ? t.login.setupTab
                    : mode === 'register'
                      ? lang === 'fa'
                        ? 'ثبت‌نام مشتری جدید'
                        : 'Customer Registration'
                      : t.login.signInTab}
                </h2>
                <p className="text-xs text-sky-100 mt-1">
                  {mode === 'register'
                    ? lang === 'fa'
                      ? 'حساب مشتری بسازید تا وضعیت خود را در پورتال پیگیری کنید.'
                      : 'Create a customer account to access the portal.'
                    : lang === 'fa'
                      ? 'مشخصات مدیریت پنل یا حساب مشتری را وارد کنید.'
                      : 'Enter your administrator or customer credentials to continue.'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-1 rounded-xl bg-transparent border border-white/55">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-sky-500/45 border border-sky-400/75 text-white'
                      : 'text-white/95 hover:text-white'
                  }`}
                >
                  {t.login.signInTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                      : 'text-white/95 hover:text-white'
                  }`}
                >
                  {lang === 'fa' ? 'ثبت‌نام مشتری' : 'Register'}
                </button>
                {needsSetup ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('setup');
                      setError('');
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      mode === 'setup'
                        ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                        : 'text-white/95 hover:text-white'
                    }`}
                  >
                    {t.login.setupTab}
                  </button>
                ) : null}
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-600/35 border border-red-400/75 px-3.5 py-2.5 text-xs font-medium text-white"
                >
                  {error}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label htmlFor="login-username" className="block text-xs font-bold text-amber-200 mb-1.5">
                    {t.login.username}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-username"
                      type="text"
                      dir="ltr"
                      autoComplete="username"
                      minLength={3}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={mode === 'setup' ? 'Choose Admin Username' : 'Username'}
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#030614]/70 border border-white/65 text-xs sm:text-sm text-white font-mono font-semibold placeholder:text-slate-300 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/70 crystal-text-shadow transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-bold text-amber-200 mb-1.5">
                    {t.login.password}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                      minLength={4}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'setup' ? 'Choose Strong Password' : 'Password'}
                      required
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#030614]/70 border border-white/65 text-xs sm:text-sm text-white font-mono font-semibold placeholder:text-slate-300 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/70 crystal-text-shadow transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-white hover:text-amber-300 transition-colors cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {needsSetup && mode === 'setup' && (
                <p className="text-[11px] font-semibold text-amber-200 leading-relaxed">{t.login.setupHint}</p>
              )}

              {/* Molten Orange Login CTA */}
              <motion.button
                type="submit"
                disabled={loading}
                whileTap={{scale: 0.99}}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-[0_8px_24px_rgba(249,115,22,0.45)] border border-amber-300/65 transition-all disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
              >
                <span>
                  {loading
                    ? t.login.submitting
                    : mode === 'setup'
                      ? t.login.setupSubmit
                      : mode === 'register'
                        ? lang === 'fa'
                          ? 'ایجاد حساب مشتری'
                          : 'Create Customer Account'
                        : t.login.submit}
                </span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>

              {/* Remember Session (Not Auto-Login) + Help */}
              <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                <button
                  type="button"
                  onClick={() => setRememberMe((prev) => !prev)}
                  className="inline-flex items-center gap-2 text-amber-200 hover:text-white font-semibold cursor-pointer select-none"
                >
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                      rememberMe
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-[#030614]/60 border-white/60'
                    }`}
                  >
                    {rememberMe && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span>{lang === 'fa' ? 'مرا به خاطر بسپار' : 'Keep Session'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowForgotHint((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-sky-200 hover:text-amber-300 font-semibold transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>{lang === 'fa' ? 'راهنمای دسترسی' : 'Access Help'}</span>
                </button>
              </div>

              {showForgotHint && (
                <div className="rounded-xl bg-[#030614]/70 border border-sky-400/70 p-3 text-[11px] font-medium text-white leading-relaxed space-y-1.5">
                  <p>
                    {lang === 'fa'
                      ? 'نام کاربری و رمز عبور اختصاصی خود را وارد کنید. در صورت تغییر از تنظیمات کلودفلر، متغیرهای ADMIN_USER و ADMIN_PASS یا POMP_ADMIN_KEY اعمال می‌شوند.'
                      : 'Enter your credentials manually. Cloudflare Worker secrets ADMIN_USER, ADMIN_PASS, or POMP_ADMIN_KEY override default admin credentials.'}
                  </p>
                  <a
                    href="/portal"
                    className="inline-block text-amber-300 hover:text-white underline font-bold"
                  >
                    {lang === 'fa' ? 'ورود مستقیم به پورتال مشتریان (/portal)' : 'Open Customer Portal (/portal)'}
                  </a>
                </div>
              )}
            </div>
          </div>
        </motion.form>
      </main>

      {/* Bottom Compact Glass Strip */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto">
        <div className="rounded-xl bg-[#030614]/65 border border-white/60 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-white crystal-text-shadow shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]">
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
