# POMP NET MOHAMMAD — Nahan runtime

This directory contains the Nahan Worker runtime, retained as the gateway core and branded for POMP NET MOHAMMAD.

## Deployment without D1 management API access

Create the D1 database manually in the Cloudflare dashboard:
1. Open Workers & Pages → D1 SQL Database.
2. Create a database named `pomp-net-mohammad-db`.
3. Copy its Database ID.

In GitHub → Settings → Environments → production → Environment secrets, configure:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `D1_DATABASE_ID` (the UUID copied from the Cloudflare D1 database details)

The workflow no longer calls the D1 list/create API endpoints. The Cloudflare token still needs permission to deploy Workers and access the selected account. Wrangler will validate the binding, run a dry-run, and deploy.

## Dashboard

The Nahan dashboard route is `/sync/dash` until the API route is changed in its own System settings. Change the default master key immediately after first login. Do not use the documented default `admin` key on a public deployment.

## Scope

This Worker is Nahan's Cloudflare edge gateway. It is not a PasarGuard/Xray VPS control plane. Existing PasarGuard nodes, their traffic accounting, and user records are not automatically imported or managed by this Worker. No PasarGuard integration is claimed by this branch.

## Verification status

This branch has not yet passed a new dry-run or deployment with the manual D1 ID method. A successful GitHub Actions run, dashboard login, and live subscription fetch are still required before it can be called production-ready.
