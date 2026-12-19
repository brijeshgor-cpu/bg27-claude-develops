// BG27 feedback: the landing page's form posts here; messages are kept in KV (key fb:{time}:{id}).
// Private list: /admin?key=ADMIN_KEY (Worker secret). The weekly summary reads KV through Cloudflare's API.
const ORIGINS = new Set(["https://brijeshgor-cpu.github.io", "http://localhost:8788"]);
const LIMIT = 5; // messages per person per hour
const cors = (o) => ({ "Access-Control-Allow-Origin": ORIGINS.has(o) ? o : "https://brijeshgor-cpu.github.io", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" });
const json = (b, s, h = {}) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...h } });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n);
async function hash(s) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join(""); }
const okKey = (env, k) => env.ADMIN_KEY && k && k.length === env.ADMIN_KEY.length && k === env.ADMIN_KEY;

async function list(env) {
  const out = []; let cursor;
  do { const r = await env.FB.list({ prefix: "fb:", cursor }); cursor = r.list_complete ? null : r.cursor;
    const vals = await Promise.all(r.keys.map((k) => env.FB.get(k.name, "json"))); r.keys.forEach((k, i) => vals[i] && out.push({ key: k.name, ...vals[i] })); } while (cursor);
  return out.sort((a, b) => b.at - a.at);
}

function adminPage(items, key, app) {
  const apps = [...new Set(items.map((x) => x.app))].sort(), shown = app ? items.filter((x) => x.app === app) : items, unread = items.filter((x) => !x.read).length;
  const stars = (n) => n ? "★".repeat(n) + "☆".repeat(5 - n) : "";
  const k = encodeURIComponent(key);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>BG27 feedback</title>
<style>*{box-sizing:border-box;margin:0}body{font:15px/1.5 Inter,system-ui,sans-serif;background:#0d0b14;color:#f4f1f7;padding:24px 16px}main{max-width:760px;margin:0 auto}h1{font-size:26px;margin-bottom:4px}.s{color:rgba(244,241,247,.65);margin-bottom:18px}
.f{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px}.f a{padding:7px 13px;border-radius:999px;background:rgba(255,255,255,.08);color:inherit;text-decoration:none;font-size:13.5px;font-weight:600}.f a.on{background:#ffd34d;color:#241a00}
.m{padding:16px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);margin-bottom:12px}.m.new{border-color:rgba(255,211,77,.6)}.h{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13px;color:rgba(244,241,247,.65);margin-bottom:8px}
.h b{color:#f4f1f7;font-size:14px}.st{color:#ffd34d;letter-spacing:1px}.t{white-space:pre-wrap;word-wrap:break-word}.c{margin-top:8px;font-size:13.5px;color:rgba(244,241,247,.75)}button{margin-left:auto;border:0;border-radius:999px;padding:6px 12px;font-weight:700;background:#ffd34d;color:#241a00;cursor:pointer}</style></head>
<body><main><h1>BG27 feedback</h1><p class="s">${items.length} message${items.length === 1 ? "" : "s"} · ${unread} unread</p>
<div class="f"><a href="?key=${k}" class="${app ? "" : "on"}">All</a>${apps.map((a) => `<a href="?key=${k}&app=${encodeURIComponent(a)}" class="${a === app ? "on" : ""}">${esc(a)} (${items.filter((x) => x.app === a).length})</a>`).join("")}</div>
${shown.map((x) => `<div class="m${x.read ? "" : " new"}"><div class="h"><b>${esc(x.app)}</b><span class="st">${stars(x.rating)}</span><span>${new Date(x.at).toLocaleString("en-GB", { timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short" })}</span>${x.read ? "" : `<button data-k="${esc(x.key)}">Mark read</button>`}</div>
<div class="t">${esc(x.msg)}</div>${x.name || x.email ? `<div class="c">${esc(x.name)}${x.name && x.email ? " · " : ""}${x.email ? `<a style="color:#ffd34d" href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ""}</div>` : ""}</div>`).join("") || '<p class="s">No feedback yet.</p>'}
</main><script>document.addEventListener("click",async(e)=>{const b=e.target.closest("button[data-k]");if(!b)return;b.disabled=true;const r=await fetch("/api/read?key=${k}",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:b.dataset.k})});if(r.ok){b.closest(".m").classList.remove("new");b.remove();}else b.disabled=false;});</script></body></html>`;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), o = req.headers.get("Origin") || "";
    if (url.pathname === "/api/feedback") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(o) });
      if (req.method !== "POST") return json({ error: "POST only" }, 405, cors(o));
      if (o && !ORIGINS.has(o)) return json({ error: "Not allowed" }, 403, cors(o));
      let b; try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400, cors(o)); }
      if (b.website) return json({ ok: true }, 200, cors(o)); // hidden trap field: bots fill it, people don't see it
      const msg = clean(b.msg, 2000), app = clean(b.app, 60) || "General", name = clean(b.name, 60), email = clean(b.email, 120), rating = Math.max(0, Math.min(5, parseInt(b.rating) || 0));
      if (msg.length < 3) return json({ error: "Please write a little more." }, 400, cors(o));
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "That email address doesn't look right." }, 400, cors(o));
      const who = await hash((req.headers.get("CF-Connecting-IP") || "") + (env.ADMIN_KEY || "")), rk = `rl:${who}:${Math.floor(Date.now() / 36e5)}`;
      const n = parseInt(await env.FB.get(rk)) || 0;
      if (n >= LIMIT) return json({ error: "Thanks! You've sent a lot this hour, please try again later." }, 429, cors(o));
      await env.FB.put(rk, String(n + 1), { expirationTtl: 3700 });
      const at = Date.now(), id = crypto.randomUUID().slice(0, 8);
      await env.FB.put(`fb:${new Date(at).toISOString()}:${id}`, JSON.stringify({ at, app, rating, msg, name, email, read: false, ua: clean(req.headers.get("User-Agent"), 160), country: req.cf?.country || "" }));
      return json({ ok: true }, 200, cors(o));
    }
    if (url.pathname === "/admin") {
      if (!okKey(env, url.searchParams.get("key"))) return new Response("Not found", { status: 404 });
      return new Response(adminPage(await list(env), url.searchParams.get("key"), url.searchParams.get("app") || ""), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
    }
    if (url.pathname === "/api/read" && req.method === "POST") {
      if (!okKey(env, url.searchParams.get("key"))) return new Response("Not found", { status: 404 });
      const { key } = await req.json().catch(() => ({})); if (!/^fb:/.test(key || "")) return json({ error: "Bad key" }, 400);
      const v = await env.FB.get(key, "json"); if (!v) return json({ error: "Gone" }, 404);
      v.read = true; await env.FB.put(key, JSON.stringify(v)); return json({ ok: true }, 200);
    }
    return new Response("BG27 feedback service", { headers: { "Content-Type": "text/plain" } });
  },
};
