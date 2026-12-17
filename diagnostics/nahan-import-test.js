import nahanWorker from "../nahan/_worker.js";

export default {
  async fetch(request, env, ctx) {
    try {
      const result = await nahanWorker.fetch(request, env, ctx);
      const body = await result.clone().text();
      return new Response(JSON.stringify({
        ok: true,
        delegatedStatus: result.status,
        contentType: result.headers.get("content-type"),
        body: body.slice(0, 2500)
      }), {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
      });
    } catch (error) {
      console.error("POMP_NAHAN_IMPORT_DIAGNOSTIC_FAILED", error?.stack || error);
      return new Response(JSON.stringify({
        ok: false,
        error: String(error?.message || error),
        stack: String(error?.stack || "").slice(0, 5000)
      }), {
        status: 500,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
      });
    }
  }
};
