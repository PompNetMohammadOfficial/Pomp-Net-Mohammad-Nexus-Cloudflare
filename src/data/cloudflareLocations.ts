export interface CloudflareEdgeLocation {
  code:
    | 'FRA'
    | 'AMS'
    | 'HEL'
    | 'ARN'
    | 'LHR'
    | 'CDG'
    | 'ZRH'
    | 'WAW'
    | 'VIE'
    | 'DXB'
    | 'IST'
    | 'IAD'
    | 'LAX'
    | 'YYZ'
    | 'SIN'
    | 'NRT';
  flag: string;
  cityEn: string;
  cityFa: string;
  countryCode: string;
  ispHintFa: string;
  ispHintEn: string;
  proxyIp: string;
  cleanIp: string;
  tgStyle: 'primary' | 'success' | 'danger';
  glassClass: string;
}

export const CF_EDGE_LOCATIONS: CloudflareEdgeLocation[] = [
  {
    code: 'FRA',
    flag: '🇩🇪',
    cityEn: 'Frankfurt',
    cityFa: 'فرانکفورت (آلمان)',
    countryCode: 'DE',
    ispHintFa: 'بهینه همراه اول و ایرانسل',
    ispHintEn: 'Best for MCI & Irancell',
    proxyIp: 'cdn.xn--b6gac.eu.org',
    cleanIp: '104.16.132.229',
    tgStyle: 'primary',
    glassClass:
      'from-amber-500/25 via-orange-500/15 to-amber-500/10 border-amber-400/50 text-amber-100 hover:border-amber-300 shadow-[0_6px_20px_rgba(245,158,11,0.22)]',
  },
  {
    code: 'AMS',
    flag: '🇳🇱',
    cityEn: 'Amsterdam',
    cityFa: 'آمستردام (هلند)',
    countryCode: 'NL',
    ispHintFa: 'پایداری بالا برای ایرانسل',
    ispHintEn: 'High Stability · Irancell',
    proxyIp: 'proxyip.fxxk.dedyn.io',
    cleanIp: '104.17.147.22',
    tgStyle: 'success',
    glassClass:
      'from-sky-500/25 via-cyan-500/15 to-sky-500/10 border-sky-400/50 text-sky-100 hover:border-sky-300 shadow-[0_6px_20px_rgba(56,189,248,0.22)]',
  },
  {
    code: 'HEL',
    flag: '🇫🇮',
    cityEn: 'Helsinki',
    cityFa: 'هلسینکی (فنلاند)',
    countryCode: 'FI',
    ispHintFa: 'بهینه رایتل و شاتل',
    ispHintEn: 'Best for Rightel & Shatel',
    proxyIp: 'workers.cloudflare.solutions',
    cleanIp: '172.64.155.145',
    tgStyle: 'primary',
    glassClass:
      'from-emerald-500/25 via-teal-500/15 to-emerald-500/10 border-emerald-400/50 text-emerald-100 hover:border-emerald-300 shadow-[0_6px_20px_rgba(16,185,129,0.22)]',
  },
  {
    code: 'ARN',
    flag: '🇸🇪',
    cityEn: 'Stockholm',
    cityFa: 'استکهلم (سوئد)',
    countryCode: 'SE',
    ispHintFa: 'بهینه مخابرات و وای‌فای',
    ispHintEn: 'Optimal for TCI & Wi-Fi',
    proxyIp: 'edgetunnel.anycast.eu.org',
    cleanIp: '104.18.32.7',
    tgStyle: 'success',
    glassClass:
      'from-violet-500/25 via-purple-500/15 to-violet-500/10 border-violet-400/50 text-violet-100 hover:border-violet-300 shadow-[0_6px_20px_rgba(139,92,246,0.22)]',
  },
  {
    code: 'LHR',
    flag: '🇬🇧',
    cityEn: 'London',
    cityFa: 'لندن (انگلیس)',
    countryCode: 'GB',
    ispHintFa: 'مناسب گیم و ترید',
    ispHintEn: 'Low Jitter Gaming & Trade',
    proxyIp: 'cf.090227.xyz',
    cleanIp: '162.159.135.42',
    tgStyle: 'primary',
    glassClass:
      'from-rose-500/25 via-pink-500/15 to-rose-500/10 border-rose-400/50 text-rose-100 hover:border-rose-300 shadow-[0_6px_20px_rgba(244,63,94,0.22)]',
  },
  {
    code: 'CDG',
    flag: '🇫🇷',
    cityEn: 'Paris',
    cityFa: 'پاریس (فرانسه)',
    countryCode: 'FR',
    ispHintFa: 'مسیر سریع غرب اروپا',
    ispHintEn: 'Fast West Europe Route',
    proxyIp: 'proxyip.fxxk.dedyn.io',
    cleanIp: '104.16.148.6',
    tgStyle: 'success',
    glassClass:
      'from-cyan-500/25 via-blue-500/15 to-cyan-500/10 border-cyan-400/50 text-cyan-100 hover:border-cyan-300 shadow-[0_6px_20px_rgba(6,182,212,0.22)]',
  },
  {
    code: 'ZRH',
    flag: '🇨🇭',
    cityEn: 'Zurich',
    cityFa: 'زوریخ (سوئیس)',
    countryCode: 'CH',
    ispHintFa: 'پایدار و ضد اختلال',
    ispHintEn: 'High Privacy Europe Edge',
    proxyIp: 'cdn.xn--b6gac.eu.org',
    cleanIp: '104.17.24.18',
    tgStyle: 'primary',
    glassClass:
      'from-red-500/25 via-rose-500/15 to-red-500/10 border-red-400/50 text-red-100 hover:border-red-300 shadow-[0_6px_20px_rgba(239,68,68,0.22)]',
  },
  {
    code: 'WAW',
    flag: '🇵🇱',
    cityEn: 'Warsaw',
    cityFa: 'ورشو (لهستان)',
    countryCode: 'PL',
    ispHintFa: 'پینگ کم مرکز اروپا',
    ispHintEn: 'Low Ping Central EU',
    proxyIp: 'workers.cloudflare.solutions',
    cleanIp: '104.21.32.1',
    tgStyle: 'success',
    glassClass:
      'from-orange-500/25 via-amber-500/15 to-orange-500/10 border-orange-400/50 text-orange-100 hover:border-orange-300 shadow-[0_6px_20px_rgba(249,115,22,0.22)]',
  },
  {
    code: 'VIE',
    flag: '🇦🇹',
    cityEn: 'Vienna',
    cityFa: 'وین (اتریش)',
    countryCode: 'AT',
    ispHintFa: 'مناسب اپراتورهای ایران',
    ispHintEn: 'Balanced Iran Routing',
    proxyIp: 'edgetunnel.anycast.eu.org',
    cleanIp: '188.114.97.7',
    tgStyle: 'primary',
    glassClass:
      'from-teal-500/25 via-emerald-500/15 to-teal-500/10 border-teal-400/50 text-teal-100 hover:border-teal-300 shadow-[0_6px_20px_rgba(20,184,166,0.22)]',
  },
  {
    code: 'DXB',
    flag: '🇦🇪',
    cityEn: 'Dubai',
    cityFa: 'دبی (امارات)',
    countryCode: 'AE',
    ispHintFa: 'نزدیک‌ترین مسیر خاورمیانه',
    ispHintEn: 'Closest Gulf Low Ping',
    proxyIp: 'cf.090227.xyz',
    cleanIp: '104.18.2.161',
    tgStyle: 'success',
    glassClass:
      'from-yellow-500/25 via-amber-500/15 to-yellow-500/10 border-yellow-400/50 text-yellow-100 hover:border-yellow-300 shadow-[0_6px_20px_rgba(234,179,8,0.22)]',
  },
  {
    code: 'IST',
    flag: '🇹🇷',
    cityEn: 'Istanbul',
    cityFa: 'استانبول (ترکیه)',
    countryCode: 'TR',
    ispHintFa: 'پینگ سریع همسایه',
    ispHintEn: 'Regional Turkey Hop',
    proxyIp: 'cdn.xn--b6gac.eu.org',
    cleanIp: '172.64.155.12',
    tgStyle: 'primary',
    glassClass:
      'from-pink-500/25 via-rose-500/15 to-pink-500/10 border-pink-400/50 text-pink-100 hover:border-pink-300 shadow-[0_6px_20px_rgba(236,72,153,0.22)]',
  },
  {
    code: 'IAD',
    flag: '🇺🇸',
    cityEn: 'Ashburn',
    cityFa: 'اشبرن (آمریکا)',
    countryCode: 'US',
    ispHintFa: 'بهینه هوش مصنوعی و استریم',
    ispHintEn: 'Best for AI & Streaming',
    proxyIp: 'cdn.xn--b6gac.eu.org',
    cleanIp: '104.16.51.111',
    tgStyle: 'danger',
    glassClass:
      'from-indigo-500/25 via-blue-500/15 to-indigo-500/10 border-indigo-400/50 text-indigo-100 hover:border-indigo-300 shadow-[0_6px_20px_rgba(99,102,241,0.22)]',
  },
  {
    code: 'LAX',
    flag: '🇺🇸',
    cityEn: 'Los Angeles',
    cityFa: 'لس‌آنجلس (آمریکا)',
    countryCode: 'US-W',
    ispHintFa: 'پهنای باند نامحدود غرب آمریکا',
    ispHintEn: 'US West Backbone',
    proxyIp: 'proxyip.us.fxxk.dedyn.io',
    cleanIp: '172.67.182.10',
    tgStyle: 'primary',
    glassClass:
      'from-blue-500/25 via-indigo-500/15 to-blue-500/10 border-blue-400/50 text-blue-100 hover:border-blue-300 shadow-[0_6px_20px_rgba(59,130,246,0.22)]',
  },
  {
    code: 'YYZ',
    flag: '🇨🇦',
    cityEn: 'Toronto',
    cityFa: 'تورنتو (کانادا)',
    countryCode: 'CA',
    ispHintFa: 'آی‌پی تمیز آمریکای شمالی',
    ispHintEn: 'Clean North America IP',
    proxyIp: 'workers.cloudflare.solutions',
    cleanIp: '104.16.185.19',
    tgStyle: 'success',
    glassClass:
      'from-purple-500/25 via-fuchsia-500/15 to-purple-500/10 border-purple-400/50 text-purple-100 hover:border-purple-300 shadow-[0_6px_20px_rgba(168,85,247,0.22)]',
  },
  {
    code: 'SIN',
    flag: '🇸🇬',
    cityEn: 'Singapore',
    cityFa: 'سنگاپور (آسیا)',
    countryCode: 'SG',
    ispHintFa: 'سرعت بالا مسیر آسیا',
    ispHintEn: 'High Speed Asia Edge',
    proxyIp: 'proxyip.sg.fxxk.dedyn.io',
    cleanIp: '104.17.2.81',
    tgStyle: 'success',
    glassClass:
      'from-fuchsia-500/25 via-pink-500/15 to-fuchsia-500/10 border-fuchsia-400/50 text-fuchsia-100 hover:border-fuchsia-300 shadow-[0_6px_20px_rgba(217,70,239,0.22)]',
  },
  {
    code: 'NRT',
    flag: '🇯🇵',
    cityEn: 'Tokyo',
    cityFa: 'توکیو (ژاپن)',
    countryCode: 'JP',
    ispHintFa: 'مسیر جایگزین شرق آسیا',
    ispHintEn: 'East Asia Alternate Edge',
    proxyIp: 'proxyip.jp.fxxk.dedyn.io',
    cleanIp: '172.67.188.140',
    tgStyle: 'primary',
    glassClass:
      'from-lime-500/20 via-emerald-500/15 to-teal-500/10 border-lime-400/50 text-lime-100 hover:border-lime-300 shadow-[0_6px_20px_rgba(132,204,22,0.22)]',
  },
];

export function findCloudflareLocation(code?: string): CloudflareEdgeLocation {
  const upper = (code || '').trim().toUpperCase();
  return CF_EDGE_LOCATIONS.find((l) => l.code === upper) || CF_EDGE_LOCATIONS[0];
}
