# POMP NET MOHAMMAD — Security and traffic metering

## Required administrator secret

Fresh Worker installations no longer ship with a built-in administrator password. Set a strong secret in the Cloudflare dashboard before using the panel:

1. Open **Cloudflare Dashboard → Workers & Pages**.
2. Open the Worker **pomp-net-mohammad-core-preview**.
3. Open **Settings → Variables and Secrets**.
4. Add a **Secret** named `POMP_ADMIN_KEY`.
5. Use a unique random value of at least 32 characters, save it, and do not put it in GitHub source files or screenshots.
6. Reload the panel and sign in using that secret.

When `POMP_ADMIN_KEY` is present, it takes precedence over any legacy administrator key in D1. The Worker clears the old stored key the next time it loads the system configuration. Telegram cannot rotate this secret; change it in Cloudflare's Secret settings.

Existing installations without this secret may still have an old administrator key stored in D1. That legacy compatibility path is not a secure final configuration. Do not treat the panel as hardened until the Worker secret is configured.

## Traffic accounting

The Worker now counts actual payload bytes crossing its WebSocket TCP tunnel in both directions:
- client → destination
- destination → client

It stores cumulative and daily byte totals in a dedicated per-user D1 table using atomic increments, so concurrent Worker isolates do not overwrite each other's byte totals. Pending deltas are separated by UTC date. It uses byte totals for new traffic quotas and sends byte-based usage in subscription metadata and management APIs. The dashboard and subscription status pages display measured byte totals. These are payload bytes crossing the Worker tunnel, not IP/TLS framing overhead.

Historical usage stored by the earlier request-estimation system cannot be reconstructed into exact byte counts. The new byte totals start at zero and accumulate from the deployment that includes this change. Legacy quota limits are converted using their existing configured GB-equivalent value for compatibility.

## Scope and validation

This Worker is a Cloudflare TCP proxy/gateway. It does not install, configure, or manage an Xray daemon on a separate VPS. A separate node agent, Xray API configuration, secure node enrollment, and live node verification are still required for actual Xray node lifecycle management.

The automated regression workflow checks source syntax and key invariants. It does not replace end-to-end testing with a real V2RayNG client, live node, and real user lifecycle.
