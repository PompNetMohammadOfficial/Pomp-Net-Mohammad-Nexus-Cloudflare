# POMP NET MOHAMMAD — Native gateway preview

This branch prepares an isolated preview deployment of the bundled native gateway runtime in `nahan/_worker.js`. It does not replace the current production Worker.

## Runtime wiring

- Worker entrypoint: `nahan/_worker.js`
- Cloudflare D1 binding expected by this runtime: `IOT_DB`
- D1 database: `pomp-net-mohammad-db`
- Health check: `/health`
- Dashboard: `/` and the configured private route ending in `/dash`
- Default private API prefix: `/sync`
- Branding presented in the dashboard: `POMP NET MOHAMMAD`

## Preview deploy

The workflow `.github/workflows/deploy-pompnet-native-preview.yml` deploys to a separate Worker named `pomp-net-mohammad-core-preview`. It runs a Wrangler dry-run and verifies the live dashboard and D1 connection.

Required GitHub Environment secrets in `production`:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

The existing D1 database ID is pinned in `wrangler.nahan-core.toml`.

## Administrator security

- There is **no supported built-in/default administrator password**.
- Administrator authentication is intentionally fail-closed and accepts the Cloudflare Worker Secret `POMP_ADMIN_KEY` only. Do not put its value in source code, README files, chat messages, or browser-visible configuration.
- Add `POMP_ADMIN_KEY` in the Cloudflare dashboard as a Worker Secret for `pomp-net-mohammad-core-preview`. Use a unique random value of at least 32 characters.
- After saving the Secret, verify `/health` reports `adminSecretConfigured: true`, then rerun the preview workflow. Until then, administrator login is not ready.

## Important boundaries — not yet verified

- This preview is not the production Worker and does not migrate or delete production data.
- The gateway's built-in user and subscription features are distinct from provisioning Xray daemons on a separate VPS. A live Xray node still requires a compatible remote endpoint/agent and a real traffic-accounting path.
- D1 byte-meter table readiness confirms the storage schema is available; it does not prove end-to-end Xray node accounting or V2RayNG connectivity.
- User creation/editing/deletion, stop/renew lifecycle, quota enforcement, subscription import, and a real V2RayNG connection must be tested against a live client before release.
- No SSH-based Xray agent installation or VPS modification has been performed by this repository workflow.
- The source bundle retains upstream license notices in source comments; upstream attribution is not displayed as the product brand. Confirm the upstream license terms before production redistribution.
- Keep production `main` untouched until all required live tests pass.

