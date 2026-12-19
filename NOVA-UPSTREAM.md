# NovaWorker integration

This repository deploys the NovaWorker runtime from the immutable upstream commit below.

- Upstream: https://github.com/IRNova/NovaWorker
- Pinned commit: `b7541df26f4f979240428170738bbc9ea12feb3a`
- Upstream worker file: `_worker.js`
- Upstream Git blob SHA: `69790f3d251998f68229b2c9e90a48b31d5a4fcb`
- License: GNU GPL-2.0 (see [NOVA-WORKER-LICENSE](./NOVA-WORKER-LICENSE))

The deployment workflow downloads the exact pinned worker, verifies its Git blob SHA, and deploys it. It does not silently follow upstream `main`.

The official Nova panel is hosted separately at https://github.com/Nova-Panel/nova-panel.github.io and is selected as the default `PANEL_URL`. Its files are not copied into this repository because that repository currently has no explicit license declaration. Branding changes to those panel files must wait until reuse permission/license is confirmed.

## Required GitHub Actions secrets

- `CLOUDFLARE_API_TOKEN`: Cloudflare API token with permission to deploy Workers.
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare account ID.
- `NOVA_KV_NAMESPACE_ID`: ID of a KV namespace created in the same Cloudflare account.

Run **Deploy NovaWorker to Cloudflare** manually from the Actions tab after adding all three secrets. First-time setup at `/install` must be completed immediately after deployment and before sharing the Worker URL, because the pinned upstream release does not enforce a first-run claim token.

This integration is a Cloudflare Worker backend. It does not provide raw TCP/UDP services such as a standalone WireGuard server.
