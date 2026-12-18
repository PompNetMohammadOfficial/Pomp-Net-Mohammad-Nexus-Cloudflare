export type PanelLang = 'fa' | 'en';

export interface Translations {
  dir: 'rtl' | 'ltr';
  langLabel: string;
  switchLangLabel: string;
  teamBanner: {
    badge: string;
    quote: string;
  };
  dock: {
    title: string;
    subtitle: string;
    channelTitle: string;
    channelDesc: string;
    groupTitle: string;
    groupDesc: string;
    supportTitle: string;
    supportDesc: string;
    githubTitle: string;
    githubDesc: string;
    openAction: string;
  };
  login: {
    subtitle: string;
    heading: string;
    desc: string;
    username: string;
    password: string;
    defaultHint: string;
    fillDefault: string;
    submit: string;
    submitting: string;
    setupHeading: string;
    setupDesc: string;
    setupSubmit: string;
    signInTab: string;
    setupTab: string;
    setupHint: string;
    channel: string;
    group: string;
    support: string;
    github: string;
  };
  nav: {
    overview: string;
    clients: string;
    nodes: string;
    tuning: string;
    bot: string;
    cloudflare: string;
    settings: string;
    announcements: string;
    support: string;
    readme: string;
    signOut: string;
    clientsBadge: string;
    simpleMode: string;
    advancedMode: string;
  };
  bot: {
    title: string;
    sub: string;
    failSafeBanner: string;
    statusActive: string;
    statusStandby: string;
    enableLabel: string;
    tokenLabel: string;
    tokenHint: string;
    adminIdsLabel: string;
    adminIdsHint: string;
    publicModeLabel: string;
    publicModeDesc: string;
    trialQuotaLabel: string;
    trialDaysLabel: string;
    notifyLogins: string;
    notifyNewClients: string;
    saveBtn: string;
    testBtn: string;
    savedOk: string;
    testOk: string;
    webhookTitle: string;
    commandsTitle: string;
    commandsSub: string;
  };
  overview: {
    activeClients: string;
    totalOf: string;
    manageSubs: string;
    totalBandwidth: string;
    allocated: string;
    edgeNodes: string;
    activeEndpoints: string;
    openGenerator: string;
    quotaTracker: string;
    leftOf: string;
    trafficTitle: string;
    trafficSubtitle: string;
    download: string;
    upload: string;
    engineTitle: string;
    running: string;
    stopped: string;
    updating: string;
    uptime: string;
    cpuLoad: string;
    memory: string;
    runtime: string;
    killSwitchActive: string;
    protocolsActive: string;
    officialLinks: string;
    topClients: string;
    topClientsSub: string;
    viewAll: string;
    activityLog: string;
    activitySub: string;
    noClients: string;
    pingEdge: string;
    pinging: string;
  };
  clients: {
    searchPlaceholder: string;
    all: string;
    active: string;
    inactive: string;
    addClient: string;
    colClient: string;
    colState: string;
    colTraffic: string;
    colExpiry: string;
    colIps: string;
    colActions: string;
    unlimited: string;
    activeLabel: string;
    disabledLabel: string;
    overQuotaLabel: string;
    expiredLabel: string;
    createTitle: string;
    editTitle: string;
    remark: string;
    quotaGb: string;
    durationDays: string;
    never: string;
    maxIps: string;
    protocol: string;
    note: string;
    cancel: string;
    createBtn: string;
    saveBtn: string;
    rotateToken: string;
    noMatch: string;
  };
  nodes: {
    bulkTitle: string;
    bulkSub: string;
    ipsLabel: string;
    edgePort: string;
    prefix: string;
    bulkBtn: string;
    singleTitle: string;
    singleSub: string;
    remark: string;
    address: string;
    port: string;
    transport: string;
    fingerprint: string;
    protocol: string;
    tag: string;
    enableTls: string;
    addBtn: string;
    scannerTitle: string;
    scannerSub: string;
    scanBtn: string;
    scanning: string;
    addFastest: string;
    tableTitle: string;
    tableSub: string;
    xrayTitle: string;
    xraySub: string;
    refresh: string;
    copyJson: string;
    copied: string;
  };
  tuning: {
    title: string;
    sub: string;
    fragmentTitle: string;
    fragmentSub: string;
    enableFragment: string;
    packets: string;
    length: string;
    interval: string;
    routingTitle: string;
    routingSub: string;
    remoteDns: string;
    bypassIran: string;
    blockAds: string;
    aiRouting: string;
    warpEnable: string;
    warpKey: string;
    camouflageTitle: string;
    camouflageSub: string;
    camouflageUrl: string;
    killSwitch: string;
    killSwitchDesc: string;
    wsEarlyData: string;
    wsEarlyDataDesc: string;
    muxEnabled: string;
    muxConcurrency: string;
    defaultFingerprint: string;
    defaultAlpn: string;
    tlsMask: string;
    presetsTitle: string;
    presetSpeed: string;
    presetAntiBan: string;
    presetStealth: string;
    proxyIpPool: string;
    egressRegion: string;
    egressRegionDesc: string;
    chainTitle: string;
    chainSub: string;
    chainEnabled: string;
    chainType: string;
    chainServer: string;
    chainPort: string;
    chainUser: string;
    chainPass: string;
    saveBtn: string;
    saved: string;
  };
  cloudflare: {
    title: string;
    desc: string;
    setHost: string;
    synced: string;
    liveTitle: string;
    liveDesc: string;
    modeDirect: string;
    modeGithub: string;
    cfTokenLabel: string;
    cfTokenHint: string;
    cfAccountIdLabel: string;
    ghTokenLabel: string;
    ghTokenHint: string;
    ghRepoLabel: string;
    workerNameLabel: string;
    deployAdminUser: string;
    deployAdminPass: string;
    deployBtnDirect: string;
    deployBtnGithub: string;
    deploying: string;
    resultHeading: string;
    livePanelUrl: string;
    liveSubUrl: string;
    deployedUser: string;
    deployedPass: string;
    openLivePanel: string;
    openGithubRepo: string;
    openGithubActions: string;
    wranglerTitle: string;
    wranglerSub: string;
    copyWrangler: string;
    kvId: string;
    proxyIp: string;
    cliTitle: string;
    copyCli: string;
    optionA: string;
    optionB: string;
    optionC: string;
    singleWorkerTitle: string;
    singleWorkerSub: string;
    downloadWorker: string;
    copyWorker: string;
    mirrorTitle: string;
    mirrorSub: string;
    mirrorRepo: string;
    mirrorBranch: string;
    mirrorSyncBtn: string;
    mirrorSyncing: string;
    mirrorSynced: string;
    botTitle: string;
    botSub: string;
    botTokenLabel: string;
    botChatIdLabel: string;
    botEnableLabel: string;
    botSaveWebhook: string;
    botTestMsg: string;
    botSavedOk: string;
  };
  settings: {
    panelTitle: string;
    panelSub: string;
    exportJson: string;
    brandName: string;
    serverHost: string;
    inboundPort: string;
    wsPath: string;
    panelPath: string;
    creditTotal: string;
    creditUsed: string;
    communityHeading: string;
    channel: string;
    group: string;
    support: string;
    github: string;
    saveConfig: string;
    savedMsg: string;
    credsTitle: string;
    currentLogin: string;
    defaultWarning: string;
    currentPass: string;
    newUser: string;
    newPass: string;
    updateCreds: string;
  };
}

export const TRANSLATIONS: Record<PanelLang, Translations> = {
  fa: {
    dir: 'rtl',
    langLabel: 'فارسی',
    switchLangLabel: 'English',
    teamBanner: {
      badge: 'کدنویسی شده توسط تیم پمپ نت محمد',
      quote: 'تپش آزادِ اینترنت در قلب لبه کلودفلر — پرسرعت، ضد فیلتر و شکست‌ناپذیر',
    },
    dock: {
      title: 'شبکه ارتباطی و مخزن رسمی پمپ نت محمد',
      subtitle: 'دسترسی مستقیم به آپدیت‌های هسته، کانفیگ‌های روزانه، پشتیبانی و سورس اصلی پروژه',
      channelTitle: 'کانال رسمی تلگرام',
      channelDesc: 'انتشار آی‌پی‌های تمیز روزانه و آپدیت‌های پنل',
      groupTitle: 'گروه همگانی و تبادل',
      groupDesc: 'پرسش و پاسخ، تست سرعت و گزارش اختلال',
      supportTitle: 'پشتیبانی مستقیم ادمین',
      supportDesc: 'ارتباط مستقیم جهت رفع مشکل و سفارش اختصاصی',
      githubTitle: 'گیت‌هاب پروژه‌های پمپ نت',
      githubDesc: 'دریافت آخرین سورس، ورکر و فایل‌های دیپلوی',
      openAction: 'ورود مستقیم',
    },
    login: {
      subtitle: 'کنسول پیشرفته مدیریت تونل VLESS و Trojan · هسته لبه کلودفلر و لینک اشتراک هوشمند',
      heading: 'ورود به پنل مدیریت',
      desc: 'برای مدیریت کاربران، نودهای کلودفلر و تنظیمات وارد شوید',
      username: 'نام کاربری',
      password: 'رمز عبور',
      defaultHint: 'اطلاعات پیش‌فرض:',
      fillDefault: 'پر کردن خودکار',
      submit: 'ورود به پنل کنترل',
      submitting: 'در حال بررسی...',
      setupHeading: 'تنظیم اولیه نام کاربری و رمز پنل',
      setupDesc: 'نام کاربری و رمز عبور اختصاصی خود را ثبت کنید تا دسترسی پنل فوراً فعال و امن شود',
      setupSubmit: 'ثبت رمز اختصاصی و ورود به پنل',
      signInTab: 'ورود',
      setupTab: 'ثبت رمز اولیه',
      setupHint: 'در اولین اجرا می‌توانید نام کاربری و رمز دلخواه خود را بسازید',
      channel: 'کانال',
      group: 'گروه',
      support: 'پشتیبانی',
      github: 'گیت‌هاب',
    },
    nav: {
      overview: 'داشبورد و آمار',
      clients: 'کاربران و اشتراک',
      nodes: 'نودهای کلودفلر و اسکنر',
      tuning: 'فرگمنت، تروجان و امنیت',
      bot: 'ربات تلگرام و کانفیگ',
      cloudflare: 'دیپلوی روی کلودفلر',
      settings: 'تنظیمات و رمز پنل',
      announcements: 'اطلاعیه و معرفی پنل',
      support: 'پشتیبانی و کانال‌ها',
      readme: 'ریدمی گیت‌هاب',
      signOut: 'خروج',
      clientsBadge: 'کاربران',
      simpleMode: 'حالت ساده (شخصی)',
      advancedMode: 'حالت پیشرفته',
    },
    bot: {
      title: 'ربات اختصاصی تلگرام و کانفیگ‌ساز خودکار',
      sub: 'هر ادمین می‌تواند توکن ربات شخصی خود را متصل کند و مستقیماً از داخل تلگرام کانفیگ VLESS / Trojan و لینک اشتراک بسازد.',
      failSafeBanner: 'عملکرد مستقل پنل: حتی اگر ربات تلگرام را تنظیم نکنید یا تلگرام در دسترس نباشد، پنل و تونل‌ها همیشه فعال می‌مانند و هرگز قفل یا متوقف نمی‌شوند.',
      statusActive: 'ربات متصل و آماده پاسخگویی',
      statusStandby: 'حالت آماده (پنل بدون ربات هم کاملاً فعال است)',
      enableLabel: 'فعال‌سازی Webhook اختصاصی ربات روی این پنل',
      tokenLabel: 'توکن ربات تلگرام (از @BotFather)',
      tokenHint: 'توکن به‌صورت امن روی سرور/KV نگهداری می‌شود و در سورس عمومی ذخیره نمی‌گردد.',
      adminIdsLabel: 'آی‌دی عددی مدیران مجاز (با کاما جدا کنید)',
      adminIdsHint: 'برای دریافت آی‌دی عددی خود به ربات @userinfobot پیام دهید',
      publicModeLabel: 'اجازه ساخت کانفیگ تستی به همه کاربران داخل ربات',
      publicModeDesc: 'کاربران عادی می‌توانند با دکمه ساخت کانفیگ فوری، اشتراک محدود دریافت کنند (دستورات مدیریتی همچنان مختص ادمین می‌ماند).',
      trialQuotaLabel: 'حجم پیش‌فرض ساخت از ربات (GB)',
      trialDaysLabel: 'اعتبار پیش‌فرض ساخت از ربات (روز)',
      notifyLogins: 'ارسال هشدار ورود ادمین به تلگرام',
      notifyNewClients: 'اعلان خودکار ساخت کاربر جدید در ربات',
      saveBtn: 'ذخیره تنظیمات و ثبت Webhook',
      testBtn: 'ارسال پیام تست به تلگرام',
      savedOk: 'تنظیمات ربات اختصاصی شما ذخیره و آماده استفاده شد.',
      testOk: 'پیام تست با موفقیت به چت تلگرام شما ارسال شد.',
      webhookTitle: 'آدرس Webhook اختصاصی ربات شما',
      commandsTitle: 'دستورات و دکمه‌های ربات کانفیگ‌ساز',
      commandsSub: 'پس از ثبت Webhook، این دستورات در ربات تلگرام شما فوراً کار می‌کنند:',
    },
    overview: {
      activeClients: 'کاربران فعال',
      totalOf: 'از کل',
      manageSubs: 'مدیریت اشتراک‌ها ←',
      totalBandwidth: 'کل ترافیک مصرفی',
      allocated: 'حجم کل تخصیص‌یافته:',
      edgeNodes: 'نودهای لبه کلودفلر',
      activeEndpoints: 'نقطه اتصال فعال',
      openGenerator: 'باز کردن ژنراتور نود ←',
      quotaTracker: 'پایش اعتبار / کوتا',
      leftOf: 'باقی‌مانده از',
      trafficTitle: 'نمودار ترافیک ۷ روز اخیر',
      trafficSubtitle: 'میزان دانلود و آپلود در خطوط فعال VLESS و Trojan روی کلودفلر',
      download: 'دانلود',
      upload: 'آپلود',
      engineTitle: 'وضعیت درگاه تونل لبه',
      running: 'درگاه فعال',
      stopped: 'درگاه غیرفعال',
      updating: 'در حال تغییر...',
      uptime: 'زمان اجرای Worker',
      cpuLoad: 'مصرف پردازنده',
      memory: 'حافظه رم',
      runtime: 'محیط اجرا',
      killSwitchActive: 'حالت Kill Switch فعال است (تمامی تونل‌ها مسدود شدند)',
      protocolsActive: 'پروتکل‌های فعال',
      officialLinks: 'کانال‌ها، پشتیبانی و گیت‌هاب رسمی',
      topClients: 'وضعیت کاربران برتر',
      topClientsSub: 'نمایش لحظه‌ای مصرف و اعتبار اشتراک‌ها',
      viewAll: 'مشاهده همه کاربران',
      activityLog: 'گزارش رویدادهای زنده پنل',
      activitySub: 'ثبت خودکار ورودها، اشتراک‌ها و تغییرات سیستم',
      noClients: 'هنوز کاربری ساخته نشده است.',
      pingEdge: 'تست پینگ زنده لبه',
      pinging: 'در حال تست...',
    },
    clients: {
      searchPlaceholder: 'جستجوی نام کاربر، UUID یا یادداشت...',
      all: 'همه',
      active: 'فعال',
      inactive: 'غیرفعال / منقضی',
      addClient: 'ساخت کاربر جدید',
      colClient: 'نام کاربر و UUID',
      colState: 'وضعیت',
      colTraffic: 'حجم مصرفی',
      colExpiry: 'انقضا',
      colIps: 'تعداد IP',
      colActions: 'عملیات',
      unlimited: 'نامحدود',
      activeLabel: 'فعال',
      disabledLabel: 'غیرفعال',
      overQuotaLabel: 'اتمام حجم',
      expiredLabel: 'منقضی شده',
      createTitle: 'ایجاد کاربر جدید (VLESS + Trojan)',
      editTitle: 'ویرایش کاربر',
      remark: 'نام / ریمارک کاربر',
      quotaGb: 'حجم مجاز (گیگابایت)',
      durationDays: 'مدت اعتبار (روز)',
      never: 'نامحدود',
      maxIps: 'حداکثر کاربر همزمان',
      protocol: 'پروتکل اشتراک',
      note: 'یادداشت (اختیاری)',
      cancel: 'انصراف',
      createBtn: 'ایجاد کاربر',
      saveBtn: 'ذخیره تغییرات',
      rotateToken: 'تعویض توکن لینک اشتراک (لینک قبلی باطل می‌شود)',
      noMatch: 'کاربری با این مشخصات یافت نشد',
    },
    nodes: {
      bulkTitle: 'ژنراتور انبوه آی‌پی تمیز کلودفلر',
      bulkSub: 'ساخت همزمان نودهای کلودفلر و همگام‌سازی فوری در تمام لینک‌های /sub',
      ipsLabel: 'آی‌پی‌های تمیز یا دامنه‌های کلودفلر (هر خط یک مورد)',
      edgePort: 'پورت لبه',
      prefix: 'پیشوند نام نود',
      bulkBtn: 'ساخت گروهی نودهای کلودفلر',
      singleTitle: 'افزودن نود سفارشی (VLESS / Trojan)',
      singleSub: 'آی‌پی تمیز، ورکر یا دامنه مستقیم',
      remark: 'نام نود',
      address: 'آدرس سرور / آی‌پی',
      port: 'پورت',
      transport: 'نوع انتقال',
      fingerprint: 'فینگرپرینت TLS',
      protocol: 'پروتکل',
      tag: 'برچسب مسیر',
      enableTls: 'فعال‌سازی رمزنگاری TLS',
      addBtn: 'افزودن نود',
      scannerTitle: 'تست پینگ و سرعت واقعی آی‌پی‌های کلودفلر',
      scannerSub: 'بررسی تاخیر اتصال (ms) از شبکه فعلی شما و افزودن سریع بهترین نودها',
      scanBtn: 'شروع تست سرعت کلودفلر',
      scanning: 'در حال تست...',
      addFastest: 'افزودن سریع به نودها',
      tableTitle: 'نودهای پیکربندی‌شده پنل',
      tableSub: 'نودهای فعال به‌طور خودکار در لینک اشتراک همه کاربران قرار می‌گیرند',
      xrayTitle: 'خروجی تنظیمات درگاه Worker',
      xraySub: 'پیکربندی تولیدشده برای درگاه Edge؛ فایل اجرایی Xray نیست',
      refresh: 'بروزرسانی',
      copyJson: 'کپی JSON',
      copied: 'کپی شد',
    },
    tuning: {
      title: 'تنظیمات پیشرفته ضد فیلترینگ و امنیت لبه',
      sub: 'پیکربندی Fragment، مسیریابی WARP، پروتکل Trojan و استتار سرور روی کلودفلر',
      fragmentTitle: 'پیکربندی Fragment و Noise',
      fragmentSub: 'شکستن بسته‌های TLS Hello برای عبور از فیلترینگ شدید و اختلال روی شبکه ملی',
      enableFragment: 'فعال‌سازی خودکار Fragment در خروجی v2rayNG / sing-box',
      packets: 'بسته‌های هدف (Packets)',
      length: 'طول قطعه (Length)',
      interval: 'فاصله زمانی (Interval ms)',
      routingTitle: 'مسیریابی، DNS و WARP',
      routingSub: 'مدیریت دور زدن سایت‌های ایرانی، مسدودسازی تبلیغات و کلید WARP+',
      remoteDns: 'DNS راه دور (DoH / UDP)',
      bypassIran: 'عبور مستقیم سایت‌ها و آی‌پی‌های ایران (Direct Iran Bypass)',
      blockAds: 'مسدودسازی تبلیغات و ردیاب‌ها (Ads Block)',
      aiRouting: 'مسیریابی هوشمند سرویس‌های هوش مصنوعی (ChatGPT / Claude / Gemini)',
      warpEnable: 'فعال‌سازی مسیریابی Cloudflare WARP روی خروجی',
      warpKey: 'کلید لایسنس WARP+ (اختیاری)',
      camouflageTitle: 'استتار سرور، پروتکل‌ها و Kill Switch',
      camouflageSub: 'نمایش سایت عادی برای اسکنرها و کنترل وضعیت اضطراری',
      camouflageUrl: 'آدرس سایت استتار (Camouflage Fallback URL)',
      killSwitch: 'فعال‌سازی Kill Switch اضطراری',
      killSwitchDesc: 'با روشن کردن این گزینه تمامی اتصالات ورودی VLESS و Trojan بلافاصله قطع می‌شوند',
      wsEarlyData: 'شتاب‌دهنده 0-RTT WebSocket (ed=2560)',
      wsEarlyDataDesc: 'کاهش چشمگیر تاخیر اتصال اولیه و افزایش سرعت باز شدن صفحات روی کلودفلر',
      muxEnabled: 'فعال‌سازی Mux و بسته‌بندی ضد DPI',
      muxConcurrency: 'تعداد جریان همزمان Mux',
      defaultFingerprint: 'فینگرپرینت uTLS پیش‌فرض (ضد بن)',
      defaultAlpn: 'پروتکل مذاکره ALPN پیش‌فرض',
      tlsMask: 'ماسک الگوریتم رمزنگاری TLS (Cipher Mask)',
      presetsTitle: 'پروفایل‌های آماده سرعت و ضد فیلتر',
      presetSpeed: 'توربو 0-RTT (سرعت حداکثری)',
      presetAntiBan: 'ضد فیلتر و ضد بن پیشرفته',
      presetStealth: 'استتار کامل + WARP+',
      proxyIpPool: 'استخر چرخش خودکار ProxyIP (با کاما جدا کنید)',
      egressRegion: 'ناحیه خروجی ورکر (Pomp Net Egress Region)',
      egressRegionDesc: 'انتخاب مرکز داده دلخواه کلودفلر (فرانکفورت، آمستردام، لندن، توکیو یا خودکار)',
      chainTitle: 'زنجیره پروکسی و رله بالادست (Chain Proxy / Outbound Relay)',
      chainSub: 'عبور ترافیک خروجی از پروکسی دوم (SOCKS5 / HTTP) برای آی‌پی ثابت و ضد تشخیص',
      chainEnabled: 'فعال‌سازی Chain Proxy در خروجی Clash Meta و sing-box',
      chainType: 'نوع پروکسی رله',
      chainServer: 'آدرس سرور رله',
      chainPort: 'پورت',
      chainUser: 'نام کاربری (اختیاری)',
      chainPass: 'رمز عبور (اختیاری)',
      saveBtn: 'ذخیره تنظیمات پیشرفته',
      saved: 'تنظیمات با موفقیت ذخیره شد',
    },
    cloudflare: {
      title: 'موتور واقعی Cloudflare Workers (VLESS + Trojan + KV + D1)',
      desc: 'توکن کلودفلر یا توکن گیت‌هاب خود را وارد کنید تا پنل کامل با نام کاربری، رمز دلخواه، پایگاه‌داده KV و آدرس واقعی روی اکانت شما دیپلوی شود.',
      setHost: 'ثبت به‌عنوان دامنه پنل',
      synced: 'دامنه ثبت شد',
      liveTitle: 'دیپلوی واقعی یک‌کلیکی روی کلودفلر و گیت‌هاب (با توکن)',
      liveDesc: 'بدون نیاز به ترمینال یا سرور مجازی: با توکن واقعی خود، سایت کامل پنل + پروکسی VLESS/Trojan را دیپلوی کرده و آدرس زنده به همراه رمز دریافت کنید.',
      modeDirect: 'دیپلوی فوری با توکن کلودفلر',
      modeGithub: 'پوش به گیت‌هاب + دیپلوی Actions',
      cfTokenLabel: 'توکن API کلودفلر (Cloudflare API Token)',
      cfTokenHint: 'با دسترسی Edit Cloudflare Workers + Workers KV Storage + Account Settings Read',
      cfAccountIdLabel: 'شناسه اکانت کلودفلر (اختیاری — تشخیص خودکار)',
      ghTokenLabel: 'توکن شخصی گیت‌هاب (GitHub PAT)',
      ghTokenHint: 'با دسترسی repo و workflow جهت ساخت/آپدیت مخزن و اجرای خودکار دیپلوی',
      ghRepoLabel: 'نام مخزن گیت‌هاب (Repository)',
      workerNameLabel: 'نام ساب‌دامنه Worker روی کلودفلر',
      deployAdminUser: 'نام کاربری پنل جدید',
      deployAdminPass: 'رمز عبور پنل جدید',
      deployBtnDirect: 'دیپلوی واقعی روی کلودفلر و دریافت آدرس',
      deployBtnGithub: 'پوش به گیت‌هاب و اجرای دیپلوی واقعی',
      deploying: 'در حال بیلد و دیپلوی واقعی...',
      resultHeading: 'پنل واقعی شما با موفقیت آماده شد!',
      livePanelUrl: 'آدرس زنده پنل شما',
      liveSubUrl: 'نمونه لینک اشتراک',
      deployedUser: 'نام کاربری ورود',
      deployedPass: 'رمز عبور ورود',
      openLivePanel: 'باز کردن پنل دیپلوی‌شده',
      openGithubRepo: 'مشاهده مخزن گیت‌هاب',
      openGithubActions: 'وضعیت اجرای Actions',
      wranglerTitle: 'ساخت دستی فایل wrangler.toml',
      wranglerSub: 'شناسه KV یا D1 و آی‌پی کمکی PROXY_IP را تنظیم و کپی کنید',
      copyWrangler: 'کپی wrangler.toml',
      kvId: 'شناسه KV Namespace',
      proxyIp: 'آی‌پی کمکی PROXY_IP',
      cliTitle: 'دستورات دیپلوی واقعی از ترمینال',
      copyCli: 'کپی دستورات',
      optionA: 'روش اول · اسکریپت خودکار یک‌کلیکی',
      optionB: 'روش دوم · اجرای دستی با Wrangler',
      optionC: 'روش سوم · دیپلوی خودکار با GitHub Actions (با هر Push روی main)',
      singleWorkerTitle: 'خروجی تک‌فایل _worker.js آماده آپلود',
      singleWorkerSub: 'فایل آماده برای کپی یا آپلود مستقیم در ویرایشگر وب داشبورد کلودفلر بدون نیاز به ابزار اضافه',
      downloadWorker: 'دانلود فایل _worker.js',
      copyWorker: 'کپی کد کامل _worker.js',
      mirrorTitle: 'لینک پشتیبان گیت‌هاب (GitHub Failover Sub Mirror)',
      mirrorSub: 'انتشار لینک‌های اشتراک روی گیت‌هاب (raw.githubusercontent.com) برای مواقعی که دامنه کلودفلر محدود می‌شود',
      mirrorRepo: 'مخزن مقصد (owner/repo)',
      mirrorBranch: 'شاخه (Branch)',
      mirrorSyncBtn: 'همگام‌سازی و دریافت لینک‌های گیت‌هاب',
      mirrorSyncing: 'در حال ارسال به گیت‌هاب...',
      mirrorSynced: 'لینک‌های پشتیبان با موفقیت منتشر شدند!',
      botTitle: 'ربات مدیریت تلگرام اختصاصی پمپ نت محمد',
      botSub: 'اتصال ربات تلگرام جهت ساخت کاربر با /new، بررسی آمار /status و دریافت هشدار ورود ادمین',
      botTokenLabel: 'توکن ربات تلگرام (BotFather Token)',
      botChatIdLabel: 'آی‌دی عددی مدیر (Admin Chat ID)',
      botEnableLabel: 'فعال‌سازی Webhook واقعی ربات روی پنل و Worker',
      botSaveWebhook: 'ذخیره و ثبت Webhook در تلگرام',
      botTestMsg: 'ارسال پیام تست به تلگرام',
      botSavedOk: 'تنظیمات ربات ذخیره و وب‌هوک روی تلگرام ثبت شد.',
    },
    settings: {
      panelTitle: 'تنظیمات اصلی پنل، دامنه و برند',
      panelSub: 'تنظیم دامنه، مسیر WebSocket، ردیاب هزینه و آی‌دی‌های تلگرام و گیت‌هاب',
      exportJson: 'خروجی بکاپ JSON',
      brandName: 'نام برند (انگلیسی)',
      serverHost: 'دامنه یا هاست اصلی سرور',
      inboundPort: 'پورت داخلی هسته',
      wsPath: 'مسیر WebSocket',
      panelPath: 'مسیر مخفی پنل (PANEL_PATH)',
      creditTotal: 'سقف اعتبار ماهانه ($)',
      creditUsed: 'مصرف تخمینی ($)',
      communityHeading: 'لینک‌های تلگرام و گیت‌هاب شما',
      channel: 'کانال تلگرام',
      group: 'گروه تلگرام',
      support: 'آی‌دی پشتیبانی',
      github: 'آدرس گیت‌هاب',
      saveConfig: 'ذخیره تنظیمات پنل',
      savedMsg: 'تنظیمات پنل با موفقیت ذخیره شد.',
      credsTitle: 'امنیت و رمز ورود پنل',
      currentLogin: 'نام کاربری فعلی:',
      defaultWarning: 'در حال حاضر اطلاعات ورود اولیه فعال است. قبل از انتشار عمومی رمز عبور اختصاصی ثبت کنید.',
      currentPass: 'رمز عبور فعلی',
      newUser: 'نام کاربری جدید (انگلیسی)',
      newPass: 'رمز عبور جدید',
      updateCreds: 'تغییر نام کاربری و رمز ورود',
    },
  },
  en: {
    dir: 'ltr',
    langLabel: 'English',
    switchLangLabel: 'فارسی',
    teamBanner: {
      badge: 'Coded by Pomp Net Mohammad Team',
      quote: 'Unstoppable heartbeat of open internet at the edge of Cloudflare — high-speed & anti-ban',
    },
    dock: {
      title: 'Pomp Net Mohammad Official Hub & Repository',
      subtitle: 'Direct links to daily clean edge updates, community support & source repository',
      channelTitle: 'Official Telegram Channel',
      channelDesc: 'Daily clean Cloudflare IPs & panel release alerts',
      groupTitle: 'Community Telegram Group',
      groupDesc: 'Speed tests, Q&A & live routing feedback',
      supportTitle: 'Direct Admin Support',
      supportDesc: 'Priority troubleshooting & direct support contact',
      githubTitle: 'GitHub Project Repository',
      githubDesc: 'Full Cloudflare Worker source & deployment scripts',
      openAction: 'Open Link',
    },
    login: {
      subtitle: 'Advanced VLESS & Trojan Tunnel Console · Cloudflare Edge & Universal Subscriptions',
      heading: 'Admin Console Sign In',
      desc: 'Enter your panel credentials to manage clients, edge nodes & Cloudflare worker routing',
      username: 'Username',
      password: 'Password',
      defaultHint: 'Default:',
      fillDefault: 'Fill Default',
      submit: 'Enter Control Panel',
      submitting: 'Signing In...',
      setupHeading: 'First-Run Admin Setup',
      setupDesc: 'Claim your custom admin username and password before deploying or sharing',
      setupSubmit: 'Save Credentials & Enter Panel',
      signInTab: 'Sign In',
      setupTab: 'Initial Setup',
      setupHint: 'Create your private admin login on first launch',
      channel: 'Channel',
      group: 'Group',
      support: 'Support',
      github: 'GitHub',
    },
    nav: {
      overview: 'Overview',
      clients: 'Clients & Subs',
      nodes: 'Cloudflare Nodes',
      tuning: 'Fragment & Routing',
      bot: 'Telegram Bot',
      cloudflare: 'Cloudflare Deploy',
      settings: 'Settings',
      announcements: 'Announcements',
      support: 'Support & Channels',
      readme: 'GitHub README',
      signOut: 'Sign Out',
      clientsBadge: 'Clients',
      simpleMode: 'Simple Mode',
      advancedMode: 'Advanced Mode',
    },
    bot: {
      title: 'Personal Telegram Bot & Config Generator',
      sub: 'Connect your own BotFather token to create VLESS/Trojan configs, manage users, and deliver subscription links right from Telegram.',
      failSafeBanner: 'Zero-Lock Fail-Safe: The panel and all proxy tunnels remain 100% online and unlocked even if you skip Telegram Bot setup or if Telegram is unreachable.',
      statusActive: 'Bot Enabled & Listening',
      statusStandby: 'Standby (Panel works independently)',
      enableLabel: 'Enable Dedicated Telegram Bot Webhook',
      tokenLabel: 'Telegram Bot Token (@BotFather)',
      tokenHint: 'Stored securely in runtime memory or Worker KV—never exposed in client code.',
      adminIdsLabel: 'Allowed Admin Chat IDs (comma-separated)',
      adminIdsHint: 'Message @userinfobot to find your numeric Telegram ID',
      publicModeLabel: 'Allow Self-Service Config Creation in Bot',
      publicModeDesc: 'Lets regular Telegram users create a limited trial config; admin commands stay restricted to Admin IDs.',
      trialQuotaLabel: 'Default Bot Config Quota (GB)',
      trialDaysLabel: 'Default Bot Config Days',
      notifyLogins: 'Send admin login alerts to Telegram',
      notifyNewClients: 'Notify when new clients are created',
      saveBtn: 'Save & Register Webhook',
      testBtn: 'Send Test Alert',
      savedOk: 'Dedicated Telegram Bot settings saved.',
      testOk: 'Test message delivered to your Telegram chat.',
      webhookTitle: 'Dedicated Bot Webhook Endpoint',
      commandsTitle: 'Supported Bot Commands & Inline Buttons',
      commandsSub: 'Once registered, send /start in your bot to open the interactive config menu:',
    },
    overview: {
      activeClients: 'Active Clients',
      totalOf: 'of',
      manageSubs: 'Manage subscriptions →',
      totalBandwidth: 'Total Bandwidth',
      allocated: 'Allocated:',
      edgeNodes: 'Cloudflare Edge Nodes',
      activeEndpoints: 'active endpoints',
      openGenerator: 'Open node generator →',
      quotaTracker: 'Quota Tracker',
      leftOf: 'left of',
      trafficTitle: '7-Day Tunnel Traffic',
      trafficSubtitle: 'Download vs Upload across active VLESS & Trojan Cloudflare lines',
      download: 'Download',
      upload: 'Upload',
      engineTitle: 'Edge Tunnel Gateway Status',
      running: 'Gateway Active',
      stopped: 'Gateway Disabled',
      updating: 'Updating...',
      uptime: 'Worker Runtime',
      cpuLoad: 'CPU Load',
      memory: 'Memory RSS',
      runtime: 'Runtime',
      killSwitchActive: 'Emergency Kill Switch is ON (all edge tunnels blocked)',
      protocolsActive: 'Active Protocols',
      officialLinks: 'Pomp Net Official Channels & Repo',
      topClients: 'Top Active Subscriptions',
      topClientsSub: 'Live traffic & expiry overview',
      viewAll: 'View All Clients',
      activityLog: 'Live Panel Activity Log',
      activitySub: 'Real-time logins, subscriptions & configuration events',
      noClients: 'No clients created yet.',
      pingEdge: 'Test Edge Ping',
      pinging: 'Testing...',
    },
    clients: {
      searchPlaceholder: 'Search client name, UUID, or note...',
      all: 'All',
      active: 'Active',
      inactive: 'Disabled / Expired',
      addClient: 'Add Client',
      colClient: 'Client & UUID',
      colState: 'State',
      colTraffic: 'Traffic Quota',
      colExpiry: 'Expiry',
      colIps: 'IPs',
      colActions: 'Actions',
      unlimited: 'Unlimited',
      activeLabel: 'Active',
      disabledLabel: 'Disabled',
      overQuotaLabel: 'Quota Reached',
      expiredLabel: 'Expired',
      createTitle: 'Create Tunnel Client (VLESS + Trojan)',
      editTitle: 'Edit Client',
      remark: 'Client Remark / Username',
      quotaGb: 'Traffic Limit (GB)',
      durationDays: 'Duration (Days)',
      never: 'Never',
      maxIps: 'Max Concurrent IPs',
      protocol: 'Subscription Protocols',
      note: 'Note (Optional)',
      cancel: 'Cancel',
      createBtn: 'Create Client',
      saveBtn: 'Save Changes',
      rotateToken: 'Rotate Subscription Token (invalidates old sub link)',
      noMatch: 'No matching clients found',
    },
    nodes: {
      bulkTitle: 'Cloudflare Edge Node Generator',
      bulkSub: 'Batch-generate clean Cloudflare IPs synced to all /sub links',
      ipsLabel: 'Clean IPs or Cloudflare Domains (one per line)',
      edgePort: 'Edge Port',
      prefix: 'Name Prefix',
      bulkBtn: 'Generate Cloudflare Nodes',
      singleTitle: 'Add Custom Endpoint (VLESS / Trojan)',
      singleSub: 'Worker, Clean IP, or Direct origin',
      remark: 'Node Remark',
      address: 'Server Address / IP',
      port: 'Port',
      transport: 'Transport',
      fingerprint: 'TLS Fingerprint',
      protocol: 'Protocol',
      tag: 'Route Tag',
      enableTls: 'Enable TLS Encryption',
      addBtn: 'Add Node',
      scannerTitle: 'Live Cloudflare Clean IP Latency Scanner',
      scannerSub: 'Measure real edge response times (ms) from your network and add fastest endpoints',
      scanBtn: 'Run Clean IP Scan',
      scanning: 'Scanning...',
      addFastest: 'Add to Nodes',
      tableTitle: 'Configured Edge & Origin Nodes',
      tableSub: 'Enabled nodes are automatically compiled into every client subscription URL',
      xrayTitle: 'Worker Edge Gateway Config',
      xraySub: 'Generated Edge gateway settings; this is not an Xray daemon config',
      refresh: 'Refresh',
      copyJson: 'Copy JSON',
      copied: 'Copied',
    },
    tuning: {
      title: 'Anti-Censorship & Edge Security Tuning',
      sub: 'Configure TLS Fragment, WARP routing, Trojan fallback, and server camouflage',
      fragmentTitle: 'Fragment & Noise Generator',
      fragmentSub: 'Splits TLS Hello packets to bypass DPI throttling on restricted networks',
      enableFragment: 'Inject Fragment automatically into v2rayNG & sing-box subscriptions',
      packets: 'Target Packets',
      length: 'Fragment Length',
      interval: 'Interval (ms)',
      routingTitle: 'DNS, Bypass & WARP Routing',
      routingSub: 'Control direct domestic routing, ad-blocking, and Cloudflare WARP',
      remoteDns: 'Remote DNS (DoH / UDP)',
      bypassIran: 'Direct Iran Domain & IP Bypass',
      blockAds: 'Block Ads & Trackers',
      aiRouting: 'Priority AI Routing (OpenAI / Claude / Gemini)',
      warpEnable: 'Enable Cloudflare WARP Outbound',
      warpKey: 'WARP+ License Key (Optional)',
      camouflageTitle: 'Camouflage, Protocols & Kill Switch',
      camouflageSub: 'Serve benign fallback site to scanners and manage emergency shutdown',
      camouflageUrl: 'Camouflage Fallback URL',
      killSwitch: 'Emergency Kill Switch',
      killSwitchDesc: 'Immediately blocks all incoming VLESS & Trojan edge connections when enabled',
      wsEarlyData: '0-RTT WebSocket Early Data (ed=2560)',
      wsEarlyDataDesc: 'Reduces initial handshake RTT for faster page loads across Cloudflare edge',
      muxEnabled: 'Enable Mux & Anti-DPI Padding',
      muxConcurrency: 'Mux Concurrency',
      defaultFingerprint: 'Default uTLS Fingerprint (Anti-Ban)',
      defaultAlpn: 'Default TLS ALPN Profile',
      tlsMask: 'TLS Cipher Suite Mask',
      presetsTitle: 'High-Speed & Anti-Ban Quick Presets',
      presetSpeed: 'Turbo 0-RTT (Max Speed)',
      presetAntiBan: 'Anti-Ban & Anti-DPI Pro',
      presetStealth: 'Stealth Camouflage + WARP+',
      proxyIpPool: 'Auto-Failover ProxyIP Pool (comma-separated)',
      egressRegion: 'Worker Egress Region (Pomp Net Edge Architecture)',
      egressRegionDesc: 'Preferred Cloudflare edge egress data center (Frankfurt, Amsterdam, London, Tokyo, or Auto)',
      chainTitle: 'Chain Proxy / Upstream Relay (SOCKS5 / HTTP)',
      chainSub: 'Route outbound traffic through a secondary relay proxy in Clash Meta & sing-box',
      chainEnabled: 'Enable Chain Proxy Dialer / Detour',
      chainType: 'Relay Type',
      chainServer: 'Relay Host / IP',
      chainPort: 'Port',
      chainUser: 'Username (Optional)',
      chainPass: 'Password (Optional)',
      saveBtn: 'Save Advanced Tuning',
      saved: 'Advanced tuning saved.',
    },
    cloudflare: {
      title: 'Cloudflare Workers Full-Stack (VLESS + Trojan + KV + D1)',
      desc: 'Paste your Cloudflare API Token or GitHub Token to genuinely build, configure, and deploy this complete panel with custom credentials onto your own edge account.',
      setHost: 'Set as Panel Host',
      synced: 'Domain Synced',
      liveTitle: 'Live 1-Click Cloudflare & GitHub Auto-Deployer (Real API)',
      liveDesc: 'No terminal required: enter your real token to provision KV, build assets, push to GitHub or Cloudflare, and receive your live Panel URL with custom login credentials.',
      modeDirect: 'Direct Deploy via Cloudflare Token',
      modeGithub: 'Push to GitHub + Actions Deploy',
      cfTokenLabel: 'Cloudflare API Token',
      cfTokenHint: 'Requires Edit Cloudflare Workers, Workers KV Storage, and Account Settings Read',
      cfAccountIdLabel: 'Cloudflare Account ID (Optional — auto-detected)',
      ghTokenLabel: 'GitHub Personal Access Token (PAT)',
      ghTokenHint: 'Requires repo + workflow scopes to push source and trigger Actions deploy',
      ghRepoLabel: 'GitHub Repository Name',
      workerNameLabel: 'Cloudflare Worker Subdomain Name',
      deployAdminUser: 'New Panel Username',
      deployAdminPass: 'New Panel Password',
      deployBtnDirect: 'Deploy Real Panel to Cloudflare',
      deployBtnGithub: 'Push Repo to GitHub & Trigger Deploy',
      deploying: 'Building & Deploying Live...',
      resultHeading: 'Your Live Panel is Deployed & Ready!',
      livePanelUrl: 'Live Panel URL',
      liveSubUrl: 'Sample Subscription URL',
      deployedUser: 'Admin Username',
      deployedPass: 'Admin Password',
      openLivePanel: 'Open Live Panel',
      openGithubRepo: 'Open GitHub Repo',
      openGithubActions: 'View Actions Run',
      wranglerTitle: 'Manual wrangler.toml Generator',
      wranglerSub: 'Customize KV / D1 binding ID and fallback PROXY_IP',
      copyWrangler: 'Copy wrangler.toml',
      kvId: 'KV Namespace ID',
      proxyIp: 'Fallback PROXY_IP',
      cliTitle: 'Deploy via Terminal CLI',
      copyCli: 'Copy CLI',
      optionA: 'Option A · Automated Bash Script',
      optionB: 'Option B · Manual Wrangler Commands',
      optionC: 'Option C · Auto-Deploy on GitHub Push',
      singleWorkerTitle: 'Single-File _worker.js Exporter',
      singleWorkerSub: 'Generate a ready-to-paste compiled _worker.js for Cloudflare Dashboard web editor',
      downloadWorker: 'Download _worker.js',
      copyWorker: 'Copy Full _worker.js',
      mirrorTitle: 'GitHub Failover Subscription Mirror',
      mirrorSub: 'Publish encrypted/Base64 subscription files to GitHub raw URLs as permanent domain-ban failover',
      mirrorRepo: 'Target Repo (owner/repo)',
      mirrorBranch: 'Branch',
      mirrorSyncBtn: 'Publish Failover Mirrors to GitHub',
      mirrorSyncing: 'Publishing to GitHub...',
      mirrorSynced: 'Failover mirrors published to GitHub!',
      botTitle: 'Pomp Net Mohammad Telegram Bot Control',
      botSub: 'Connect your BotFather token for /status, /new client creation, /users, and login alerts',
      botTokenLabel: 'Telegram Bot Token',
      botChatIdLabel: 'Admin Numeric Chat ID',
      botEnableLabel: 'Enable Live Telegram Bot Webhook',
      botSaveWebhook: 'Save & Register Webhook',
      botTestMsg: 'Send Test Alert',
      botSavedOk: 'Telegram Bot saved and webhook registered.',
    },
    settings: {
      panelTitle: 'Panel, Host & Brand Settings',
      panelSub: 'Configure domain, WebSocket path, quota tracker, and social handles',
      exportJson: 'Export JSON',
      brandName: 'Brand Name',
      serverHost: 'Server Host / Domain',
      inboundPort: 'Inbound Port',
      wsPath: 'WebSocket Path',
      panelPath: 'Secret PANEL_PATH',
      creditTotal: 'Monthly Credit ($)',
      creditUsed: 'Estimated Used ($)',
      communityHeading: 'Telegram & GitHub Community Handles',
      channel: 'Telegram Channel',
      group: 'Telegram Group',
      support: 'Telegram Support',
      github: 'GitHub URL',
      saveConfig: 'Save Configuration',
      savedMsg: 'Panel configuration saved successfully.',
      credsTitle: 'Panel Access Credentials',
      currentLogin: 'Current login:',
      defaultWarning: 'Initial default credentials are active. Update your username and password before public deployment.',
      currentPass: 'Current Password',
      newUser: 'New Username',
      newPass: 'New Password',
      updateCreds: 'Update Admin Login',
    },
  },
};
