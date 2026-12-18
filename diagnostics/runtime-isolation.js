// Minimal Cloudflare runtime isolation probe for POMP NET MOHAMMAD.
export default {
  async fetch(request) {
    const url = new URL(request.url);
    return new Response(JSON.stringify({
      ok: true,
      service: "POMP NET MOHAMMAD",
      path: url.pathname,
      method: request.method,
      probe: "minimal-worker-no-imports-no-bindings"
    }), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store"
      }
    });
  }
};

// Local Nahan runtime reproduction is enforced by the production-readiness workflow.
