// Merge puzzle sets, build the live page and the server's word lists.
const fs = require("fs"), path = require("path");
const SITE = path.join(__dirname, "../site");   // live site source
process.chdir(__dirname);
const kids = require("./puzzles-kids24.json"), extra = require("./puzzles2.json");
const cap = s => s[0].toUpperCase() + s.slice(1);
const list = ws => ws.length > 1 ? ws.slice(0, -1).join(", ") + " and " + ws.at(-1) : ws[0];
for (const p of extra) { const ws = p.words.filter(w => !w.s).map(w => w.w.toLowerCase()); p.reveal = `All ${p.about}: ${list(ws)}.`; delete p.about; }
// Day 1 stays "Down on the farm"; the rest are mixed in a fixed shuffled order so similar themes don't bunch up.
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rest = [...kids.slice(1), ...extra], R = rng(2027);
for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
const all = [kids[0], ...rest];
for (const p of all) if (Array.isArray(p.bonus)) p.bonus = p.bonus.join(" ");   // the page expects a space-separated string
fs.writeFileSync("puzzles-all.json", JSON.stringify(all));
const tpl = fs.readFileSync("template.html", "utf8");
const live = tpl.replace("/*DATA*/", () => JSON.stringify(all));
fs.writeFileSync("preview.html", live);                                     // artifact preview (TEST on)
fs.writeFileSync(path.join(SITE, "public/index.html"), live.replace("const TEST = true;", "const TEST = false;"));
fs.writeFileSync(path.join(SITE, "functions/_puzzles.js"), "export default " + JSON.stringify(all.map(p => ({ words: p.words.map(w => w.w) }))) + ";\n");
console.log("puzzles", all.length, all.slice(0, 8).map(p => p.clue).join(" | "));
