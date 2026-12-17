<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:08090b,55:30343b,100:ff234b&height=210&section=header&text=POMP%20NET%20MOHAMMAD&fontSize=38&fontColor=ffffff&fontAlignY=38&desc=PRIVATE%20EDGE%20CONTROL%20PANEL&descAlignY=62&descSize=15" alt="POMP NET MOHAMMAD" width="100%" />

**پنل مدیریتی اختصاصی POMP NET MOHAMMAD**

[ورود به پنل زنده](https://pomp-net-mohammad-nahan.mobailebartar-app179.workers.dev/) · [گزارش انتشارها](https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare/actions) · [پشتیبانی تلگرام](https://t.me/NovaTunneli)

</div>

---

## وضعیت عملیاتی فعلی

| بخش | وضعیت |
|---|---|
| رابط React فارسی و راست‌چین | در Worker به‌صورت asset منتشر می‌شود؛ build موفق |
| پوستهٔ موبایل و طراحی اختصاصی | در src/index.css و کامپوننت‌های React ثبت شده |
| Worker production | اجرای GitHub Actions شمارهٔ ۳۶ موفق |
| D1 پایدار | binding با نام POMPNET_DB؛ تست زندهٔ SELECT 1 موفق |
| صفحهٔ اصلی | پاسخ HTML و برند POMP NET MOHAMMAD در smoke test تأیید شد |
| API وضعیت ورود | پاسخ /api/auth/status در smoke test تأیید شد |
| ورود مدیر | راه‌اندازی اولیه در اولین ورود؛ باید نام کاربری و رمز قوی خودت را ثبت کنی |
| PasarGuard API | نشانی پایه تنظیم شده؛ کلید API هنوز به‌عنوان Worker Secret ثبت نشده |
| دریافت کاربران و مدیریت کاربران PasarGuard | کد API و رابط موجود؛ تا ثبت Secret و تست با سرور واقعی تأیید عملیاتی نشده |
| لینک اشتراک PasarGuard | مسیر امن /pg-sub/{token} پیاده‌سازی شده؛ تست با توکن واقعی هنوز انجام نشده |
| اتصال V2RayNG | تا تست یک کاربر و اشتراک واقعی روی گوشی تأیید نشده |
| اجرای Xray داخل Worker | وجود ندارد؛ Worker جایگزین Xray روی VPS نیست و نباید آمار یا اتصال ساختگی نمایش دهد |

## معماری انتشار

- رابط کاربری از src/ با Vite ساخته می‌شود.
- Worker اصلی production: worker/index.ts.
- فایل‌های خروجی رابط از dist/ با binding ASSETS ارائه می‌شوند.
- پایگاه دادهٔ D1 با binding POMPNET_DB به Worker وصل است.
- تنظیمات انتشار: wrangler.nahan.toml و wrangler.toml.
- فایل قدیمی nahan/_worker.js دیگر entrypoint انتشار production نیست.
- GitHub Actions قبل از deploy، build و dry-run را اجرا می‌کند و بعد از deploy سلامت D1، API وضعیت ورود و صفحهٔ اصلی را از URL عمومی بررسی می‌کند.

## راه‌اندازی امن مدیر

در اولین بازدید از پنل، صفحهٔ راه‌اندازی اولیه نمایش داده می‌شود. نام کاربری اختصاصی و رمز عبور قوی بساز؛ رمز را در گفت‌وگو یا GitHub قرار نده. رمز پیش‌فرض عمومی برای پنل تعریف نشده است.

## تکمیل اتصال PasarGuard

Worker برای اتصال به PasarGuard این متغیرها را استفاده می‌کند:

- PASARGUARD_BASE_URL: در تنظیمات انتشار روی https://mohammadpompnetpanel.paroond.ir قرار گرفته است.
- PASARGUARD_API_KEY: باید در Cloudflare به‌عنوان Worker Secret ثبت شود؛ این مقدار نباید داخل فایل‌های مخزن قرار گیرد.

در Cloudflare:
1. Workers & Pages را باز کن.
2. Worker با نام pomp-net-mohammad-nahan را انتخاب کن.
3. Settings → Variables and Secrets را باز کن.
4. در بخش Secrets یک Secret با نام دقیق PASARGUARD_API_KEY بساز و API Key صادرشده از PasarGuard را همان‌جا وارد کن.
5. Worker را Deploy کن.

بعد از ثبت Secret، وارد پنل شو و بخش کاربران یا نودها را تازه‌سازی کن. پاسخ موفق API، ایجاد کاربر و لینک /pg-sub/ باید جداگانه تست شوند. اگر اتصال شبکهٔ سرور از HTTPS عمومی به پورت داخلی 8000 محدود باشد، Nginx باید درخواست‌های /api/ و /sub/ را روی پورت 443 به سرویس محلی PasarGuard هدایت کند؛ تا آن زمان اتصال واقعی را موفق اعلام نمی‌کنیم.

## آدرس‌ها

- پنل زنده: https://pomp-net-mohammad-nahan.mobailebartar-app179.workers.dev/
- Health: https://pomp-net-mohammad-nahan.mobailebartar-app179.workers.dev/health
- مخزن: https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare
- شاخهٔ production: pompnet-nahan-jinx-final
- پشتیبانی: [@NovaTunneli](https://t.me/NovaTunneli)

---

**POMP NET MOHAMMAD**
