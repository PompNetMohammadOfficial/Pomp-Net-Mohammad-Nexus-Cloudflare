import { connect } from "cloudflare:sockets";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    return new Response(JSON.stringify({
      ok: true,
      runtime: "nahan-compat-fetch-ok",
      socketsImport: typeof connect === "function",
      d1BindingPresent: Boolean(env && env.IOT_DB),
      path: url.pathname
    }), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  }
};
