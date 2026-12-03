// Builds BG27 WordFlow puzzles: 6x8 grid, every letter used once, spangram touches opposite edges.
const fs = require("fs");
const W = 6, H = 8, N = W * H;
const THEMES_OLD = [
  ["Down on the farm", "FARMANIMALS", "HORSE SHEEP GOAT DUCK CHICKEN DONKEY GOOSE LAMB PIGLET TURKEY"],
  ["Big and wild", "ZOOANIMALS", "LION TIGER ZEBRA GIRAFFE MONKEY PANDA ELEPHANT HIPPO RHINO CAMEL"],
  ["Five a day", "FRUITBOWL", "APPLE BANANA GRAPES ORANGE MANGO CHERRY LEMON PEAR PEACH MELON KIWI STRAWBERRY PINEAPPLE"],
  ["Back to school", "SCHOOLBAG", "PENCIL RULER CRAYON BOOK LUNCHBOX GLUE PAPER SCISSORS BOTTLE"],
  ["Paint box", "COLOURS", "ORANGE YELLOW GREEN BLUE PURPLE PINK BLACK WHITE BROWN SILVER GOLD"],
  ["Under the sea", "SEACREATURES", "SHARK WHALE CRAB OCTOPUS DOLPHIN JELLYFISH STARFISH SEAL TURTLE SQUID"],
  ["Let's go outside", "PLAYGROUND", "SWINGS SLIDE SEESAW SANDPIT ZIPLINE TUNNEL BENCH ROUNDABOUT MONKEYBARS CLIMBINGFRAME"],
  ["Catch!", "BALLGAMES", "FOOTBALL TENNIS CRICKET RUGBY NETBALL HOCKEY GOLF BASKETBALL"],
  ["Pizza night", "TOPPINGS", "CHEESE HAM PINEAPPLE MUSHROOM PEPPERONI OLIVES TOMATO ONION SWEETCORN"],
  ["Ice cream van", "FLAVOURS", "VANILLA CHOCOLATE STRAWBERRY MINT MANGO COOKIE CARAMEL BANANA LEMON"],
  ["Look outside", "WEATHER", "SUNNY RAINY WINDY SNOWY CLOUDY FOGGY STORMY FROSTY HAIL RAINBOW THUNDER LIGHTNING"],
  ["Get dressed", "CLOTHES", "SHIRT SOCKS JUMPER JEANS SHORTS DRESS COAT SKIRT HOODIE SCARF TRAINERS GLOVES TROUSERS"],
  ["Head to toe", "BODYPARTS", "HEAD HAND KNEE ELBOW NOSE MOUTH FOOT TOES ANKLE CHIN SHOULDER TUMMY FINGER"],
  ["Vroom vroom", "TRANSPORT", "TRAIN PLANE BOAT BIKE TRUCK TRACTOR SCOOTER ROCKET TAXI HELICOPTER"],
  ["Time for bed", "BEDTIME", "PILLOW BLANKET TEDDY PYJAMAS STORY SLIPPERS LAMP DREAMS TOOTHBRUSH"],
  ["Out of this world", "PLANETS", "EARTH MARS VENUS SATURN JUPITER NEPTUNE MERCURY"],
  ["Furry friends", "PETSHOP", "HAMSTER RABBIT PUPPY KITTEN GOLDFISH PARROT GUINEAPIG TORTOISE MOUSE"],
  ["Making music", "INSTRUMENTS", "DRUMS PIANO GUITAR VIOLIN FLUTE TRUMPET RECORDER HARP TUBA CELLO"],
  ["Once upon a time", "FAIRYTALE", "CASTLE DRAGON PRINCESS KNIGHT WIZARD GIANT UNICORN TROLL WITCH"],
  ["In the garden", "MINIBEASTS", "SPIDER BEETLE LADYBIRD SNAIL WORM BUTTERFLY SLUG CATERPILLAR MOTH"],
  ["In the kitchen", "KITCHEN", "SPOON FORK KNIFE PLATE BOWL OVEN FRIDGE KETTLE TOASTER SINK FREEZER MICROWAVE"],
  ["Make a wish", "BIRTHDAY", "CAKE CANDLES PRESENTS BALLOONS GAMES CARDS SWEETS MUSIC PARTY"],
  ["Press start", "VIDEOGAMES", "CONSOLE LEVEL CONTROLLER BOSS SCORE PLAYER COINS LIVES HEADSET"],
  ["Seaside fun", "BEACHDAY", "SAND BUCKET SPADE SHELLS WAVES SUNCREAM TOWEL SANDCASTLE ICECREAM SEAGULL"],
];

const THEMES = require('./themes2.json');
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const nb = i => { const r = Math.floor(i / W), c = i % W, o = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < H && cc >= 0 && cc < W) o.push(rr * W + cc); } return o; };
const NB = Array.from({ length: N }, (_, i) => nb(i));
// Diagonal crossing key: a diagonal between a and b crosses the other diagonal of the same 2x2 square.
function crossKey(a, b) { const ra = Math.floor(a / W), ca = a % W, rb = Math.floor(b / W), cb = b % W; if (ra === rb || ca === cb) return null; const r = Math.min(ra, rb), c = Math.min(ca, cb); return r * W + c; }

function shuffle(a, R) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function pickWords(pool, target, R) {
  // Random subset of pool with total length == target, 5..7 words.
  const words = pool.split(" ").filter(w => w.length >= 4);
  for (let t = 0; t < 20000; t++) {
    const s = shuffle(words.slice(), R), out = []; let sum = 0;
    for (const w of s) { if (sum + w.length <= target) { out.push(w); sum += w.length; } if (sum === target) break; }
    if (sum === target && out.length >= 5 && out.length <= 9) return out;
  }
  return null;
}

function regionsOk(empty, lens) {
  // every connected empty region must be a subset-sum of remaining lengths (weak but useful check)
  const seen = new Set(), sizes = [];
  for (const s of empty) { if (seen.has(s)) continue; let n = 0; const st = [s]; seen.add(s); while (st.length) { const x = st.pop(); n++; for (const y of NB[x]) if (empty.has(y) && !seen.has(y)) { seen.add(y); st.push(y); } } sizes.push(n); }
  const sums = new Set([0]); for (const l of lens) for (const v of [...sums]) sums.add(v + l);
  return sizes.every(z => sums.has(z) && z >= Math.min(...lens));
}

function tryBuild(span, words, R) {
  const grid = Array(N).fill(null), cross = new Set(), placed = [];
  const empty = new Set([...Array(N).keys()]);
  // 1) spangram
  const horiz = span.length >= 6 && (span.length < 8 || R() < 0.6);
  let sp = null;
  for (let t = 0; t < 400 && !sp; t++) {
    let start;
    if (horiz) start = Math.floor(R() * H) * W + (R() < .5 ? 0 : W - 1);
    else start = (R() < .5 ? 0 : H - 1) * W + Math.floor(R() * W);
    const path = [start], used = new Set([start]), cx = new Set();
    const ok = () => { const rs = path.map(i => Math.floor(i / W)), cs = path.map(i => i % W); return horiz ? Math.min(...cs) === 0 && Math.max(...cs) === W - 1 : Math.min(...rs) === 0 && Math.max(...rs) === H - 1; };
    const dfs = () => {
      if (path.length === span.length) return ok();
      const last = path[path.length - 1];
      for (const n of shuffle(NB[last].slice(), R)) {
        if (used.has(n)) continue; const k = crossKey(last, n); if (k !== null && cx.has(k)) continue;
        path.push(n); used.add(n); if (k !== null) cx.add(k);
        if (dfs()) return true;
        path.pop(); used.delete(n); if (k !== null) cx.delete(k);
      }
      return false;
    };
    let budget = 0; const inner = dfs;
    if (inner()) { const rest = new Set([...empty].filter(x => !used.has(x))); if (regionsOk(rest, words.map(w => w.length))) { sp = { path: path.slice(), cx }; } }
  }
  if (!sp) return null;
  sp.path.forEach((c, i) => { grid[c] = span[i]; empty.delete(c); }); sp.cx.forEach(k => cross.add(k));
  placed.push({ w: span, path: sp.path, span: true });
  // 2) theme words by backtracking
  let steps = 0;
  const solve = rem => {
    if (!rem.length) return true;
    if (++steps > 20000) return false;
    // most-constrained empty cell
    let best = null, bd = 9;
    for (const c of empty) { const d = NB[c].filter(n => empty.has(n)).length; if (d < bd) { bd = d; best = c; } }
    if (bd === 0) return false;
    for (const wi of shuffle([...rem.keys()], R)) {
      const w = rem[wi]; const others = rem.filter((_, j) => j !== wi);
      for (const rev of shuffle([false, true], R)) {
        const word = rev ? [...w].reverse().join("") : w;
        const path = [best], used = new Set([best]), cx = [];
        empty.delete(best);
        const dfs = () => {
          if (path.length === word.length) return regionsOk(empty, others.map(x => x.length)) && (others.length === 0 ? empty.size === 0 : true);
          const last = path[path.length - 1];
          for (const n of shuffle(NB[last].slice(), R)) {
            if (!empty.has(n)) continue; const k = crossKey(last, n); if (k !== null && cross.has(k)) continue;
            path.push(n); empty.delete(n); if (k !== null) { cross.add(k); cx.push(k); }
            if (dfs()) return true;
            path.pop(); empty.add(n); if (k !== null) { cross.delete(k); cx.pop(); }
          }
          return false;
        };
        let found = false;
        for (let attempt = 0; attempt < 1 && !found; attempt++) found = dfs();
        if (found) {
          const p = rev ? path.slice().reverse() : path.slice();
          p.forEach((c, i) => grid[c] = w[i]);
          placed.push({ w, path: p });
          if (solve(others)) return true;
          placed.pop(); p.forEach(c => { grid[c] = null; empty.add(c); }); cx.forEach(k => cross.delete(k));
        } else { empty.add(best); }
        if (steps > 20000) return false;
      }
    }
    return false;
  };
  if (!solve(words.slice())) return null;
  return { grid: grid.join(""), placed };
}

// count paths of a word in the grid (letters may be reused from any word, no cell twice)
function countPaths(grid, word, limit = 5) {
  const sets = new Set();
  const dfs = (i, k, used) => {
    if (sets.size >= limit) return;
    if (k === word.length - 1) { sets.add([...used].sort((a, b) => a - b).join()); return; }
    for (const j of NB[i]) if (!used.has(j) && grid[j] === word[k + 1]) { used.add(j); dfs(j, k + 1, used); used.delete(j); }
  };
  for (let i = 0; i < N; i++) if (grid[i] === word[0]) dfs(i, 0, new Set([i]));
  return sets.size;
}

// dictionary for bonus words
const wl = new Set();
for (const f of ["english-words-10", "english-words-20", "english-words-35", "english-words-40", "english-words-50", "british-words-10", "british-words-20", "british-words-35", "british-words-40", "british-words-50"])
  for (const w of require("wordlist-english/" + f + ".json")) if (/^[a-z]{4,12}$/.test(w)) wl.add(w.toUpperCase());
const BAD = new Set("ARSE ARSES ANAL ANUS BALLS BASTARD BITCH BOLLOCKS BONER BOOB BOOBS BUGGER BUTT CLIT COCK COCKS CRAP CUNT DAMN DICK DICKS DILDO DYKE FAGS FART FUCK HELL HOMO HORNY JIZZ KILL KILLS NAZI NIPS NUDE ORGY PENIS PISS PORN PUBE PUBES RAPE RAPES RAPED RAPIST SEMEN SEXY SHAG SHIT SLAG SLUT SLUTS SPERM SUCK TITS TITTY TURD TWAT VAGINA WANK WANKER WHORE WHORES DRUG DRUGS BOOZE GUNS STAB DEAD DEATH NAKED".split(" "));
for (const w of BAD) wl.delete(w);
const prefixes = new Set(); for (const w of wl) for (let i = 1; i <= w.length; i++) prefixes.add(w.slice(0, i));
function allWords(grid) {
  const out = new Set();
  const dfs = (i, s, used) => {
    if (!prefixes.has(s)) return; if (s.length >= 4 && wl.has(s)) out.add(s);
    for (const j of NB[i]) if (!used.has(j)) { used.add(j); dfs(j, s + grid[j], used); used.delete(j); }
  };
  for (let i = 0; i < N; i++) dfs(i, grid[i], new Set([i]));
  return out;
}

const out = [];
THEMES.forEach(([clue, span, pool, about], ti) => {
  let res = null, bestBad = 99, seed = 5000 + ti * 97;
  for (let t = 0; t < 300 && bestBad > 0; t++) {
    const R = rng(seed + t * 7919);
    const words = pickWords(pool, N - span.length, R); if (!words) { console.error("no subset", span); break; }
    const r = tryBuild(span, words, R);
    if (!r) continue;
    const bad = r.placed.reduce((a, p) => a + (countPaths(r.grid, p.w, 2) === 1 ? 0 : (p.span ? 5 : 1)), 0);
    if (bad < bestBad) { bestBad = bad; res = r; }
  }
  if (!res) { console.error("FAILED", span); return; }
  const themeSet = new Set(res.placed.map(p => p.w));
  const bonus = [...allWords(res.grid)].filter(w => !themeSet.has(w)).sort();
  out.push({ clue, about, grid: res.grid, words: res.placed.map(p => ({ w: p.w, p: p.path, s: p.span ? 1 : 0 })), bonus });
  console.error("ok", span, "dups", bestBad, res.placed.map(p => p.w).join(","), "bonus", bonus.length);
});
fs.writeFileSync(__dirname + "/puzzles2.json", JSON.stringify(out));
for (const p of out) { console.log(p.clue); for (let r = 0; r < H; r++) console.log("  " + p.grid.slice(r * W, r * W + W).split("").join(" ")); }
