import nahanWorker from "../nahan/_worker.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return new Response(JSON.stringify({
        ok: true,
        service: "POMP NET MOHAMMAD",
        probe: "nahan-module-static-import-loaded",
        fetchType: typeof nahanWorker?.fetch
      }), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }
    return nahanWorker.fetch(request, env, ctx);
  }
};
