// POMP NET MOHAMMAD runtime isolation wrapper.
// Liveness is answered before importing the large upstream Nahan module.
// The diagnostic route explicitly tests module loading and reports exceptions.
let nahanWorkerPromise;

async function loadNahanWorker() {
  if (!nahanWorkerPromise) {
    nahanWorkerPromise = import("../nahan/_worker.js").then((module) => {
      if (!module?.default || typeof module.default.fetch !== "function") {
        throw new Error("Nahan module loaded without a default fetch handler");
      }
      return module.default;
    }).catch((error) => {
      nahanWorkerPromise = undefined;
      throw error;
    });
  }
  return nahanWorkerPromise;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.endsWith("/") && url.pathname.length > 1 ? url.pathname.slice(0, -1) : url.pathname;

    // This route deliberately has no dependency on Nahan, D1, or module state.
    if (request.method === "GET" && path === "/health") {
      return json({
        ok: true,
        service: "POMP NET MOHAMMAD",
        status: "live",
        runtime: "isolated-entrypoint"
      });
    }

    // Use this endpoint to expose import-time failures without masking them as 1101.
    if (request.method === "GET" && path === "/__diag/nahan-import") {
      try {
        await loadNahanWorker();
        return json({ ok: true, service: "POMP NET MOHAMMAD", nahanModule: "loaded" });
      } catch (error) {
        const stack = String(error?.stack || error || "");
        console.error("POMP_NAHAN_IMPORT_FAILED", stack);
        return json({
          ok: false,
          service: "POMP NET MOHAMMAD",
          phase: "nahan-module-import",
          error: String(error?.message || error),
          stack: stack.slice(0, 6000)
        }, 500);
      }
    }

    try {
      const worker = await loadNahanWorker();
      return await worker.fetch(request, env, ctx);
    } catch (error) {
      const stack = String(error?.stack || error || "");
      console.error("POMP_NAHAN_REQUEST_FAILED", stack);
      return json({
        ok: false,
        service: "POMP NET MOHAMMAD",
        phase: "nahan-request",
        error: String(error?.message || error),
        stack: stack.slice(0, 6000)
      }, 500);
    }
  }
};
