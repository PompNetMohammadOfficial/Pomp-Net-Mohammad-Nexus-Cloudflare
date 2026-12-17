# راه‌اندازی امن مدیر POMP NET MOHAMMAD

## وضعیت فعلی
Worker پیش‌نمایش از متغیر مخفی Cloudflare با نام `POMP_ADMIN_KEY` برای ورود مدیر استفاده می‌کند. رمز مدیر از دیتابیس خوانده نمی‌شود و مقدار ثابت پیش‌فرض ندارد. اگر این Secret تنظیم نشده باشد، ورود مدیر عمداً رد می‌شود.

## تنظیم Secret در Cloudflare با موبایل
1. وارد داشبورد Cloudflare شوید.
2. از منوی **Workers & Pages**، Worker با نام `pomp-net-mohammad-core-preview` را باز کنید.
3. به **Settings** و سپس **Variables and Secrets** بروید.
4. بخش **Secrets** را باز کنید و **Add** را بزنید.
5. نام متغیر را دقیقاً `POMP_ADMIN_KEY` قرار دهید.
6. برای مقدار، یک رمز تصادفیِ یکتا و بلند (حداقل 32 کاراکتر) بسازید. از رمز قبلی یا رمز تکراری استفاده نکنید.
7. نوع را **Secret** انتخاب کنید، ذخیره کنید و اگر Cloudflare خواست Worker را Deploy کنید.
8. پس از Deploy، این نشانی را باز کنید:
   `https://pomp-net-mohammad-core-preview.mobailebartar-app179.workers.dev/health`
9. فقط وقتی مقدار `adminSecretConfigured` برابر `true` شد، تنظیم Secret تأیید شده است.

**مهم:** مقدار Secret را در چت، README، کد، یا پیام تلگرام ارسال نکنید. این مقدار فقط باید در بخش Secret خود Cloudflare ثبت شود.

## آزمون‌های انتشار
GitHub Actions باید این موارد را بررسی کند:
- سلامت Worker و اتصال D1
- فعال بودن Secret مدیر
- نمایش برند POMP NET MOHAMMAD
- رد کردن درخواست همگام‌سازی بدون احراز هویت با HTTP 401

تا وقتی همه این بررسی‌ها سبز نشده‌اند، نسخهٔ اصلی `main` نباید جایگزین شود.
