<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:08090b,55:30343b,100:ff234b&height=210&section=header&text=POMP%20NET%20MOHAMMAD&fontSize=38&fontColor=ffffff&fontAlignY=38&desc=EDGE%20GATEWAY%20%7C%20PRIVATE%20PANEL&descAlignY=62&descSize=15" alt="POMP NET MOHAMMAD" width="100%" />

**پنل مدیریت و درگاه Edge با برند اختصاصی POMP NET MOHAMMAD**

[ورود به پنل آنلاین](https://pomp-net-mohammad.mobailebartar-app179.workers.dev) · [گزارش انتشار](https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare/actions) · [کانال و پشتیبانی تلگرام](https://t.me/NovaTunneli)

</div>

---

## وضعیت واقعی پروژه

> این پروژه یک پنل مستقل مبتنی بر Cloudflare Workers است. به بک‌اند، دیتابیس یا API پنل Nahan و نیز به PasarGuard متصل نشده است. هیچ‌یک از این اتصال‌ها را نباید فعال یا تکمیل‌شده فرض کرد.

| مورد | وضعیت |
|---|---|
| ساخت فرانت‌اند و بررسی TypeScript | موفق در اجرای انتشار شمارهٔ ۸۸ |
| انتشار Cloudflare Worker | موفق؛ نسخهٔ منتشرشده با Commit `7c01a522` |
| تست عمومی `/health` | موفق |
| تست عمومی اطلاعات برند | موفق |
| تست عمومی وضعیت احراز هویت | موفق |
| ورود واقعی مدیر و مدیریت کامل کاربران | هنوز تست سرتاسری نشده |
| دریافت اشتراک و اتصال با v2rayNG | هنوز تست نشده |
| شمارش واقعی ترافیک در اتصال کلاینت | هنوز تأیید نشده |
| اتصال به Nahan یا PasarGuard | انجام نشده |
| اتصال به VPS/Xray فیزیکی | انجام نشده |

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
