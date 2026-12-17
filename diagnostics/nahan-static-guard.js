import nahanWorker from "../nahan/_worker.js";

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
    const path = url.pathname.endsWith("/") && url.pathname.length > 1
      ? url.pathname.slice(0, -1)
      : url.pathname;

    if (request.method === "GET" && path === "/health") {
      return json({
        ok: true,
        service: "POMP NET MOHAMMAD",
        status: "live",
        runtime: "static-nahan-import"
      });
    }

    try {
      if (!nahanWorker || typeof nahanWorker.fetch !== "function") {
        return json({ ok: false, error: "Nahan fetch handler unavailable" }, 500);
      }
      return await nahanWorker.fetch(request, env, ctx);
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
