# POMP NET MOHAMMAD — Nahan runtime

This directory contains the Nahan Worker runtime, retained as the gateway core and branded for POMP NET MOHAMMAD.

## Deployment

The isolated deployment target is configured by `../wrangler.nahan.toml` and `.github/workflows/deploy-nahan.yml`.

The workflow uses the repository's existing GitHub Actions secrets:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

It attempts to find or create the real Cloudflare D1 database named `pomp-net-mohammad-db`, binds it as `IOT_DB`, runs a Wrangler dry-run, and only then deploys the Worker.

## Dashboard

The Nahan dashboard route is `/sync/dash` until the API route is changed in its own System settings. Change the default master key immediately after first login. Do not use the documented default `admin` key on a public deployment.

## Scope

This Worker is Nahan's Cloudflare edge gateway. It is not a PasarGuard/Xray VPS control plane. Existing PasarGuard nodes, their traffic accounting, and user records are not automatically imported or managed by this Worker. No PasarGuard integration is claimed by this branch.

## Verification status

A first GitHub Actions attempt verified that Cloudflare API token and account ID are available to the workflow, but stopped because a D1 database ID was not configured. The updated workflow now provisions or discovers D1 automatically. A successful dry-run, deployment, dashboard login, and live subscription fetch are still required before this branch can be called production-ready.
