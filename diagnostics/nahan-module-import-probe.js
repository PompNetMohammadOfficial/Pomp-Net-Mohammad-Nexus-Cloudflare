console.error("POMP_PROBE_MODULE_EVALUATED_V2");

export default {
  async fetch(request, env, ctx) {
    console.error("POMP_PROBE_FETCH_ENTERED_V2");
    try {
      const url = new URL(request.url);
      console.error("POMP_PROBE_URL_PARSED_V2", url.pathname);

      if (request.method === "GET" && url.pathname === "/health") {
        console.error("POMP_PROBE_HEALTH_RETURN_V2");
        return new Response(JSON.stringify({
          ok: true,
          service: "POMP NET MOHAMMAD",
          probe: "nahan-lazy-import-diagnostic-v2",
          importDeferred: true
        }), { status: 200, headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store"
        }});
      }

      console.error("POMP_PROBE_BEFORE_DYNAMIC_IMPORT_V2", url.pathname);
      const imported = await import("../nahan/_worker.js");
      console.error("POMP_PROBE_AFTER_DYNAMIC_IMPORT_V2", typeof imported?.default?.fetch);
      const nahanWorker = imported.default;
      if (!nahanWorker || typeof nahanWorker.fetch !== "function") {
        throw new TypeError("Nahan module loaded but default.fetch is unavailable");
      }
      console.error("POMP_PROBE_BEFORE_NAHAN_FETCH_V2", url.pathname);
      const response = await nahanWorker.fetch(request, env, ctx);
      console.error("POMP_PROBE_AFTER_NAHAN_FETCH_V2", response?.status);
      return response;
    } catch (error) {
      const stack = String(error?.stack || error || "");
      console.error("POMP_PROBE_CAUGHT_ERROR_V2", stack);
      return new Response(JSON.stringify({
        ok: false,
        phase: "nahan-lazy-import-or-request",
        error: String(error?.message || error),
        stack: stack.slice(0, 10000)
      }), { status: 500, headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store"
      }});
    }
  }
};
