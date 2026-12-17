// Lazy-load the original Nahan module so startup/evaluation exceptions are
// caught and returned as diagnostic JSON instead of opaque Cloudflare 1101.
let nahanWorkerPromise;

export default {
  async fetch(request, env, ctx) {
    try {
      if (!nahanWorkerPromise) {
        nahanWorkerPromise = import("../nahan/_worker.js").then((module) => {
          if (!module?.default || typeof module.default.fetch !== "function") {
            throw new Error("Nahan module loaded without a default fetch handler");
          }
          return module.default;
        });
      }
      const nahanWorker = await nahanWorkerPromise;
      return await nahanWorker.fetch(request, env, ctx);
    } catch (error) {
      // A rejected module evaluation must not poison later requests forever.
      nahanWorkerPromise = undefined;
      const stack = String(error?.stack || error || "");
      console.error("POMP_NAHAN_STARTUP_OR_HANDLER_EXCEPTION", stack);
      return new Response(JSON.stringify({
        ok: false,
        service: "POMP NET MOHAMMAD",
        phase: "nahan-module-load-or-fetch",
        error: String(error?.message || error),
        stack: stack.slice(0, 6000)
      }), {
        status: 500,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store"
        }
      });
    }
  }
};
