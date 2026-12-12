import type {PanelSettings} from '../types/panel.ts';

export function buildPompNetReadme(settings: PanelSettings): string {
  const ch = settings.telegramChannel.replace(/^@/, '');
  const gp = settings.telegramGroup.replace(/^@/, '');
  const sup = settings.telegramSupport.replace(/^@/, '');

  return `<div align="center">

<!-- Animated Neon Purple & Red Heartbeat Header -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:080510,45:6b21a8,80:9333ea,100:ff234b&height=210&section=header&text=${encodeURIComponent(settings.brandName)}&fontSize=46&fontColor=ffffff&fontAlignY=38&desc=Next-Gen%20VLESS%20%26%20Xray-Core%20Panel%20%E2%9D%A4%EF%B8%8F%20Cloudflare%20Edge%20Edition&descAlignY=60&descSize=16&animation=fadeIn" alt="${settings.brandName} Banner" width="100%" />

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Outfit&weight=700&size=22&duration=3200&pause=1000&color=C084FC&center=true&vCenter=true&width=620&lines=Pomp+Net+Mohammad+%E2%9D%A4%EF%B8%8F+Neon+Purple+VLESS+Panel;Cloudflare+Clean+IP+Node+Generator+%2B+Live+Xray-Core;One+Subscription+Link+for+v2rayNG+%7C+Clash+%7C+sing-box" alt="Typing SVG" />
</p>

<!-- Community & Project Badges -->
<p align="center">
  <a href="https://t.me/${ch}">
    <img src="https://img.shields.io/badge/Telegram%20Channel-${encodeURIComponent(settings.telegramChannel)}-9333EA?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Channel" />
  </a>
  <a href="https://t.me/${gp}">
    <img src="https://img.shields.io/badge/Telegram%20Group-${encodeURIComponent(settings.telegramGroup)}-7E22CE?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Group" />
  </a>
  <a href="https://t.me/${sup}">
    <img src="https://img.shields.io/badge/Support%20Admin-${encodeURIComponent(settings.telegramSupport)}-FF234B?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Support" />
  </a>
  <a href="${settings.githubUrl}">
    <img src="https://img.shields.io/badge/GitHub-Projects-1E1035?style=for-the-badge&logo=github&logoColor=C084FC" alt="GitHub Projects" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Xray--Core-v${settings.xrayVersion}-a855f7?style=flat-square" alt="Xray Version" />
  <img src="https://img.shields.io/badge/Protocol-VLESS%20%2B%20WS%20%2F%20gRPC%20%2F%20xHTTP-9333ea?style=flat-square" alt="Protocols" />
  <img src="https://img.shields.io/badge/Default%20Login-admin%20%2F%20admin-ff234b?style=flat-square" alt="Default Login" />
  <img src="https://img.shields.io/badge/Deploy-Railway%20%7C%20VPS%20%7C%20Docker-c084fc?style=flat-square" alt="Deploy Targets" />
</p>

</div>

---

## ❤️ Why Pomp Net Mohammad?

**${settings.brandName}** is an ultra-sleek, **Neon Purple & Red Heartbeat** VLESS / Xray-core subscription management panel inspired by **RailPanel** and purpose-built for **Railway**, **VPS**, and **Cloudflare CDN** edge routing.

> **پنل اختصاصی پمپ نت محمد** — طراحی‌شده با تم بنفش نئونی و افکت ضربان قلب قرمز، دارای لینک اشتراک هوشمند تک‌لینکی برای **v2rayNG**، **Clash Meta**، **sing-box** و **Hiddify** به همراه ژنراتور آی‌پی تمیز کلودفلر.

---

## ✨ Core Capabilities

| Feature | Description |
| :--- | :--- |
| **❤️ Animated Brand & Bilingual UI** | Custom **${settings.brandName}** identity with live red ECG heartbeat, Neon Purple UI, smooth \`motion\` transitions, and full **Persian (فارسی RTL) / English** support |
| **🛡️ Dual VLESS + Trojan Edge** | Real \`cloudflare:sockets\` proxy terminating both **VLESS** and **Trojan** WebSocket streams directly on Cloudflare Workers |
| **🧩 Fragment, WARP & Kill Switch** | Built-in TLS Fragment, Direct Iran Bypass, AdBlock, Cloudflare WARP routing, Camouflage URL, and Emergency Kill Switch |
| **📡 Clean IP Latency Scanner** | Live Cloudflare Clean IP speed tester inside the panel + batch Clean IP node generator |
| **🔗 Universal \`/sub/:token\` Engine** | Automatic User-Agent detection serving **v2rayNG (Base64)**, **Clash Meta (YAML)**, **sing-box (JSON)**, and a branded **Client Web Portal** |
| **🗄️ Cloudflare D1 + KV Storage** | Supports zero-config **Cloudflare KV (\`POMPNET_KV\`)** and optional **Cloudflare D1 SQLite (\`POMPNET_DB\`)** via \`schema.sql\` |
| **🔐 Secure Admin Access** | Ships ready with \`admin\` / \`admin\` login, salted \`PBKDF2\`/\`scrypt\` hashing, and in-panel credential rotation |

---

## 🏗️ Network Architecture

\`\`\`text
[ Client: v2rayNG / Hiddify / Clash / sing-box ]
                     │
                     ▼  HTTPS / TLS 1.3 (Clean IP or Worker)
         [ Cloudflare Edge Network ]
                     │
                     ▼  WebSocket (${settings.wsPath}) / HTTP
       [ Nginx Reverse Proxy (:$PORT) ]
            ├──► /            ──► ${settings.brandName} UI & API
            ├──► /sub/:token  ──► Universal Multi-Client Subscription Engine
            └──► ${settings.wsPath} ──► Xray-Core Inbound (127.0.0.1:${settings.inboundPort})
\`\`\`

---

## 🚀 Deploy Real on Cloudflare Workers (Zero-VPS VLESS + Trojan + D1/KV)

**${settings.brandName}** runs natively on **Cloudflare Workers** (\`worker/index.ts\`) using **Static Assets**, **Cloudflare D1/KV (\`POMPNET_DB\` / \`POMPNET_KV\`)**, and **\`cloudflare:sockets\`** for live VLESS & Trojan over WebSocket traffic!

\`\`\`bash
git clone ${settings.githubUrl}
cd pomp-net-mohammad
npx wrangler login
bash deploy-cloudflare.sh
\`\`\`

---

## 🖥️ Deploy on Railway / VPS (Node.js + Express)

### 1. Clone & Install

\`\`\`bash
git clone ${settings.githubUrl}
cd pomp-net-mohammad
npm install
\`\`\`

### 2. Configure Environment

Create a \`.env\` file (or set these in **Railway → Variables**):

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| \`ADMIN_USER\` | \`admin\` | Panel administrator username |
| \`ADMIN_PASS\` | \`admin\` | Panel administrator password (change in production!) |
| \`PORT\` | \`3000\` | Public HTTP listening port |
| \`SERVER_HOST\` | \`${settings.serverHost}\` | Public domain / Railway hostname for SNI & Host headers |
| \`WS_PATH\` | \`${settings.wsPath}\` | WebSocket path routed to Xray-core or Worker |
| \`PROXY_IP\` | \`cdn.xn--b6gac.eu.org\` | Cloudflare Worker outbound fallback IP |
| \`PANEL_PATH\` | *(empty)* | Optional secret path prefix for extra stealth |

### 3. Build & Launch

\`\`\`bash
npm run build
npm start
\`\`\`

Open your panel in the browser and sign in with:
- **Username:** \`admin\`
- **Password:** \`admin\`

---

## 📱 Universal Subscription Endpoints

Every client receives a single \`/sub/<token>\` URL that adapts automatically:

- **Browser:** Opens the branded **${settings.brandName}** client portal with live quota bar & copyable nodes
- **v2rayNG / Hiddify / Shadowrocket:** \`/sub/<token>?format=v2rayng\` (Base64 VLESS bundle)
- **Clash / Clash Meta / Mihomo:** \`/sub/<token>?format=clash\` (Full YAML profile with \`url-test\` auto-group)
- **sing-box:** \`/sub/<token>?format=singbox\` (Ready-to-import JSON outbounds)

---

## 🤝 Official Community & Support

<div align="center">

| Platform | Handle / Link | Purpose |
| :---: | :---: | :--- |
| **Telegram Channel** | [${settings.telegramChannel}](https://t.me/${ch}) | Releases, clean IPs & panel updates |
| **Telegram Group** | [${settings.telegramGroup}](https://t.me/${gp}) | Community discussion & troubleshooting |
| **Direct Support** | [${settings.telegramSupport}](https://t.me/${sup}) | Admin contact & custom setups |
| **GitHub** | [uxurx7rh7e7xr73uue73e8](${settings.githubUrl}) | Source code & releases |

<br />

<sub>Built with ❤️ by <strong>${settings.brandName}</strong> · Powered by Xray-Core & Cloudflare Edge</sub>

</div>
`;
}
