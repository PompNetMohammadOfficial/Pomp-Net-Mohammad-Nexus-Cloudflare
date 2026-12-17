<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:08090b,55:30343b,100:ff234b&height=210&section=header&text=POMP%20NET%20MOHAMMAD&fontSize=38&fontColor=ffffff&fontAlignY=38&desc=EDGE%20GATEWAY%20%7C%20PRIVATE%20PANEL&descAlignY=62&descSize=15" alt="POMP NET MOHAMMAD" width="100%" />

**پنل مدیریت و درگاه Edge با برند اختصاصی POMP NET MOHAMMAD**

[ورود به پنل آنلاین](https://pomp-net-mohammad.mobailebartar-app179.workers.dev) · [گزارش انتشار](https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare/actions) · [کانال و پشتیبانی تلگرام](https://t.me/NovaTunneli)

</div>

---

## وضعیت واقعی پروژه

> وضعیت این مخزن را از «انتشار Worker» جدا از «اتصال به سرویس‌های مبدأ» گزارش می‌کنیم. موفقیت Build یا پاسخ `/health` به‌تنهایی اتصال VPN یا PasarGuard را ثابت نمی‌کند.

| مورد | وضعیت قابل ادعا |
|---|---|
| رابط کاربری اختصاصی POMP NET MOHAMMAD | در مخزن موجود |
| Cloudflare Worker و مسیر عمومی `/health` | انتشار شمارهٔ ۱۱۸ موفق؛ تست زندهٔ همان اجرا HTTP 200 و `ok:true` برگرداند |
| احراز هویت پنل Worker | پیاده‌سازی شده؛ تست ورود کامل باید جداگانه انجام شود |
| API خواندنی PasarGuard | مسیرهای سلامت، کاربران، نودها، Inbounds و منابع پیاده‌سازی شده؛ اتصال زنده هنوز به‌علت خطای شبکهٔ مبدأ تأیید نشده است |
| مدیریت کاربران PasarGuard | فرم ساخت کاربر با تنظیمات پیش‌فرض خود PasarGuard، ویرایش وضعیت/حجم/انقضا، حذف و صفرکردن مصرف به کد پنل اضافه شده؛ عملیات زنده هنوز به‌علت عدم دسترسی شبکهٔ مبدأ تست نشده‌اند |
| لینک اشتراک PasarGuard | پراکسی `/pg-sub/{token}` پیاده‌سازی شده؛ تست آخر در انتشار ۱۱۸ با HTTP 521 شکست خورد، پس دسترسی به مبدأ و اتصال V2RayNG تأیید نشده است |
| ویرایش حجم و انقضا در رابط کاربری | کنترل ویرایش سقف حجم و تاریخ انقضا اضافه شده؛ ثبت واقعی آن تا رفع دسترسی شبکه و تست با API Key معتبر تأیید نشده است |
| نمایش نودها، Inbounds و گروه‌های PasarGuard | واکشی مستقیم API و نمایش پاسخ واقعی اضافه شده؛ عملیات ساخت/ویرایش/حذف این منابع در رابط POMP هنوز پیاده‌سازی نشده است |
| شمارش مصرف واقعی از ترافیک کلاینت‌ها | فقط در صورتی قابل اتکاست که همان مسیر ترافیک واقعاً از موتور ثبت‌کننده عبور کند؛ آمار Worker نباید به‌جای آمار PasarGuard معرفی شود |
| اجرای Xray روی Cloudflare Worker | وجود ندارد؛ endpoint تولید JSON ساختگی Xray غیرفعال و پاسخ 501 شفاف جایگزین شد |
| Nahan و Failover خودکار | راه‌اندازی نشده؛ Worker مستقل Nahan، ذخیره‌سازی D1 و همگام‌سازی هویت کاربران لازم است |
| واردکردن کد Genix/SuperJinX | انجام نشده؛ بدون مجوز بازبرندسازی قابل استناد، کد دارای محدودیت مجوز وارد نشده است |

## اصلاحات اخیر کد

- فرم ساخت کاربر مستقیماً به `POST /api/user` در PasarGuard متصل شده و از `proxy_settings: {}` برای واگذاری تولید شناسه‌ها و تنظیمات پروتکل به خود PasarGuard استفاده می‌کند.
- صفحهٔ نودها، Inboundها و گروه‌ها اطلاعات را از API واقعی می‌خواند؛ این بخش فعلاً فقط خواندنی است.
- دکمهٔ افزودن نود از نتایج اسکن HTTP حذف شد؛ اسکن HTTP فقط دسترسی به میزبان را می‌سنجد و نود Xray نمی‌سازد.
- endpoint قبلی `/api/xray/config` که JSON محلی را شبیه کانفیگ Core نشان می‌داد، اکنون با HTTP 501 و توضیح روشن غیرفعال شده است.
- انتشارهای production در GitHub Actions اکنون با یک گروه concurrency اجرا می‌شوند تا نسخه‌های قدیمی‌تر هم‌زمان روی Worker منتشر نشوند.

## آخرین نتیجهٔ تست انتشار

در GitHub Actions، اجرای شمارهٔ ۱۱۸ با commit `fe50af036314abdcbe9dcdad0a65aad077a35562` موفق شد. نصب وابستگی‌ها بدون آسیب‌پذیری گزارش‌شده، TypeScript check و build موفق بودند؛ Worker با نسخهٔ `88e486cd-45cd-42cb-b25e-44f6c5a3eef6` منتشر شد. تست‌های عمومی همان اجرا: `/health` برابر HTTP 200، برند برابر HTTP 200 و وضعیت احراز هویت برابر HTTP 200 بود. اما تست درگاه اشتراک PasarGuard پاسخ HTTP 521 داد؛ بنابراین اتصال زنده به PasarGuard و کارکرد اشتراک در V2RayNG هنوز تأیید نشده است.

## اتصال امن PasarGuard

1. کلید API قدیمیِ افشاشده را در PasarGuard باطل کنید.
2. یک API Key تازه با حداقل مجوزهای لازم بسازید.
3. مقدار کلید را فقط در Cloudflare Worker Secret با نام دقیق `PASARGUARD_API_KEY` ذخیره کنید؛ مقدار کلید را در GitHub، کد، README یا گفت‌وگو قرار ندهید.
4. مقدار `PASARGUARD_BASE_URL` باید به آدرس HTTPS قابل‌دسترسی از Cloudflare اشاره کند. پورت سفارشی 8000 تنها وقتی قابل دسترسی است که مسیر DNS/شبکه اجازهٔ آن را بدهد.
5. پس از انتشار، در تنظیمات پنل «تست اتصال» را اجرا کنید، سپس فهرست کاربران را تازه‌سازی کنید.
6. برای تأیید اشتراک، لینک واقعی یک کاربر را در V2RayNG وارد و اتصال و مصرف را از خود PasarGuard بررسی کنید.

مسیرهای مدیریتی Worker فقط از API احراز‌شدهٔ PasarGuard عبور می‌کنند و API Key را به مرورگر ارسال نمی‌کنند. این مسیرها تا زمان آزمایش با کلید واقعی و سرور قابل‌دسترسی، «پیاده‌سازی‌شده اما تأییدنشده» محسوب می‌شوند.

## امکانات موجود در کد پروژه

- پنل فارسی و راست‌چین با برند POMP NET MOHAMMAD
- مدیریت کاربران و تنظیمات اشتراک در ذخیره‌ساز متصل به Worker
- ساخت لینک‌های اشتراک VLESS و Trojan و خروجی‌های سازگار با چند قالب کلاینت
- مسیر WebSocket در Worker و کد درگاه مبتنی بر Cloudflare Sockets
- تنظیمات Kill Switch و وضعیت فعال/غیرفعال درگاه
- بخش‌های ارتباط با ما، حمایت از پروژه و اطلاعیه‌ها
- تنظیمات ربات تلگرام؛ فعال‌سازی واقعی نیازمند توکن معتبر و پیکربندی امن است

وجود کد یا ساخته‌شدن لینک به‌تنهایی به معنی تأیید اتصال موفق VPN نیست. ورودی‌های Edge پیش‌فرض نیز نود فیزیکی VPS یا Xray مستقل نیستند.

## معماری

```text
v2rayNG / Hiddify / Clash / sing-box
                |
                v
       Cloudflare Worker
          |          |
          v          v
   WebSocket Edge   API / Panel
          |          |
          +----+-----+
               |
          Cloudflare KV
       (و D1 در صورت اتصال)
```

## انتشار

مخزن با GitHub Actions منتشر می‌شود. برای انتشار خودکار، Secretهای `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID` باید فقط در تنظیمات امن GitHub Actions نگهداری شوند؛ مقدار آن‌ها را در کد، README یا گفت‌وگو قرار ندهید.

## لینک‌های رسمی

- تلگرام: [@NovaTunneli](https://t.me/NovaTunneli)
- اینستاگرام: [mohammad_panel_pomp_net](https://instagram.com/mohammad_panel_pomp_net)
- یوتیوب: [pompnetmohammad_m](https://youtube.com/@pompnetmohammad_m)
- مخزن: [Pomp-Net-Mohammad-Nexus-Cloudflare](https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare)

---

<div align="center">

**کدنویسی‌شده توسط تیم پمپ نت محمد**

</div>
