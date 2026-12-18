import React, {useMemo, useState} from 'react';
import {Check, Copy, Download, FileText, Github, Send} from 'lucide-react';
import type {PanelSettings} from '../types/panel.ts';
import {copyText, telegramUrl} from '../utils/format.ts';

export function buildPompNetReadme(settings?: PanelSettings): string {
  const repoUrl =
    settings?.githubUrl || 'https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare';
  const tgChannel = settings?.telegramChannel || '@pompnet';
  const tgGroup = settings?.telegramGroup || '@pompnett';
  const tgSupport = settings?.telegramSupport || '@NovaTunneli';
  const brand = settings?.brandName || 'Pomp Net Mohammad';
  const wsPath = settings?.wsPath || '/pompnet-ws';
  const serverHost = settings?.serverHost || 'pompnet-edge.workers.dev';
  const proxyIp = settings?.proxyIp || 'cdn.xn--b6gac.eu.org';

  return `<div align="center">

<!-- Animated Obsidian-Amber-Sapphire Flame Header -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:03050c,40:0f172a,75:0284c7,100:f59e0b&height=230&section=header&text=${encodeURIComponent(brand)}&fontSize=46&fontColor=ffffff&fontAlignY=38&desc=Cloudflare%20Edge%20VLESS%20%2B%20Trojan%20Panel%20%E2%9A%A1%20Obsidian%20Amber%20Sapphire%20Edition&descAlignY=62&descSize=16&animation=fadeIn" alt="${brand} Banner" width="100%" />

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Outfit&weight=700&size=22&duration=3000&pause=900&color=FBBF24&center=true&vCenter=true&width=780&lines=Pomp+Net+Mohammad+%F0%9F%94%A5+Supreme+Cloudflare+Edge+Panel;Real+Dual+VLESS+%2B+Trojan+Core+on+Cloudflare+Workers;Clean+IP+Radar+Pro+%7C+Single-File+_worker.js+%7C+Fail-Safe+Bot;Universal+%2Fsub+for+v2rayNG+%7C+Hiddify+%7C+Clash+Meta+%7C+sing-box" alt="Typing SVG" />
</p>

<p align="center">
  <a href="https://deploy.workers.cloudflare.com/?url=${encodeURIComponent(repoUrl)}">
    <img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare Workers" />
  </a>
</p>

<!-- Official Community & Repository Badges -->
<p align="center">
  <a href="https://t.me/${tgChannel.replace('@', '')}">
    <img src="https://img.shields.io/badge/Telegram%20Channel-${encodeURIComponent(tgChannel)}-0EA5E9?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Channel" />
  </a>
  <a href="https://t.me/${tgGroup.replace('@', '')}">
    <img src="https://img.shields.io/badge/Telegram%20Group-${encodeURIComponent(tgGroup)}-0284C7?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Group" />
  </a>
  <a href="https://t.me/${tgSupport.replace('@', '')}">
    <img src="https://img.shields.io/badge/Admin%20Support-${encodeURIComponent(tgSupport)}-F59E0B?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Support" />
  </a>
  <a href="${repoUrl}">
    <img src="https://img.shields.io/badge/GitHub-Repository-070B16?style=for-the-badge&logo=github&logoColor=FBBF24" alt="GitHub Repository" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Edge%20Engine-Cloudflare%20Workers%20(%20cloudflare%3Asockets%20)-0ea5e9?style=flat-square" alt="Cloudflare Workers" />
  <img src="https://img.shields.io/badge/Protocols-VLESS%20%2B%20Trojan%20%2B%20Fragment%20%2B%200--RTT-f59e0b?style=flat-square" alt="Protocols" />
  <img src="https://img.shields.io/badge/Storage-Cloudflare%20D1%20SQLite%20%2B%20KV-0284c7?style=flat-square" alt="Storage" />
  <img src="https://img.shields.io/badge/Security-Scrypt%20%2B%20Partitioned%20Cookies-10b981?style=flat-square" alt="Security" />
  <img src="https://img.shields.io/badge/Telegram%20Bot-Isolated%20%26%20Fail--Safe-f97316?style=flat-square" alt="Telegram Bot" />
</p>

</div>

---

## 💎 معرفی و بیانیه رسمی پروژه (Project Overview)

**${brand}** یک پلتفرم نسل بعدی مدیریت و توزیع پروکسی‌های لبه (**Cloudflare Edge Panel**) است که با تکیه بر معماری کاملاً بدون سرور (**100% Zero-VPS**) طراحی شده است. در این سامانه، هیچ نیازی به خرید یا نگهداری سرورهای گران‌قیمت لینوکسی وجود ندارد؛ بلکه تمام فرآیند احراز هویت، مسیریابی هوشمند، شکستن فیلترینگ با تکنولوژی **TLS Fragmentation** و تونل‌زنی فوق‌سریع **VLESS** و **Trojan** مستقیماً بر بستر شبکه جهانی **Cloudflare Workers** و سوکت‌های لبه‌ای \`cloudflare:sockets\` اجرا می‌شود.

> **طراحی و پیاده‌سازی توسط تیم پمپ نت محمد** — واسط کاربری لوکس شیشه‌ای کریستال Obsidian-Amber-Sapphire، سامانه رادار پایش آی‌پی‌های تمیز، پکیج اختصاصی تک‌فایل \`_worker.js\` با کنترل‌پنل داخلی، موتور کامپایل اشتراک ۴ کلاینته و ربات تلگرام کاملاً مستقل و ضدقطعی.

---

## 🔐 مشخصات ورود پیش‌فرض (Default Credentials)

جهت ورود اولیه به پنل مدیریت در تمامی حالت‌ها (لوکال، ورکر کلودفلر، داکر و سرور اختصاصی):

| پارامتر | مقدار پیش‌فرض | توضیحات |
| :--- | :--- | :--- |
| **نام کاربری (Username)** | \`ADMIN_tanel9990\` | قابل تغییر در پنل پس از ورود |
| **رمز عبور (Password)** | \`ADMIN_tanel999000\` | رمزنگاری‌شده با Scrypt و هش نمک‌دار |
| **ورود در اولین اجرا** | **امکان ثبت اکانت جدید** | در ورود اول می‌توانید مستقیماً اکانت دلخواه خود را روی پنل بسازید |
| **حفظ نشست امن** | **کوکی‌های Partitioned + HttpOnly** | محافظت در برابر حملات CSRF و XSS در مرورگرهای مدرن |

---

## ⚡ ماتریس قابلیت‌های جامع و کلیدی (Feature Matrix)

| بخش | قابلیت | توضیح تخصصی و کاربردی |
| :--- | :--- | :--- |
| **هسته لبه (Edge Core)** | **دوگانه VLESS + Trojan** | اتصال مستقیم باینری از طریق سوکت‌های لبه کلودفلر بدون نیاز به هسته خارجی؛ پردازش بایت‌های UUID برای VLESS و اعتبارسنجی هگز هش SHA-224 برای Trojan. |
| **شکست فیلترینگ (Anti-DPI)** | **TLS Fragmentation پیشرفته** | شکستن بسته‌های \`ClientHello\` تی‌ال‌اس با ابعاد و فواصل تصادفی جهت عبور تضمینی از تجهیزات بازرسی عمیق بسته‌ها (DPI). |
| **شتاب شبکه** | **0-RTT WebSocket Early Data** | ارسال اولین بسته درخواست همراه با Handshake وب‌سوکت با هدر \`Sec-WebSocket-Protocol\` و پارامتر \`?ed=2560\` جهت کاهش تأخیر اولیه اتصال تا ۶۰ درصد. |
| **رادار آی‌پی تمیز** | **Clean IP Radar Pro** | ابزار اختصاصی سنجش تأخیر و پینگ لحظه‌ای رنج‌های آی‌پی کلودفلر متصل به اندپوینت \`/cdn-cgi/trace\` و تزریق ۳ آی‌پی برتر به تمام نودها با یک کلیک. |
| **مدیریت کاربران** | **Quota, Expiry, Multi-Device** | تعیین سقف حجم مجاز، تاریخ انقضا با محاسبه روزهای باقی‌مانده، محدودیت تعداد اتصالات هم‌زمان و کلید قطع اضطراری (Kill-Switch). |
| **سیستم اشتراک هوشمند** | **Universal \`/sub/:token\`** | تولید خودکار خروجی هماهنگ با کلاینت بر اساس User-Agent یا پارامتر \`?format=\`: بیس۶۴، کلش متا YAML، سینگ‌باکس JSON و Xray vJSON. |
| **ربات تلگرام ادمین** | **Fail-Safe & Isolated Bot** | مدیریت کامل کاربران از طریق منوی دکمه‌های شیشه‌ای تلگرام؛ بدون قطعی پنل در صورت اختلال اینترنت یا بلاک بودن تلگرام. |
| **باندل مستقل** | **Single-File \`_worker.js\`** | امکان کامپایل پنل مدیریت، پرتال اشتراک و موتور تونل به یک فایل یکپارچه جاوااسکریپت برای استقرار فوری بدون ابزارهای جانبی. |
| **آینه پشتیبان گیت‌هاب** | **Failover Raw Mirror** | همگام‌سازی لحظه‌ای کانفیگ‌ها روی گیت‌هاب با اکستنشن \`raw.githubusercontent.com\` برای دسترسی کلاینت‌ها در شرایط اختلال شدید. |
| **زنجیره پروکسی (Relay)** | **SOCKS5 / HTTP Chain** | امکان رله کردن ترافیک لبه کلودفلر از طریق یک پروکسی بالادستی جهت تغییر کشور خروجی و دسترسی به سرویس‌های حساس به آی‌پی. |

---

## 🏗️ معماری شبکه و گردش ترافیک (Architecture Diagram)

\`\`\`text
┌────────────────────────────────────────────────────────────────────────┐
│         کلاینت‌ها: v2rayNG · Hiddify · Clash Meta · sing-box · وب      │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ TLS 1.3 · Clean IP · Fragment (100-200)
                                    ▼
       ┌────────────────────────────────────────────────────────┐
       │         شبکه توزیع جهانی کلودفلر (Cloudflare Edge)     │
       │                   Workers & Sockets                    │
       └──────────────┬──────────────────────────┬──────────────┘
                      │                          │
        ┌─────────────┴────────────┐  ┌──────────┴───────────────┐
        ▼                          ▼  ▼                          ▼
   /<panelPath>               /sub/:token                   ${wsPath}
پنل مدیریت لوکس کریستال     پرتال هوشمند اشتراک           تونل VLESS + Trojan
  (Obsidian-Amber-Sapphire)   (Base64/Clash/sing-box)        (cloudflare:sockets)
        │                          │                             │
        └──────────────────────────┼─────────────────────────────┘
                                   │
                                   ▼
          ┌─────────────────────────────────────────────────────┐
          │      فضای ذخیره‌سازی ابری هیبریدی (D1 SQLite + KV)  │
          │         نشست‌های مدیر · کاربران · گزارش‌ها          │
          └─────────────────────────────────────────────────────┘
\`\`\`

---

## 🚀 ۵ روش نصب و استقرار کامل (Complete Deployment Guide)

### روش اول · استقرار مستقیم با یک کلیک از طریق پنل مدیریت (ساده‌ترین و سریع‌ترین)
1. وارد بخش **«دیپلوی روی کلودفلر»** در منوی پنل مدیریت شوید.
2. کلید اختصاصی **Cloudflare API Token** خود (با دسترسی‌های *Workers Scripts* و *KV Storage*) و **Account ID** را وارد کنید.
3. در صورت تمایل، نام کاربری، رمز عبور دلخواه و توکن ربات تلگرام خود را تعیین نمایید.
4. دکمه **«دیپلوی واقعی روی کلودفلر»** را بفشارید؛ سیستم به صورت خودکار باندل بهینه را کامپایل کرده، نیم‌اسپیس KV را ایجاد می‌کند و دامنه فعال ورکر را به شما تحویل می‌دهد.

---

### روش دوم · استقرار دستی فایل یکپارچه \`_worker.js\` (بدون نیاز به ابزار)
1. در پنل مدیریت، به برگه **«دیپلوی روی کلودفلر»** و بخش **«خروجی تک‌فایل \`_worker.js\`»** بروید.
2. بر روی گزینه **دانلود فایل \`_worker.js\`** یا **کپی به حافظه** کلیک کنید.
3. در پنل کلودفلر خود به مسیر زیر بروید:
   \`Workers & Pages\` ➔ \`Create application\` ➔ \`Create Worker\`
4. کد دانلود شده را به صورت کامل درون ادیتور وب جایگزین کرده و دکمه **Deploy** را بزنید.
5. به بخش **Settings ➔ Variables and Secrets ➔ KV Namespace Bindings** رفته و یک نیم‌اسپیس جدید با نام متغیر **\`POMPNET_KV\`** متصل نمایید تا پایگاه داده کاربران فعال شود.

---

### روش سوم · استقرار با خط فرمان Wrangler CLI (برای توسعه‌دهندگان)
\`\`\`bash
# ۱. دریافت سورس‌کد کامل مخزن
git clone ${repoUrl}.git
cd Pomp-Net-Mohammad-Nexus-Cloudflare

# ۲. نصب بسته‌ها
npm install

# ۳. ورود به حساب کلودفلر
npx wrangler login

# ۴. ساخت فضای ذخیره‌سازی ابری KV
npx wrangler kv namespace create POMPNET_KV

# ۵. کامپایل پروژه و دیپلوی روی لبه
npm run build
npx wrangler deploy
\`\`\`

---

### روش چهارم · استقرار خودمیزبان روی سرور اختصاصی / سرور مجازی (Node.js)
\`\`\`bash
# دریافت مخزن
git clone ${repoUrl}.git
cd Pomp-Net-Mohammad-Nexus-Cloudflare

# پیکربندی متغیرهای محیطی
cp .env.example .env
nano .env

# ساخت و راه‌اندازی
npm install
npm run build
npm start
\`\`\`

---

### روش پنجم · استقرار با داکر (Docker & Docker Compose)
\`\`\`bash
# اجرای فوری در کانتینر ایزوله
docker build -t pompnet-mohammad-panel .
docker run -d --name pompnet-edge -p 3000:3000 -v $(pwd)/data:/app/applet/data pompnet-mohammad-panel
\`\`\`

---

## 🤖 مستندات ربات تلگرام اختصاصی (Telegram Bot Commands)

ربات تلگرام پنل دارای ساختار ناهمگام و ایزوله است و از وب‌هوک مستقیم لبه کلودفلر استفاده می‌کند:

| دستور تلگرام | مجوز دسترسی | شرح کاربرد |
| :--- | :---: | :--- |
| \`/start\` | عمومی | نمایش پیام خوش‌آمد، وضعیت سلامت سرور و منوی شیشه‌ای |
| \`/new [نام] [حجم-گیگابایت] [روز]\` | مدیر / عمومی | صدور آنی کاربر جدید VLESS + Trojan همراه با لینک ساب و تصویر QR |
| \`/config [نام]\` | مدیر | دریافت فوری رشته‌های متنی کانفیگ‌ها برای یک کاربر خاص |
| \`/sub [نام]\` | مدیر | دریافت لینک اختصاصی ساب کاربر جهت ارسال به وی |
| \`/status\` | مدیر | گزارش لحظه‌ای تعداد کلاینت‌ها، مصرف کلی و وضعیت کیل‌سوئیچ |
| \`/users\` | مدیر | فهرست کامل کاربران ثبت‌شده به همراه حجم باقیمانده و تاریخ انقضا |
| \`/toggle [نام]\` | مدیر | فعال یا غیرفعال‌سازی موقت دسترسی کاربر بدون حذف کانفیگ |
| \`/cleanip\` | مدیر | استعلام آی‌پی‌های تمیز پیشنهادی بر اساس آخرین نتایج رادار |

---

## 📱 فرمت‌ها و ساختار لینک هوشمند اشتراک (\`/sub/:token\`)

لینک‌های اشتراک پنل پمپ نت محمد از نوع چندمنظوره (Universal Multi-Format) هستند:

| فرمت / کلاینت | نحوه فراخوانی در مرورگر یا نرم‌افزار | محتوای تحویلی |
| :--- | :--- | :--- |
| **پرتال وب کریستالی** | \`https://${serverHost}/sub/<token>\` | صفحه وب زیبا با نمایش حجم، روزهای مانده، لیست نودها و دکمه اتصال مستقیم |
| **v2rayNG / Hiddify / Streisand** | \`https://${serverHost}/sub/<token>?format=v2rayng\` | رشته کدهای Base64 شامل تمامی نودهای VLESS و Trojan به همراه قطعات Fragment |
| **Clash Meta / Mihomo** | \`https://${serverHost}/sub/<token>?format=clash\` | فایل کانفیگ YAML مجهز به گزینش خودکار بر اساس تأخیر (\`💎 Pomp Net Auto ⚡\`) |
| **sing-box (SFA / SFI)** | \`https://${serverHost}/sub/<token>?format=singbox\` | ساختار JSON استاندارد سینگ‌باکس با دیتور \`tls_fragment\` و ادغام مالتی‌پلسینگ |
| **Xray vJSON** | \`https://${serverHost}/sub/<token>?format=vjson\` | کانفیگ کامل هسته ایکس‌ری همراه با رول‌های دورزدن سایت‌های داخلی ایران |

---

## ⚙️ جدول متغیرهای محیطی (Environment Variables)

| نام متغیر | نوع | پیش‌فرض | شرح عملکرد |
| :--- | :---: | :--- | :--- |
| \`SERVER_HOST\` | رشته | \`${serverHost}\` | آدرس دامنه متصل به ورکر یا ورودی اصلی پنل |
| \`WS_PATH\` | رشته | \`${wsPath}\` | مسیر تبادل بسته‌های وب‌سوکت پروکسی |
| \`PANEL_PATH\` | رشته | خالی | در صورت پر بودن، پنل مدیریت پشت این مسیر استتار می‌شود |
| \`PROXY_IP\` | رشته | \`${proxyIp}\` | آی‌پی کمکی جهت عبور ترافیک از سرورهای میانی کلودفلر |
| \`TELEGRAM_BOT_TOKEN\`| رشته | اختیاری | توکن ربات تلگرام دریافتی از BotFather |
| \`TELEGRAM_ADMIN_ID\` | رشته | اختیاری | شناسه عددی تلگرام مدیر برای دریافت اعلان‌های ورود |
| \`SESSION_SECRET\` | رشته | خودکار | کلید امنیتی امضای کوکی‌ها و توکن‌های ورود |
| \`PORT\` | عدد | \`3000\` | پورت اجرای سرور در حالت Node.js |

---

## 🤝 کانال‌های اطلاع‌رسانی و پشتیبانی رسمی

<div align="center">

| کانال ارتباطی | آدرس رسمی | توضیحات |
| :---: | :---: | :--- |
| **کانال رسمی تلگرام** | [${tgChannel}](https://t.me/${tgChannel.replace('@', '')}) | اخبار به‌روزرسانی‌ها، اطلاعیه‌ها و آی‌پی‌های تمیز جدید |
| **گروه گفتگو و تبادل نظر** | [${tgGroup}](https://t.me/${tgGroup.replace('@', '')}) | پاسخ‌گویی به سوالات، گزارش سرعت و بحث‌های فنی |
| **پشتیبانی مستقیم ادمین** | [${tgSupport}](https://t.me/${tgSupport.replace('@', '')}) | ارتباط مستقیم با توسعه‌دهندگان **${brand}** |
| **مخزن رسمی گیت‌هاب** | [${repoUrl.split('/').slice(-2).join('/')}](${repoUrl}) | مشارکت، ستاره دادن و بررسی سورس‌کدها |

<br />

\`\`\`text
کدنویسی‌شده با ❤️ و افتخار توسط تیم پمپ نت محمد
${brand} © 2026 · Secure · Fast · Unlimited · Zero-VPS Cloudflare Edge
\`\`\`

</div>
`;
}

interface ReadmeTabProps {
  settings: PanelSettings;
}

export const ReadmeTab: React.FC<ReadmeTabProps> = ({settings}) => {
  const [viewMode, setViewMode] = useState<'preview' | 'markdown'>('preview');
  const [copied, setCopied] = useState(false);

  const readmeContent = useMemo(() => buildPompNetReadme(settings), [settings]);

  const handleCopy = async () => {
    const ok = await copyText(readmeContent);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([readmeContent], {type: 'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'README.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="neon-panel-surface rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-base font-bold text-white">GitHub README.md Studio</h2>
            <p className="text-xs text-sky-100">
              Obsidian-Amber-Sapphire README ready for{' '}
              <a
                href={settings.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="underline text-amber-200 hover:text-white"
              >
                {settings.githubUrl}
              </a>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#030614]/44 border border-white/15">
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'preview' ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Styled Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode('markdown')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'markdown' ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Raw Markdown
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied README' : 'Copy Markdown'}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download README.md
          </button>
        </div>
      </div>

      {viewMode === 'markdown' ? (
        <div className="neon-panel-surface rounded-2xl overflow-hidden">
          <pre className="p-4 bg-[#030614]/44 text-xs font-mono text-sky-100/90 overflow-x-auto leading-relaxed whitespace-pre-wrap">
            {readmeContent}
          </pre>
        </div>
      ) : (
        <div className="neon-panel-surface rounded-2xl p-4 sm:p-8 space-y-8">
          {/* Simulated GitHub Hero Banner */}
          <div className="rounded-2xl overflow-hidden border border-amber-400/35 bg-gradient-to-br from-[#070b18]/30 via-[#0c1a36]/30 to-amber-500/18 p-8 text-center">
            <h1 className="text-3xl sm:text-4xl font-extrabold brand-gradient-text tracking-tight">
              {settings.brandName}
            </h1>
            <p className="mt-2 text-sm text-slate-200">
              Next-Gen VLESS &amp; Xray-Core Panel · Cloudflare Edge Edition
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 text-xs">
              <a
                href={telegramUrl(settings.telegramChannel)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600/80 hover:bg-sky-500 text-white font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Channel {settings.telegramChannel}
              </a>
              <a
                href={telegramUrl(settings.telegramGroup)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-700/80 hover:bg-sky-600 text-white font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Group {settings.telegramGroup}
              </a>
              <a
                href={telegramUrl(settings.telegramSupport)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white font-semibold transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                Support {settings.telegramSupport}
              </a>
              <a
                href={settings.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#030614]/44 border border-amber-400/35 text-amber-100 hover:text-white font-semibold transition-colors"
              >
                <Github className="w-3.5 h-3.5" />
                GitHub Repo
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-base font-bold text-white">Architecture Flow</h3>
              <pre className="p-4 rounded-xl bg-[#030614]/44 border border-amber-500/20 text-xs font-mono text-sky-100 overflow-x-auto leading-relaxed">
{`[ Client: v2rayNG / Hiddify / Clash ]
                 │  TLS 1.3
                 ▼
     [ Cloudflare Edge Network ]
                 │  WebSocket (${settings.wsPath})
                 ▼
    [ Edge Worker Gateway (:$PORT) ]
       ├── /            ► Panel UI
       ├── /sub/:token  ► Sub Engine
       └── ${settings.wsPath} ► Xray :${settings.inboundPort}`}
              </pre>
            </div>

            <div className="space-y-3">
              <h3 className="text-base font-bold text-white">Environment Variables</h3>
              <div className="rounded-xl border border-amber-500/20 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#030614]/44 text-amber-100/85">
                    <tr>
                      <th className="px-3 py-2">Variable</th>
                      <th className="px-3 py-2">Default</th>
                      <th className="px-3 py-2">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-500/15 font-mono">
                    <tr>
                      <td className="py-2 px-3.5 text-amber-200">ADMIN_USER</td>
                      <td className="py-2 px-3.5 text-white">ADMIN_tanel9990</td>
                      <td className="py-2 px-3.5 font-sans text-sky-100">Login user</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3.5 text-amber-200">ADMIN_PASS</td>
                      <td className="py-2 px-3.5 text-white">ADMIN_tanel999000</td>
                      <td className="py-2 px-3.5 font-sans text-sky-100">Login pass</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3.5 text-amber-200">SERVER_HOST</td>
                      <td className="py-2 px-3.5 text-white truncate max-w-[140px]">
                        {settings.serverHost}
                      </td>
                      <td className="py-2 px-3.5 font-sans text-sky-100">SNI / Host</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3.5 text-amber-200">WS_PATH</td>
                      <td className="py-2 px-3.5 text-white">{settings.wsPath}</td>
                      <td className="py-2 px-3.5 font-sans text-sky-100">Xray path</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
