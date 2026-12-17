export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return new Response(JSON.stringify({
        ok: true,
        service: "POMP NET MOHAMMAD",
        probe: "nahan-lazy-import-diagnostic",
        importDeferred: true
      }), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }
    try {
      const imported = await import("../nahan/_worker.js");
      const nahanWorker = imported.default;
      if (!nahanWorker || typeof nahanWorker.fetch !== "function") {
        throw new TypeError("Nahan module loaded but default.fetch is unavailable");
      }
      return await nahanWorker.fetch(request, env, ctx);
    } catch (error) {
      const stack = String(error?.stack || error || "");
      console.error("NAHAN_LAZY_IMPORT_FAILED", stack);
      return new Response(JSON.stringify({
        ok: false,
        phase: "nahan-lazy-import-or-request",
        error: String(error?.message || error),
        stack: stack.slice(0, 10000)
      }), { status: 500, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }
  }
};
