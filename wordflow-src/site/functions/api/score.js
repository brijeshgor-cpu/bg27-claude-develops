import { board, json, utcDay, puzzleFor, sortEntries, scoreOf } from "../_lib.js";
const BAD = /(fuck|shit|cunt|bitch|bastard|wank|twat|dick|cock|pussy|slut|whore|nigg|fag|rape|porn|penis|vagina|arse|piss|nazi)/i;
const rand = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch { return json({ error: "Bad request" }, 400); }
  const day = Number(b.day), today = utcDay();
  if (!Number.isInteger(day) || day < today - 1 || day > today) return json({ error: "Only today's puzzle goes on the leaderboard." }, 400);
  const name = String(b.name || "").trim().replace(/\s+/g, " ");
  if (!/^[\p{L}\p{N} _.'-]{2,16}$/u.test(name)) return json({ error: "Nicknames are 2 to 16 letters or numbers." }, 400);
  if (BAD.test(name.replace(/[^a-z]/gi, ""))) return json({ error: "Please pick a different nickname." }, 400);
  const P = puzzleFor(day), themes = new Set(P.words), words = [...new Set((Array.isArray(b.words) ? b.words : []).map(String))];
  if (words.some(w => !themes.has(w))) return json({ error: "Score not recognised." }, 400);
  const f = words.length, n = P.words.length, ms = Math.round(Number(b.ms)), h = Math.max(0, Math.min(99, Math.floor(Number(b.h) || 0)));
  if (!Number.isFinite(ms) || ms < 1000 * f || ms > 864e5) return json({ error: "Score not recognised." }, 400);
  const q = f < n;   // anything short of all the words was a give-up
  const sp = words.includes(P.words[0]), sf = words[0] === P.words[0];   // P.words[0] is the spangram; words come in the order found
  const s = scoreOf({ f, n, sp, sf, h, q });
  const id = name.toLowerCase();
  // Nickname ownership: the first device to post a nickname gets a key; others can't post under it.
  const owner = await env.WF.get("nick:" + id);
  let key = String(b.key || "");
  if (owner && owner !== key) return json({ error: "That nickname is taken. Try another." }, 409);
  if (!owner) { key = rand(); await env.WF.put("nick:" + id, key); }
  const sk = `s:${day}:${id}`, prev = await env.WF.get(sk, "json");
  let entry = prev;
  if (!prev) { entry = { name, f, n, s, h, q, t: Date.now() }; await env.WF.put(sk, JSON.stringify(entry), { metadata: entry }); }
  let list = await board(env, day);
  if (!list.some(e => e.name.toLowerCase() === id)) list = sortEntries([...list, entry]);
  const me = list.find(e => e.name.toLowerCase() === id) || entry;
  const rank = 1 + list.filter(e => e.s > me.s || (e.s === me.s && (e.h || 0) < (me.h || 0))).length;
  return json({ ok: true, already: !!prev, name: me.name, key: owner ? undefined : key, f: me.f, s: me.s, rank, of: list.length, entries: list.slice(0, 200) });
}
