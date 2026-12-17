import { connect } from "cloudflare:sockets";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    return new Response(JSON.stringify({
      ok: true,
      service: "POMP NET MOHAMMAD",
      path: url.pathname,
      socketsImport: typeof connect,
      probe: "cloudflare-sockets-import-only"
    }), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  }
};
