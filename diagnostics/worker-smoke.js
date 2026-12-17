export default {
  async fetch(request) {
    const url = new URL(request.url);
    return new Response(JSON.stringify({
      ok: true,
      service: "POMP NET MOHAMMAD CLOUDFLARE SMOKE TEST",
      path: url.pathname,
      method: request.method,
      runtime: "module-fetch-ok"
    }), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  }
};
