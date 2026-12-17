import nahanWorker from "../nahan/_worker.js";

// Keep the upstream Nahan response untouched; convert uncaught handler exceptions
// into an observable JSON response instead of Cloudflare's opaque 1101 page.
export default {
  async fetch(request, env, ctx) {
    try {
      return await nahanWorker.fetch(request, env, ctx);
    } catch (error) {
      console.error("POMP_NAHAN_HANDLER_EXCEPTION", error?.stack || error);
      return new Response(JSON.stringify({
        ok: false,
        service: "POMP NET MOHAMMAD",
        error: String(error?.message || error),
        stack: String(error?.stack || "").slice(0, 4000)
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
