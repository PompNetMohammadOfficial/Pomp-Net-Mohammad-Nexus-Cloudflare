# Xray node integration — preflight and requirements

The Cloudflare Worker is not an Xray daemon and cannot manage a separate VPS by itself. A real integration requires an authenticated node-side service and the Xray gRPC API.

## Read-only VPS preflight

Run this from Termius on the VPS. It does not install packages, edit configuration, restart services, or print Xray credentials:

```bash
curl -fsSL https://raw.githubusercontent.com/PompNetMohammadOfficial/Pomp-Net-Mohammad-Nexus-Cloudflare/pompnet-native-nahan-core-preview/scripts/xray-node-preflight.sh | bash
```

The check reports whether an Xray binary, related systemd/Docker service, and the common local API address `127.0.0.1:10085` are available. If your API listens elsewhere, run with `XRAY_API_ADDR=127.0.0.1:PORT` set before the script.

## Required Xray-side capabilities

Xray's official API supports HandlerService operations for adding/removing users on VLESS, VMess, Trojan and Shadowsocks inbounds, and StatsService for byte counters. The API should listen on loopback only; do not expose its gRPC port publicly.

- [Official Xray API interface](https://xtls.github.io/en/config/api.html)
- [Official Xray traffic statistics guide](https://xtls.github.io/en/document/level-2/traffic_stats.html)

Before a node agent can be safely enabled, the active Xray configuration must expose HandlerService and StatsService, have user-level traffic statistics enabled, and provide the actual inbound tags. The current server configuration is not available to this repository workflow, so it has not been edited or restarted.

## Current status

The preflight script is read-only. No node agent has been installed on the Contabo VPS, no live Xray inbound has been altered, and no node user lifecycle test has been claimed. Do not treat the Cloudflare preview health check as proof of Xray connectivity.
