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

The workflow `.github/workflows/deploy-pompnet-native-preview.yml` is manual-only and deploys to a separate Worker named `pomp-net-mohammad-core-preview`. It runs a Wrangler dry-run and then verifies the live dashboard and D1 connection.

Required GitHub Environment secrets in `production`:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

The existing D1 database ID is pinned in `wrangler.nahan-core.toml`. No PasarGuard variables, routes, or credentials are used by this preview runtime.

## Important boundaries

- This preview is not yet the production Worker and does not migrate or delete existing production data.
- The gateway's built-in user and subscription features are distinct from provisioning Xray daemons on a separate VPS. A live Xray node still requires a compatible remote endpoint/agent and a real traffic-accounting path.
- Do not claim user traffic statistics or node health as live until the gateway has been connected to actual traffic sources and verified.
- Keep the existing production Worker untouched until preview login, user CRUD, subscription output, and a real client connection have been tested.
- The initial master key in this bundled runtime is `ADMIN_tanel9990`; change it immediately after first login. Do not reuse it elsewhere.
- The source bundle retains upstream license notices in source comments; upstream attribution is not displayed as the product brand.
