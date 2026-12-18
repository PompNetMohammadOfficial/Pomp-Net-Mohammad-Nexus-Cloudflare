export interface CustomerPortalMeta {
  brandName: string;
  telegramChannel: string;
  telegramGroup: string;
  telegramSupport: string;
  githubUrl: string;
  storageLabel: string;
}

function escapePortalHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildCustomerPortalHtml(meta: CustomerPortalMeta): string {
  const safeBrand = escapePortalHtml(meta.brandName || 'POMP NET MOHAMMAD');
  const safeChannel = escapePortalHtml(meta.telegramChannel || '@pompnet');
  const safeGroup = escapePortalHtml(meta.telegramGroup || '@pompnett');
  const safeSupport = escapePortalHtml(meta.telegramSupport || '@NovaTunneli');
  const safeGithub = escapePortalHtml(
    meta.githubUrl ||
      'https://github.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare',
  );
  const safeChannelHandle = escapePortalHtml((meta.telegramChannel || '@pompnet').replace(/^@/, ''));
  const safeGroupHandle = escapePortalHtml((meta.telegramGroup || '@pompnett').replace(/^@/, ''));
  const safeSupportHandle = escapePortalHtml((meta.telegramSupport || '@NovaTunneli').replace(/^@/, ''));
  const safeStorage = escapePortalHtml(meta.storageLabel || 'Cloudflare Edge');

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>پورتال مشتریان · ${safeBrand}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, 'Vazirmatn', sans-serif;
      background: #03050c;
      color: #f8fafc;
      min-height: 100vh;
      padding: 18px 12px;
      position: relative;
      overflow-x: hidden;
      text-shadow: 0 1px 1px rgba(0, 0, 0, 0.96), 0 0 8px rgba(0, 0, 0, 0.85);
    }
    .bg-stage { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
    .bg-art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; object-position: center; opacity: 0.92; }
    .wrap { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; position: relative; z-index: 1; }
    .card {
      background: linear-gradient(155deg, rgba(3, 6, 18, 0.62) 0%, rgba(2, 5, 14, 0.72) 100%);
      border: 1px solid rgba(255, 255, 255, 0.36);
      border-radius: 16px;
      padding: 18px;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.4), 0 18px 42px rgba(0, 0, 0, 0.55), 0 0 26px rgba(245, 158, 11, 0.16);
    }
    .topbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .brand { display: flex; align-items: center; gap: 10px; direction: ltr; }
    .shield-box {
      width: 40px; height: 40px; border-radius: 11px;
      background: rgba(3, 6, 18, 0.7);
      border: 1px solid rgba(245, 158, 11, 0.8);
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 0 18px rgba(249, 115, 22, 0.35);
    }
    h1 {
      font-size: 17px; font-weight: 900; letter-spacing: 0.05em;
      background: linear-gradient(90deg, #ffffff, #bae6fd, #fde68a, #f97316);
      -webkit-background-clip: text; color: transparent;
    }
    .credit { font-size: 10.5px; color: #fde68a; font-weight: 700; margin-top: 2px; }
    .slogan { font-size: 11.5px; color: #e0f2fe; margin-top: 4px; }
    .nav-links { display: flex; gap: 8px; flex-wrap: wrap; }
    .btn {
      padding: 8px 13px; border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.38);
      background: rgba(3, 6, 18, 0.65); color: #f8fafc;
      font-size: 12px; font-weight: 700; cursor: pointer; text-decoration: none;
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    }
    .btn:hover { border-color: rgba(251, 191, 36, 0.8); }
    .btn-primary {
      background: linear-gradient(90deg, #f59e0b, #ea580c);
      border-color: rgba(253, 224, 71, 0.8); color: #fff;
      box-shadow: 0 6px 20px rgba(249, 115, 22, 0.36);
    }
    .btn-danger {
      background: rgba(153, 27, 27, 0.55);
      border-color: rgba(248, 113, 113, 0.72); color: #fee2e2;
    }
    .tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 14px; }
    .tab-btn {
      padding: 9px 12px; border-radius: 10px; cursor: pointer;
      border: 1px solid rgba(255, 255, 255, 0.3);
      background: rgba(3, 6, 18, 0.5); color: #e2e8f0;
      font-size: 12.5px; font-weight: 700;
    }
    .tab-btn.active {
      background: linear-gradient(90deg, rgba(245, 158, 11, 0.45), rgba(234, 88, 12, 0.45));
      border-color: rgba(251, 191, 36, 0.85); color: #fff;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    label { display: block; font-size: 11.5px; color: #fde68a; margin-bottom: 5px; font-weight: 700; }
    input {
      width: 100%; padding: 10px 12px; border-radius: 10px;
      background: rgba(3, 6, 18, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.4);
      color: #ffffff; font-size: 13px; font-family: ui-monospace, monospace; direction: ltr;
    }
    input:focus { outline: none; border-color: #fbbf24; }
    .alert {
      border-radius: 10px; padding: 10px 12px; font-size: 12px; font-weight: 600; margin-bottom: 12px;
    }
    .alert-err { background: rgba(153, 27, 27, 0.55); border: 1px solid rgba(248, 113, 113, 0.75); color: #fee2e2; }
    .alert-ok { background: rgba(6, 78, 59, 0.55); border: 1px solid rgba(52, 211, 153, 0.75); color: #d1fae5; }
    .stat-box {
      padding: 12px; border-radius: 11px;
      background: rgba(3, 6, 18, 0.58);
      border: 1px solid rgba(255, 255, 255, 0.28);
    }
    .stat-label { font-size: 11px; color: #bae6fd; margin-bottom: 4px; }
    .stat-val { font-size: 13.5px; font-weight: 800; color: #ffffff; word-break: break-word; }
    .badge {
      display: inline-flex; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 800;
    }
    .badge-active { background: rgba(16, 185, 129, 0.25); border: 1px solid rgba(52, 211, 153, 0.8); color: #a7f3d0; }
    .badge-disabled { background: rgba(239, 68, 68, 0.25); border: 1px solid rgba(248, 113, 113, 0.8); color: #fecaca; }
    .hidden { display: none !important; }
    .links { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
    .link-card {
      display: flex; align-items: center; justify-content: space-between;
      padding: 9px 12px; border-radius: 10px;
      background: rgba(3, 6, 18, 0.58);
      border: 1px solid rgba(56, 189, 248, 0.48);
      color: #f0f9ff; text-decoration: none; font-size: 11.5px; font-weight: 700;
    }
    .mono { font-family: ui-monospace, monospace; direction: ltr; }
  </style>
</head>
<body>
  <div class="bg-stage">
    <img class="bg-art" src="/assets/aistudio/file_00000000bfb88210997f12d65063ae40_110f0c26.png" alt="" referrerpolicy="no-referrer" />
  </div>
  <div class="wrap">
    <header class="card topbar">
      <div class="brand">
        <div class="shield-box">
          <svg width="26" height="26" viewBox="0 0 48 48" fill="none">
            <path d="M24 3L6 10.5V23.5C6 34.4 13.7 43.3 24 46C34.3 43.3 42 34.4 42 23.5V10.5L24 3Z" fill="#090D18" stroke="#F59E0B" stroke-width="2.6"/>
            <path d="M24.2 12C24.2 12 31.8 18.4 31.8 25.4C31.8 29.8 28.4 33.4 24 33.4C19.6 33.4 16.2 29.8 16.2 25.4C16.2 22.1 18.1 19 20.1 17C20.2 19.3 21.5 20.4 22.3 20.6C21.6 17.5 22.7 14.3 24.2 12Z" fill="#FB923C"/>
          </svg>
        </div>
        <div>
          <h1>${safeBrand}</h1>
          <div class="credit">کدنویسی و توسعه توسط تیم POMP NET MOHAMMAD</div>
          <div class="slogan">فراتر از اتصال؛ مهندسیِ تجربه‌های دیجیتال · ${safeStorage}</div>
        </div>
      </div>
      <div class="nav-links">
        <a class="btn" href="/sync/dash">پنل مدیریت</a>
        <button id="logoutBtn" class="btn btn-danger hidden" type="button">خروج از حساب</button>
      </div>
    </header>

    <section id="authCard" class="card">
      <div class="tabs">
        <button id="tabLogin" class="tab-btn active" type="button">ورود به حساب</button>
        <button id="tabRegister" class="tab-btn" type="button">ثبت‌نام مشتری جدید</button>
      </div>
      <div id="authMsg" class="alert hidden"></div>
      <form id="authForm">
        <div class="grid">
          <div>
            <label for="uInput">نام کاربری (حداقل ۳ کاراکتر انگلیسی)</label>
            <input id="uInput" type="text" required minlength="3" maxlength="32" autocomplete="username" placeholder="customer_name" />
          </div>
          <div>
            <label for="pInput">رمز عبور (حداقل ۶ کاراکتر)</label>
            <input id="pInput" type="password" required minlength="4" maxlength="64" autocomplete="current-password" placeholder="••••••••" />
          </div>
        </div>
        <div style="margin-top:14px;">
          <button id="submitBtn" class="btn btn-primary" type="submit" style="width:100%;">ورود به پورتال</button>
        </div>
      </form>
    </section>

    <section id="profileCard" class="card hidden">
      <div class="topbar" style="margin-bottom:14px;">
        <div>
          <h2 style="font-size:16px;">حساب کاربری شما</h2>
          <p style="font-size:12px;color:#bae6fd;margin-top:3px;">نشست امن شما پس از Refresh مرورگر حفظ می‌شود.</p>
        </div>
        <span id="statusBadge" class="badge badge-active">فعال</span>
      </div>
      <div class="grid">
        <div class="stat-box">
          <div class="stat-label">نام کاربری</div>
          <div id="profUsername" class="stat-val mono">-</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">نقش کاربری</div>
          <div id="profRole" class="stat-val">-</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">شناسه حساب</div>
          <div id="profId" class="stat-val mono">-</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">تاریخ ایجاد</div>
          <div id="profCreated" class="stat-val mono">-</div>
        </div>
      </div>
      <div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap;">
        <button id="refreshBtn" class="btn" type="button">بروزرسانی اطلاعات</button>
        <a id="adminPanelLink" class="btn btn-primary hidden" href="/sync/dash">ورود به داشبورد مدیر</a>
      </div>
    </section>

    <footer class="card links">
      <a class="link-card" href="https://t.me/${safeChannelHandle}" target="_blank" rel="noreferrer"><span>کانال تلگرام</span><span class="mono">${safeChannel}</span></a>
      <a class="link-card" href="https://t.me/${safeGroupHandle}" target="_blank" rel="noreferrer"><span>گروه همگانی</span><span class="mono">${safeGroup}</span></a>
      <a class="link-card" href="https://t.me/${safeSupportHandle}" target="_blank" rel="noreferrer"><span>پشتیبانی</span><span class="mono">${safeSupport}</span></a>
      <a class="link-card" href="${safeGithub}" target="_blank" rel="noreferrer"><span>گیت‌هاب</span><span class="mono">GitHub</span></a>
    </footer>
  </div>

  <script>
    (function () {
      var mode = 'login';
      var authCard = document.getElementById('authCard');
      var profileCard = document.getElementById('profileCard');
      var logoutBtn = document.getElementById('logoutBtn');
      var tabLogin = document.getElementById('tabLogin');
      var tabRegister = document.getElementById('tabRegister');
      var submitBtn = document.getElementById('submitBtn');
      var authMsg = document.getElementById('authMsg');
      var uInput = document.getElementById('uInput');
      var pInput = document.getElementById('pInput');
      var adminPanelLink = document.getElementById('adminPanelLink');

      function showMessage(text, isError) {
        authMsg.textContent = text;
        authMsg.className = 'alert ' + (isError ? 'alert-err' : 'alert-ok');
      }

      function clearMessage() {
        authMsg.className = 'alert hidden';
        authMsg.textContent = '';
      }

      function setMode(next) {
        mode = next;
        clearMessage();
        tabLogin.classList.toggle('active', next === 'login');
        tabRegister.classList.toggle('active', next === 'register');
        submitBtn.textContent = next === 'login' ? 'ورود به پورتال' : 'ایجاد حساب مشتری';
        pInput.minLength = next === 'register' ? 6 : 4;
        pInput.autocomplete = next === 'register' ? 'new-password' : 'current-password';
      }

      tabLogin.onclick = function () { setMode('login'); };
      tabRegister.onclick = function () { setMode('register'); };

      function renderProfile(profile) {
        authCard.classList.add('hidden');
        profileCard.classList.remove('hidden');
        logoutBtn.classList.remove('hidden');
        document.getElementById('profUsername').textContent = profile.username || '-';
        document.getElementById('profRole').textContent = profile.role === 'admin' ? 'مدیر سیستم (Admin)' : 'مشتری (Customer)';
        document.getElementById('profId').textContent = profile.id || 'admin';
        document.getElementById('profCreated').textContent = profile.createdAt ? String(profile.createdAt).slice(0, 19).replace('T', ' ') : '-';
        var badge = document.getElementById('statusBadge');
        var isActive = profile.status !== 'disabled';
        badge.textContent = isActive ? 'فعال' : 'غیرفعال';
        badge.className = 'badge ' + (isActive ? 'badge-active' : 'badge-disabled');
        if (profile.role === 'admin') {
          adminPanelLink.classList.remove('hidden');
        } else {
          adminPanelLink.classList.add('hidden');
        }
      }

      function loadProfile() {
        return fetch('/api/customer/me', { credentials: 'include' }).then(function (r) {
          if (!r.ok) {
            authCard.classList.remove('hidden');
            profileCard.classList.add('hidden');
            logoutBtn.classList.add('hidden');
            return null;
          }
          return r.json().then(function (d) {
            if (d && d.profile) renderProfile(d.profile);
          });
        }).catch(function () {});
      }

      loadProfile();

      document.getElementById('refreshBtn').onclick = function () {
        loadProfile();
      };

      document.getElementById('authForm').onsubmit = function (e) {
        e.preventDefault();
        clearMessage();
        var endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
        fetch(endpoint, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: uInput.value.trim(),
            password: pInput.value,
            rememberMe: true
          })
        }).then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (data) {
            if (!r.ok) {
              showMessage(data.error || 'خطا در احراز هویت', true);
              return;
            }
            pInput.value = '';
            loadProfile();
          });
        }).catch(function () {
          showMessage('خطا در برقراری ارتباط با سرور', true);
        });
      };

      logoutBtn.onclick = function () {
        fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).finally(function () {
          profileCard.classList.add('hidden');
          logoutBtn.classList.add('hidden');
          authCard.classList.remove('hidden');
          setMode('login');
          showMessage('با موفقیت خارج شدید.', false);
        });
      };
    })();
  </script>
</body>
</html>`;
}
