<div align="center">

<!-- Animated Neon Purple & Red Heartbeat Header -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:080510,45:6b21a8,80:9333ea,100:ff234b&height=210&section=header&text=Pomp%20Net%20Mohammad&fontSize=46&fontColor=ffffff&fontAlignY=38&desc=Next-Gen%20VLESS%20%26%20Xray-Core%20Panel%20%E2%9D%A4%EF%B8%8F%20Cloudflare%20Edge%20Edition&descAlignY=60&descSize=16&animation=fadeIn" alt="Pomp Net Mohammad Banner" width="100%" />

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Outfit&weight=700&size=22&duration=3200&pause=1000&color=C084FC&center=true&vCenter=true&width=620&lines=Pomp+Net+Mohammad+%E2%9D%A4%EF%B8%8F+Neon+Purple+VLESS+Panel;Cloudflare+Clean+IP+Node+Generator+%2B+Live+Xray-Core;One+Subscription+Link+for+v2rayNG+%7C+Clash+%7C+sing-box" alt="Typing SVG" />
</p>

<!-- Community & Project Badges -->
<p align="center">
  <a href="https://t.me/pompnet">
    <img src="https://img.shields.io/badge/Telegram%20Channel-%40pompnet-9333EA?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Channel" />
  </a>
  <a href="https://t.me/pompnett">
    <img src="https://img.shields.io/badge/Telegram%20Group-%40pompnett-7E22CE?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Group" />
  </a>
  <a href="https://t.me/NovaTunneli">
    <img src="https://img.shields.io/badge/Support%20Admin-%40NovaTunneli-FF234B?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Support" />
  </a>
  <a href="https://github.com/uxurx7rh7e7xr73uue73e8/">
    <img src="https://img.shields.io/badge/GitHub-Projects-1E1035?style=for-the-badge&logo=github&logoColor=C084FC" alt="GitHub Projects" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Xray--Core-v1.8.24-a855f7?style=flat-square" alt="Xray Version" />
  <img src="https://img.shields.io/badge/Protocol-VLESS%20%2B%20WS%20%2F%20gRPC%20%2F%20xHTTP-9333ea?style=flat-square" alt="Protocols" />
  <img src="https://img.shields.io/badge/Default%20Login-admin%20%2F%20admin-ff234b?style=flat-square" alt="Default Login" />
  <img src="https://img.shields.io/badge/Deploy-Railway%20%7C%20VPS%20%7C%20Docker-c084fc?style=flat-square" alt="Deploy Targets" />
</p>

</div>

---

## ❤️ Why Pomp Net Mohammad?

**Pomp Net Mohammad** is an ultra-sleek, **Neon Purple & Red Heartbeat** VLESS / Xray-core subscription management panel inspired by **RailPanel** and purpose-built for **Railway**, **VPS**, and **Cloudflare CDN** edge routing.

> **پنل اختصاصی پمپ نت محمد** — طراحی‌شده با تم بنفش نئونی و افکت ضربان قلب قرمز، دارای لینک اشتراک هوشمند تک‌لینکی برای **v2rayNG**، **Clash Meta**، **sing-box** و **Hiddify** به همراه ژنراتور آی‌پی تمیز کلودفلر.

---

## ✨ Core Capabilities

| Feature | Description |
| :--- | :--- |
| **❤️ Animated Brand & Bilingual UI** | Custom **Pomp Net Mohammad** identity with live red ECG heartbeat, Neon Purple UI, smooth `motion` transitions, and full **Persian (فارسی RTL) / English** support |
| **🛡️ Dual VLESS + Trojan Edge** | Real `cloudflare:sockets` proxy terminating both **VLESS** and **Trojan** WebSocket streams directly on Cloudflare Workers |
| **🧩 Fragment, WARP & Kill Switch** | Built-in TLS Fragment, Direct Iran Bypass, AdBlock, Cloudflare WARP routing, Camouflage URL, and Emergency Kill Switch |
| **📡 Clean IP Latency Scanner** | Live Cloudflare Clean IP speed tester inside the panel + batch Clean IP node generator |
| **🔗 Universal `/sub/:token` Engine** | Automatic User-Agent detection serving **v2rayNG (Base64)**, **Clash Meta (YAML)**, **sing-box (JSON)**, and a branded **Client Web Portal** |
| **🗄️ Cloudflare D1 + KV Storage** | Supports zero-config **Cloudflare KV (`POMPNET_KV`)** and optional **Cloudflare D1 SQLite (`POMPNET_DB`)** via `schema.sql` |
| **🔐 Secure Admin Access** | Ships ready with `admin` / `admin` login, salted `PBKDF2`/`scrypt` hashing, and in-panel credential rotation |

---

## 🏗️ Network Architecture

```text
[ Client: v2rayNG / Hiddify / Clash / sing-box ]
                     │
                     ▼  HTTPS / TLS 1.3 (Clean IP or Worker)
         [ Cloudflare Edge Network ]
                     │
                     ▼  WebSocket (/pompnet-ws) / HTTP
       [ Nginx Reverse Proxy (:$PORT) ]
            ├──► /            ──► Pomp Net Mohammad UI & API
            ├──► /sub/:token  ──► Universal Multi-Client Subscription Engine
            └──► /pompnet-ws  ──► Xray-Core Inbound (127.0.0.1:10000)
```

---

## 🚀 Deploy Real on Cloudflare Workers (Zero-VPS VLESS + Panel + KV)

**Pomp Net Mohammad** runs natively on **Cloudflare Workers** (`worker/index.ts`) using **Static Assets**, **Cloudflare KV (`POMPNET_KV`)**, and **`cloudflare:sockets`** for live VLESS-over-WebSocket traffic—no external VPS required!

### Option 1 · One-Command Script

```bash
git clone https://github.com/uxurx7rh7e7xr73uue73e8/
cd pomp-net-mohammad
npx wrangler login
bash deploy-cloudflare.sh
```

### Option 2 · Manual Wrangler Steps

```bash
npm install
npx wrangler kv namespace create POMPNET_KV
# Paste the returned KV namespace id into wrangler.toml
npm run cf:deploy
```

### Option 3 · Automatic GitHub Actions Deploy

1. Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in **GitHub → Settings → Secrets and variables → Actions**.
2. Set your `POMPNET_KV` id inside `wrangler.toml`.
3. Push to `main` — `.github/workflows/deploy-cloudflare.yml` builds and deploys automatically!

---

## 🖥️ Deploy on Railway / VPS (Node.js + Express)

### 1. Clone & Install

```bash
git clone https://github.com/uxurx7rh7e7xr73uue73e8/
cd pomp-net-mohammad
npm install
```

### 2. Configure Environment

Create a `.env` file (or set these in **Railway → Variables**):

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `ADMIN_USER` | `admin` | Panel administrator username |
| `ADMIN_PASS` | `admin` | Panel administrator password (change in production!) |
| `PORT` | `3000` | Public HTTP listening port |
| `SERVER_HOST` | `pompnet-edge.up.railway.app` | Public domain / Railway hostname for SNI & Host headers |
| `WS_PATH` | `/pompnet-ws` | WebSocket path routed to Xray-core or Worker |
| `PROXY_IP` | `cdn.xn--b6gac.eu.org` | Cloudflare Worker outbound fallback IP |
| `PANEL_PATH` | *(empty)* | Optional secret path prefix for extra stealth |

### 3. Build & Launch

```bash
npm run build
npm start
```

Open your panel in the browser and sign in with:
- **Username:** `admin`
- **Password:** `admin`

---

## 📱 Universal Subscription Endpoints

Every client receives a single `/sub/<token>` URL that adapts automatically:

- **Browser:** Opens the branded **Pomp Net Mohammad** client portal with live quota bar & copyable nodes
- **v2rayNG / Hiddify / Shadowrocket:** `/sub/<token>?format=v2rayng` (Base64 VLESS bundle)
- **Clash / Clash Meta / Mihomo:** `/sub/<token>?format=clash` (Full YAML profile with `url-test` auto-group)
- **sing-box:** `/sub/<token>?format=singbox` (Ready-to-import JSON outbounds)

---

## 🤝 Official Community & Support

<div align="center">

| Platform | Handle / Link | Purpose |
| :---: | :---: | :--- |
| **Telegram Channel** | [@pompnet](https://t.me/pompnet) | Releases, clean IPs & panel updates |
| **Telegram Group** | [@pompnett](https://t.me/pompnett) | Community discussion & troubleshooting |
| **Direct Support** | [@NovaTunneli](https://t.me/NovaTunneli) | Admin contact & custom setups |
| **GitHub** | [uxurx7rh7e7xr73uue73e8](https://github.com/uxurx7rh7e7xr73uue73e8/) | Source code & releases |

<br />

<sub>Built with ❤️ by <strong>Pomp Net Mohammad</strong> · Powered by Xray-Core & Cloudflare Edge</sub>

</div>
