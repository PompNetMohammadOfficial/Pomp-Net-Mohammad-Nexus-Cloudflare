import nahanWorker from "./_worker.js";
import pompSceneBase64 from "./pompnet-scene-data.js";

const POMP_SCENE_BYTES = Uint8Array.from(atob(pompSceneBase64), ch => ch.charCodeAt(0));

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

    if (request.method === "GET" && path === "/pomp-login-scene.webp") {
      return new Response(POMP_SCENE_BYTES, { headers: {
        "content-type": "image/webp",
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff"
      }});
    }

    if (request.method === "GET" && path === "/health") {
      let d1Reachable = false;
      let trafficTableReady = false;
      let detail = "";
      try {
        if (!env?.IOT_DB) throw new Error("IOT_DB binding is missing");
        const row = await env.IOT_DB.prepare("SELECT 1 AS ok").first();
        d1Reachable = Number(row?.ok) === 1;
        const table = await env.IOT_DB.prepare("SELECT COUNT(*) AS row_count FROM traffic_usage").first();
        trafficTableReady = Number.isFinite(Number(table?.row_count));
      } catch (error) {
        detail = String(error?.message || error).slice(0, 300);
      }
      const handlerReady = typeof nahanWorker?.fetch === "function";
      const ok = d1Reachable && trafficTableReady && handlerReady;
      return json({
        ok,
        service: "POMP NET MOHAMMAD",
        status: ok ? "ready" : "degraded",
        runtime: "nahan-static-import",
        nahanHandlerReady: handlerReady,
        d1: { configured: Boolean(env?.IOT_DB), reachable: d1Reachable },
        trafficUsage: { tableReady: trafficTableReady },
        adminSecretConfigured: Boolean(env?.POMP_ADMIN_KEY),
        ...(detail ? { error: detail } : {})
      }, ok ? 200 : 503);
    }

    try {
      if (!nahanWorker || typeof nahanWorker.fetch !== "function") {
        return json({ ok: false, service: "POMP NET MOHAMMAD", error: "Nahan fetch handler unavailable" }, 500);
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
