import { connect } from "cloudflare:sockets";
import pompSceneBase64 from "../nahan/pompnet-scene-data.js";

console.error("POMP_COMBINED_IMPORT_MODULE_EVALUATED_V1", typeof connect, typeof pompSceneBase64, pompSceneBase64?.length);

export default {
  async fetch(request) {
    console.error("POMP_COMBINED_IMPORT_FETCH_ENTERED_V1");
    try {
      const url = new URL(request.url);
      if (url.pathname === "/health") {
        return Response.json({
          ok: true,
          probe: "combined-sockets-and-scene-import-v1",
          socketsImport: typeof connect,
          sceneType: typeof pompSceneBase64,
          sceneLength: typeof pompSceneBase64 === "string" ? pompSceneBase64.length : -1
        }, { headers: { "cache-control": "no-store" } });
      }
      if (url.pathname === "/asset") {
        const bytes = Uint8Array.from(atob(pompSceneBase64), ch => ch.charCodeAt(0));
        return new Response(bytes, { headers: { "content-type": "image/webp", "cache-control": "no-store" } });
      }
      return new Response("not found", { status: 404 });
    } catch (error) {
      console.error("POMP_COMBINED_IMPORT_PROBE_ERROR_V1", error?.stack || String(error));
      return Response.json({ ok: false, error: String(error?.message || error) }, { status: 500 });
    }
  }
};
