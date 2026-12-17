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
    try {
      return await nahanWorker.fetch(request, env, ctx);
    } catch (error) {
      const stack = String(error?.stack || error || "");
      console.error("NAHAN_IMPORT_PROBE_REQUEST_FAILED", stack);
      return new Response(JSON.stringify({
        ok: false,
        phase: "nahan-import-probe-request",
        error: String(error?.message || error),
        stack: stack.slice(0, 8000)
      }), { status: 500, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }
  }
};
