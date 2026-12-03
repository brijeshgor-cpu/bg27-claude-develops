// BG27 WordFlow: one Worker that serves the page and the leaderboard API (deployed as Pages _worker.js).
import HTML from "../public/index.html";
import { onRequestGet as board } from "../functions/api/board.js";
import { onRequestPost as score } from "../functions/api/score.js";
export default {
  async fetch(request, env) {
    const url = new URL(request.url), ctx = { request, env };
    if (url.pathname === "/api/board" && request.method === "GET") return board(ctx);
    if (url.pathname === "/api/score" && request.method === "POST") return score(ctx);
    if (url.pathname.startsWith("/api/")) return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: { "content-type": "application/json" } });
    if (url.pathname === "/" || url.pathname === "/index.html")
      return new Response(HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
    return Response.redirect(url.origin + "/", 302);
  }
};
