// Shared by the API: which puzzle is on which day, and the theme words of each, for checking scores.
import PUZZLES from "./_puzzles.js";
export const LAUNCH = Date.UTC(2026, 11, 4) / 864e5;   // public launch: puzzle #1 on Fri 4 Dec 2026
export const utcDay = () => Math.floor(Date.now() / 864e5);
export const puzzleFor = day => PUZZLES[((day - LAUNCH) % PUZZLES.length + PUZZLES.length) % PUZZLES.length];
export const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
// Score (time doesn't count): theme word +100, spangram +200, spangram first +100,
// completed +300, completed with no hints +200, each hint -100. Never below 0.
export function scoreOf({ f, n, sp, sf, h, q }) {
  const done = f >= n && !q;
  return Math.max(0, 100 * (f - (sp ? 1 : 0)) + (sp ? 200 : 0) + (sf ? 100 : 0) + (done ? 300 : 0) + (done && !h ? 200 : 0) - 100 * h);
}
const pts = e => typeof e.s === "number" ? e.s : scoreOf({ f: e.f, n: e.n, sp: e.f >= e.n, sf: false, h: e.h || 0, q: e.q });
export const sortEntries = list => list.map(e => ({ ...e, s: pts(e) })).sort((a, b) => b.s - a.s || (a.h || 0) - (b.h || 0) || b.f - a.f || (a.t || 0) - (b.t || 0));
export async function board(env, day) {
  const out = []; let cursor;
  do {
    const page = await env.WF.list({ prefix: `s:${day}:`, cursor, limit: 1000 });
    for (const k of page.keys) if (k.metadata) out.push(k.metadata);
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return sortEntries(out);
}
