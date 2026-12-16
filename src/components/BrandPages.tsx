import React from 'react';
import {ArrowUpRight, HeartHandshake, Instagram, Send, Youtube, Github, ShieldCheck, Sparkles, Megaphone, Share2} from 'lucide-react';

const BRAND = 'POMP NET MOHAMMAD';
const LINKS = {
  telegram: 'https://t.me/NovaTunneli',
  instagram: 'https://instagram.com/mohammad_panel_pomp_net',
  youtube: 'https://youtube.com/@pompnetmohammad_m',
  github: 'https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare',
};

function PageHeading({eyebrow, title, description, icon: Icon}: {eyebrow: string; title: string; description: string; icon: React.ComponentType<{className?: string}>}) {
  return <div dir="rtl" className="relative overflow-hidden rounded-3xl border border-slate-400/20 bg-gradient-to-br from-[#171c24] via-[#0d1118] to-[#170d13] p-5 sm:p-7 shadow-2xl">
    <div className="absolute -left-12 -top-16 h-48 w-48 rounded-full bg-[#ff234b]/10 blur-3xl"/>
    <div className="relative flex items-start gap-3">
      <div className="rounded-2xl border border-[#ff234b]/30 bg-[#ff234b]/10 p-3"><Icon className="h-6 w-6 text-[#ff536f]"/></div>
      <div className="min-w-0">
        <div className="text-[10px] font-bold tracking-[0.22em] text-[#ff8296]">{eyebrow}</div>
        <h2 className="mt-1 text-xl sm:text-2xl font-black text-white">{title}</h2>
        <p className="mt-2 max-w-2xl text-xs sm:text-sm leading-7 text-slate-300/75">{description}</p>
      </div>
    </div>
  </div>;
}

function SocialCard({href, title, handle, detail, icon: Icon, tone}: {href: string; title: string; handle: string; detail: string; icon: React.ComponentType<{className?: string}>; tone: string}) {
  return <a href={href} target="_blank" rel="noreferrer" className="group flex min-w-0 items-center gap-3 rounded-2xl border border-slate-400/15 bg-[#11161d]/85 p-4 transition hover:-translate-y-0.5 hover:border-[#ff536f]/45 hover:bg-[#171c24]">
    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${tone}`}><Icon className="h-5 w-5"/></span>
    <span className="min-w-0 flex-1 text-right">
      <span className="block text-sm font-bold text-white">{title}</span>
      <span dir="ltr" className="mt-0.5 block truncate text-[11px] font-mono text-slate-300/75">{handle}</span>
      <span className="mt-1 block text-[11px] text-slate-400">{detail}</span>
    </span>
    <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:text-[#ff536f]"/>
  </a>;
}

export function CommunityTab() {
  return <div className="space-y-5">
    <PageHeading eyebrow="OFFICIAL COMMUNITY · POMP NET MOHAMMAD" title="ارتباط با ما" description="راه‌های ارتباطی رسمی مجموعهٔ پمپ نت محمد؛ برای پشتیبانی، اطلاع از تازه‌ترین خبرها و دنبال‌کردن آموزش‌ها از پیوندهای زیر استفاده کن." icon={Send}/>
    <div dir="rtl" className="grid gap-3 sm:grid-cols-2">
      <SocialCard href={LINKS.telegram} title="تلگرام · کانال و ارتباط" handle="@NovaTunneli" detail="خبرها و ارتباط مستقیم با مجموعه" icon={Send} tone="border-sky-400/25 bg-sky-400/10 text-sky-300"/>
      <SocialCard href={LINKS.instagram} title="اینستاگرام رسمی" handle="@mohammad_panel_pomp_net" detail="معرفی پروژه و محتوای تصویری" icon={Instagram} tone="border-rose-400/25 bg-rose-400/10 text-rose-300"/>
      <SocialCard href={LINKS.youtube} title="یوتیوب رسمی" handle="@pompnetmohammad_m" detail="ویدئوها و آموزش‌های مجموعه" icon={Youtube} tone="border-red-400/25 bg-red-400/10 text-red-300"/>
      <SocialCard href={LINKS.github} title="مخزن رسمی پروژه" handle="PompNetMohammadOfficial" detail="کد و تغییرات پروژه پنل" icon={Github} tone="border-slate-300/25 bg-slate-300/10 text-slate-200"/>
    </div>
    <div dir="rtl" className="rounded-2xl border border-slate-400/15 bg-[#0d1118] p-4 text-xs leading-7 text-slate-300/75">
      <strong className="text-white">نکته امنیتی:</strong> اطلاعات ورود پنل، رمزها و توکن ربات را در پیام عمومی یا گروه منتشر نکن. برای پشتیبانی خصوصی از مسیر تلگرام استفاده کن.
    </div>
  </div>;
}

export function ProjectSupportTab() {
  return <div className="space-y-5">
    <PageHeading eyebrow="SUPPORT THE PROJECT · POMP NET MOHAMMAD" title="حمایت از پروژه" description="پمپ نت محمد با توسعه و نگهداری ابزارهای اختصاصی ادامه پیدا می‌کند. حمایت تو می‌تواند با معرفی پروژه، گزارش دقیق ایرادها، پیشنهاد قابلیت‌های کاربردی و همراهی در جامعهٔ رسمی انجام شود." icon={HeartHandshake}/>
    <div dir="rtl" className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border border-[#ff234b]/25 bg-gradient-to-br from-[#211018] to-[#11161d] p-5">
        <Sparkles className="h-6 w-6 text-[#ff536f]"/>
        <h3 className="mt-3 text-base font-black text-white">همراهی در توسعه</h3>
        <p className="mt-2 text-xs leading-7 text-slate-300/75">ایده‌ها و گزارش‌های قابل بازتولید کمک می‌کنند امکانات واقعی، پایدار و امن‌تر شوند.</p>
        <a href={LINKS.telegram} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#ff234b] px-4 py-2.5 text-xs font-bold text-white">ارتباط با مجموعه <ArrowUpRight className="h-4 w-4"/></a>
      </div>
      <div className="rounded-2xl border border-slate-400/15 bg-[#11161d] p-5">
        <Share2 className="h-6 w-6 text-slate-200"/>
        <h3 className="mt-3 text-base font-black text-white">معرفی پروژه</h3>
        <p className="mt-2 text-xs leading-7 text-slate-300/75">صفحهٔ رسمی پروژه را با افرادی که به ابزارهای متن‌باز و مدیریت سرویس علاقه دارند به اشتراک بگذار.</p>
        <a href={LINKS.github} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-400/25 bg-slate-400/10 px-4 py-2.5 text-xs font-bold text-white">مشاهده مخزن رسمی <ArrowUpRight className="h-4 w-4"/></a>
      </div>
    </div>
    <div dir="rtl" className="flex items-start gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4">
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"/>
      <p className="text-xs leading-7 text-slate-300/80">این صفحه هیچ درگاه پرداخت یا آدرس مالی تأییدنشده‌ای نمایش نمی‌دهد. اگر روش رسمی حمایت مالی اضافه شود، باید لینک معتبر آن از طرف مجموعه ثبت و آزمایش شود.</p>
    </div>
  </div>;
}

export function AnnouncementsTab() {
  return <div className="space-y-5">
    <PageHeading eyebrow="OFFICIAL BULLETIN · POMP NET MOHAMMAD" title="اطلاعیه‌های مجموعه پمپ نت محمد" description="پیام رسمی مجموعه درباره مسیر توسعه، امنیت حساب‌ها و نحوه استفاده از پنل اختصاصی." icon={Megaphone}/>
    <article dir="rtl" className="overflow-hidden rounded-3xl border border-[#ff234b]/20 bg-[#11161d]">
      <div className="border-b border-slate-400/10 bg-gradient-to-l from-[#32101a] via-[#1b1820] to-[#151a21] p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-[#ff8296]"><span className="rounded-full border border-[#ff536f]/30 bg-[#ff234b]/10 px-2.5 py-1">اطلاعیه رسمی</span><span>مجموعه POMP NET MOHAMMAD</span></div>
        <h3 className="mt-3 text-lg sm:text-xl font-black leading-8 text-white">مسیر تازهٔ توسعه و پشتیبانی پنل اختصاصی پمپ نت محمد</h3>
        <p className="mt-2 text-xs leading-6 text-slate-300/65">پیام مدیریت مجموعه به کاربران و همراهان پروژه</p>
      </div>
      <div className="space-y-4 p-5 sm:p-7 text-xs sm:text-sm leading-8 text-slate-300/85">
        <p>همراهان گرامی؛ مجموعهٔ <strong className="text-white">POMP NET MOHAMMAD</strong> توسعهٔ پنل اختصاصی خود را با تمرکز بر مدیریت ساده‌تر کاربران، ساخت اشتراک‌های اختصاصی، پشتیبانی از قالب‌های متداول کانفیگ و ابزارهای مدیریتی ادامه می‌دهد.</p>
        <p>هدف ما این است که هر کانفیگ از اطلاعات واقعی کاربر و نودهای ثبت‌شده ساخته شود؛ نام و نشان مجموعه در پنل، ربات و فایل‌های اشتراک یکپارچه باشد و وضعیت سرویس‌ها به‌جای عددهای نمایشی، بر پایهٔ دادهٔ قابل بررسی نشان داده شود.</p>
        <p>برای حفظ امنیت، رمز ورود پنل و توکن ربات را محرمانه نگه دارید. کانفیگ و لینک اشتراک هر کاربر نیز اطلاعات اختصاصی اوست؛ آن را فقط در اختیار دستگاه‌ها و افراد مورد اعتماد قرار دهید.</p>
        <p>اگر با خطا، قطعی یا اشکال در ساخت اشتراک روبه‌رو شدید، نام بخش، زمان رخداد و تصویر خطا را از راه ارتباط رسمی ارسال کنید. لطفاً رمزها، توکن‌ها و لینک کامل اشتراک را در گزارش عمومی قرار ندهید.</p>
        <div className="rounded-2xl border border-[#ff234b]/20 bg-[#ff234b]/5 p-4 font-semibold text-white">با احترام، تیم توسعه و پشتیبانی POMP NET MOHAMMAD</div>
      </div>
    </article>
  </div>;
}

export function AnnouncementSpotlight({onOpen}: {onOpen: () => void}) {
  return <button type="button" onClick={onOpen} dir="rtl" className="group mb-5 flex w-full items-center gap-3 rounded-2xl border border-[#ff234b]/25 bg-gradient-to-l from-[#2b1019]/90 via-[#171a21] to-[#11161d] p-4 text-right transition hover:border-[#ff536f]/55">
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#ff536f]/30 bg-[#ff234b]/10"><Megaphone className="h-5 w-5 text-[#ff536f]"/></span>
    <span className="min-w-0 flex-1"><span className="block text-[10px] font-bold text-[#ff8296]">اطلاعیه رسمی مجموعه</span><span className="mt-1 block truncate text-xs font-bold text-white">پیام تازهٔ تیم POMP NET MOHAMMAD را بخوانید</span></span>
    <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-[#ff536f]"/>
  </button>;
}
