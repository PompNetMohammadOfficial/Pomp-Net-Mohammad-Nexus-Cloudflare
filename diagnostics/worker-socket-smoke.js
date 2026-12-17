import { connect } from "cloudflare:sockets";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    return new Response(JSON.stringify({
      ok: true,
      runtime: "module-fetch-with-sockets",
      path: url.pathname,
      d1BindingPresent: Boolean(env?.IOT_DB),
      socketImport: typeof connect === "function"
    }), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  }
};
