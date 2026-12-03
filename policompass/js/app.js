/* Policompass app: vanilla JS, hash router. Built by M3. */
(() => {
  const Q = window.PC_QUESTIONS, IDEO = window.PC_IDEOLOGIES, FAM = window.PC_FAMILIES;
  const FIG = window.PC_FIGURES, CTRY = [...window.PC_COUNTRIES, ...(window.PC_COUNTRIES_EXTRA || [])], STANCES = window.PC_STANCES;
  const PARTY = window.PC_PARTIES || [], PAST = window.PC_PAST_PARTIES || [], HIST = window.PC_HISTORY || [], WIKI = window.PC_WIKI || {};
  const SIMPLE = window.PC_SIMPLE || [], GLOSS = window.PC_GLOSSARY || {};
  const TOPICS = window.PC_TOPICS || [], RELIGIONS = window.PC_RELIGIONS || [], CONFLICTS = window.PC_CONFLICTS || {};
  // Test modes: the full test is 3 rounds of 50; the quick test is one round of 30.
  const MODES = { full: { round: 50, rounds: 3 }, quick: { round: 30, rounds: 1 } };
  let ROUND = 50, ROUNDS = 3, TEST_LEN = 150;
  const setMode = (m) => { const M = MODES[m] || MODES.full; ROUND = M.round; ROUNDS = M.rounds; TEST_LEN = M.round * M.rounds; };
  const AXES = [
    { k: "e", name: "Economy", neg: "Collective", pos: "Market", cn: "#E5484D", cp: "#3E63DD", q: "Who should own and direct economic life: the community or the market?" },
    { k: "a", name: "Authority", neg: "Liberty", pos: "Authority", cn: "#30A46C", cp: "#8E4EC6", q: "How much power should the state hold over speech, policing, surveillance and emergencies?" },
    { k: "s", name: "Ethics", neg: "Progressive", pos: "Traditional", cn: "#0091FF", cp: "#E79D13", q: "Should moral and cultural norms evolve, or be conserved?" },
    { k: "w", name: "Sovereignty", neg: "Globalist", pos: "Nationalist", cn: "#12A594", cp: "#F76B15", q: "Should decisions sit with the nation, or with international institutions and humanity at large?" },
    { k: "g", name: "Geopolitics", neg: "Western", pos: "Multipolar", cn: "#5B5BD6", cp: "#D13415", q: "Do you back the US-led Western order or a multipolar world led by China, Russia and the Global South? The centre is neutrality." },
  ];
  const SECTIONS = { econ: { name: "Economy", color: "#3E63DD" }, ethics: { name: "Ethics", color: "#E79D13" }, world: { name: "World view", color: "#12A594" } };
  const LIKERT = ["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"];
  const app = document.getElementById("app");
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const initials = (n) => n.replace(/\(.*?\)/g, "").split(/[\s-]+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const mix = (c1, c2, t) => {
    const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const a = p(c1), b = p(c2);
    return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("");
  };
  const posColor = (pos) => mix("#E5484D", "#3E63DD", (pos[0] + 100) / 200);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  /* ───── Theme ───── */
  const themeBtn = $("#theme");
  const curTheme = () => document.documentElement.dataset.theme;
  const paintThemeBtn = () => { if (themeBtn) { themeBtn.textContent = curTheme() === "dark" ? "☀" : "☾"; themeBtn.title = curTheme() === "dark" ? "Light mode" : "Dark mode"; } };
  if (themeBtn) themeBtn.onclick = () => { const t = curTheme() === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem("pc_theme", t); } catch {} paintThemeBtn(); };
  paintThemeBtn();

  /* ───── Images: flags (flagcdn / Wikimedia Commons) and portraits / logos (Wikipedia) ───── */
  const iso = (flag) => {
    if (!flag) return null;
    if (/\u{E0073}\u{E0063}/u.test(flag)) return "gb-sct";
    const cps = [...flag].map((c) => c.codePointAt(0)).filter((c) => c >= 0x1f1e6 && c <= 0x1f1ff);
    return cps.length === 2 ? String.fromCharCode(...cps.map((c) => c - 0x1f1e6 + 97)) : null;
  };
  const flagSrc = (f) => {
    if (!f) return null;
    if (/\.svg$/i.test(f)) return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=160`;
    const c = /^[a-z-]{2,6}$/.test(f) ? f : iso(f);
    return c ? `https://flagcdn.com/w160/${c}.png` : null;
  };
  const IMGOK = `onload="this.classList.add('ok')" onerror="this.remove()"`;
  const flagImg = (f, cls = "flag") => { const s = flagSrc(f); return s ? `<img class="${cls}" src="${s}" alt="" loading="lazy" ${IMGOK}>` : ""; };
  const IMG_KEY = "pc_img_v1";
  const imgCache = store.get(IMG_KEY, {});
  const pending = new Set(), failed = new Set();
  let imgTimer = null;
  function hydrate() {
    document.querySelectorAll("img[data-wiki]:not([src])").forEach((img) => {
      const t = img.dataset.wiki;
      if (t in imgCache) { if (imgCache[t]) img.src = imgCache[t]; else img.remove(); }
      else if (!failed.has(t)) pending.add(t);
    });
    if (pending.size && !imgTimer) imgTimer = setTimeout(fetchImgs, 20);
  }
  async function fetchImgs() {
    imgTimer = null;
    const titles = [...pending]; pending.clear();
    for (let i = 0; i < titles.length; i += 50) {
      const chunk = titles.slice(i, i + 50);
      try {
        const u = "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&prop=pageimages&piprop=thumbnail&pithumbsize=240&pilicense=any&redirects=1&titles=" + encodeURIComponent(chunk.join("|"));
        const q = (await (await fetch(u)).json()).query || {};
        const fwd = {}; [...(q.normalized || []), ...(q.redirects || [])].forEach((n) => (fwd[n.from] = n.to));
        const src = {}; (q.pages || []).forEach((p) => (src[p.title] = p.thumbnail ? p.thumbnail.source : ""));
        chunk.forEach((t) => { let k = t, g = 0; while (fwd[k] && g++ < 4) k = fwd[k]; imgCache[t] = src[k] || ""; });
      } catch { chunk.forEach((t) => failed.add(t)); }
    }
    store.set(IMG_KEY, imgCache);
    hydrate();
  }
  new MutationObserver(hydrate).observe(app, { childList: true, subtree: true });

  /* ───── Entities: every thing you can be matched or compared with ───── */
  const COUNTRY_BY_FLAG = Object.fromEntries(CTRY.map((c) => [c.flag, c.name]));
  const countryOf = (flag) => COUNTRY_BY_FLAG[flag] || (iso(flag) === "gb-sct" ? "Scotland" : "");
  const ENT = {
    f: FIG.map((x, i) => ({ ...x, kind: "fig", tok: "f." + i, sub: x.role })),
    p: PARTY.map((x, i) => { const c = x.country || countryOf(x.flag); return { ...x, kind: "party", tok: "p." + i, sub: c, role: c }; }),
    q: PAST.map((x, i) => ({ ...x, kind: "party", tok: "q." + i, sub: `${x.country} · ${x.years}`, role: x.country })),
    c: CTRY.map((x, i) => ({ ...x, kind: "ctry", tok: "c." + i, sub: x.system })),
    h: HIST.map((x, i) => ({ ...x, kind: "hist", tok: "h." + i, sub: `${x.years} · ${x.system}` })),
    i: IDEO.map((x) => ({ ...x, kind: "ideo", tok: "i." + x.id, sub: x.tagline })),
  };
  Object.values(ENT).flat().forEach((x) => { const c = CONFLICTS[`${x.tok.split(".")[0]}:${x.name}`]; if (c) x.conf = c; });
  const KIND_NAME = { fig: "Figure", party: "Party", ctry: "Country", hist: "Historical state", ideo: "Ideology", you: "You", friend: "Friend" };

  /* Question order. The bank is bigger than one test: each test draws 50 questions per round from that round's pool
     (keeping the economy / ethics / world balance), always includes the conflict questions, and shuffles the order.
     seed 0 = the original fixed order, kept for tests that were already in progress. */
  const tierOf = (i) => (Q[i].r !== undefined ? Q[i].r : Math.floor(i / 50));
  const QUOTA = [0, 1, 2].map((r) => { const c = { econ: 0, ethics: 0, world: 0 }; Q.forEach((q, i) => { if (i < 150 && Math.floor(i / 50) === r) c[q.s]++; }); return c; });
  const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shuffle = (arr, rand) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  function buildOrder(seed, mode) {
    const quick = mode === "quick", order = [], rand = seed ? rng(seed) : quick ? rng(1) : null;
    for (let r = 0; r < (quick ? 1 : 3); r++) {
      const by = { econ: [], ethics: [], world: [] };
      if (!rand) Q.forEach((q, i) => { if (i < 150 && Math.floor(i / 50) === r) by[q.s].push(i); });
      else for (const sec of Object.keys(by)) {
        const pool = Q.map((q, i) => i).filter((i) => tierOf(i) === r && Q[i].s === sec);
        const pinned = pool.filter((i) => Q[i].type === "side"), rest = shuffle(pool.filter((i) => Q[i].type !== "side"), rand);
        by[sec] = shuffle([...pinned, ...rest.slice(0, (quick ? 10 : QUOTA[r][sec]) - pinned.length)], rand);
      }
      const keys = rand ? shuffle(["econ", "ethics", "world"], rand) : ["econ", "ethics", "world"]; let k = 0;
      while (keys.some((x) => by[x].length)) { const x = keys[k++ % 3]; if (by[x].length) order.push(by[x].shift()); }
    }
    return order;
  }
  const newSeed = () => 1 + Math.floor(Math.random() * 2147483646);

  /* ───── State ───── */
  let S = store.get("pc_state", null);
  if (S && Array.isArray(S.ans) && S.ans.length < Q.length && S.ans.length === TEST_LEN) { S.ans = [...S.ans, ...Array(Q.length - S.ans.length).fill(null)]; S.seed = S.seed || 0; }
  if (!S || !Array.isArray(S.ans) || S.ans.length !== Q.length) S = { ans: Array(Q.length).fill(null), pos: 0, done: 0, seed: newSeed() };
  if (S.seed === undefined) S.seed = S.pos ? 0 : newSeed();
  if (!S.mode) S.mode = "full";
  setMode(S.mode);
  let ORDER = buildOrder(S.seed, S.mode);
  const save = () => store.set("pc_state", S);
  const answeredCount = () => S.ans.filter((v) => v !== null).length;
  const resetAll = (mode = S.mode) => { S = { ans: Array(Q.length).fill(null), pos: 0, done: 0, seed: newSeed(), mode }; setMode(mode); ORDER = buildOrder(S.seed, mode); save(); };

  /* ───── Scoring ───── */
  function compute(ans) {
    const num = {}, den = {}, W = {};
    AXES.forEach((a) => { num[a.k] = 0; den[a.k] = 0; W[a.k] = 0; });
    ans.forEach((v, i) => {
      if (v === null || v === "skip") return;
      for (const [k, w] of Object.entries(Q[i].fx)) { num[k] += v * w; den[k] += 2 * Math.abs(w); W[k] += Math.abs(w); }
    });
    const scores = {}, margin = {};
    AXES.forEach((a) => {
      scores[a.k] = den[a.k] ? Math.round((100 * num[a.k]) / den[a.k]) : 0;
      margin[a.k] = W[a.k] ? clamp(Math.round(62 / Math.sqrt(W[a.k])), 4, 60) : 60;
    });
    const avgM = AXES.reduce((t, a) => t + margin[a.k], 0) / AXES.length;
    const precision = clamp(Math.round(100 - avgM * 1.6), 5, 99);
    const stances = STANCES.map((st) => {
      let n = 0, d = 0;
      st.items.forEach(([i, sg]) => { const v = ans[i]; if (v !== null && v !== "skip" && v !== undefined) { n += v * sg; d += 2; } });
      return { ...st, val: d ? n / d : null };
    });
    return { scores, margin, precision, stances, vec: AXES.map((a) => scores[a.k]) };
  }
  // Raw averages compress toward the centre; stretch slightly before comparing with archetypes.
  const stretch = (v) => v.map((x) => Math.round(clamp(Math.sign(x) * Math.pow(Math.abs(x) / 100, 0.8) * 100, -100, 100)));
  const dist = (a, b) => Math.sqrt(a.reduce((t, x, i) => t + (x - b[i]) ** 2, 0));
  const matchPct = (d) => Math.round(100 * Math.exp(-d / 110));
  const nearestTo = (list, p, n = 5) => list.map((x) => ({ x, d: dist(p, x.pos) })).sort((a, b) => a.d - b.d).slice(0, n).map((r) => ({ ...r, pct: matchPct(r.d) }));
  /* Extras: five general stance sliders + religion, saved on this device only (never in share links). */
  const getEx = () => store.get("pc_extra", null);
  const topicsOf = (pos) => TOPICS.map((t) => Math.round(clamp(t.w.reduce((a, w, i) => a + w * pos[i], 0) * 1.25, -100, 100)));
  const relName = (id) => (RELIGIONS.find((r) => r[0] === id) || [])[2] || "";
  function conflictFor(x, ex = getEx()) {
    const rel = ex && ex.rel;
    if (!x.conf || !rel || rel === "skip") return null;
    if (x.conf[rel]) return { rel, why: x.conf[rel] };
    if (x.conf.all && rel !== "none") return { rel, why: x.conf.all };
    return null;
  }
  const TOPIC_W = 0.6, CONFLICT_D = 60;
  function myDist(P, x, ex = getEx()) {
    let sq = P.reduce((t, v, i) => t + (v - x.pos[i]) ** 2, 0), n = 5;
    if (ex && Array.isArray(ex.t)) { const tv = topicsOf(x.pos); ex.t.forEach((v, i) => { if (v !== null && v !== undefined) { sq += TOPIC_W * (v - tv[i]) ** 2; n += TOPIC_W; } }); }
    return Math.sqrt((sq / n) * 5) + (conflictFor(x, ex) ? CONFLICT_D : 0);
  }
  // Your own matches: axes + stance sliders + religion conflicts.
  const nearestMe = (list, P, n = 5) => { const ex = getEx(); return list.map((x) => ({ x, d: myDist(P, x, ex), conf: conflictFor(x, ex) })).sort((a, b) => a.d - b.d).slice(0, n).map((r) => ({ ...r, pct: matchPct(r.d) })); };
  const confTag = (c) => (c ? `<span class="warn" title="${esc(c.why)}">⚠ Hostile to ${esc(relName(c.rel))}</span>` : "");
  const PREC_LABEL = (p) => (p < 60 ? "Rough read" : p < 75 ? "Sharpening" : p < 85 ? "Focused" : "High definition");

  /* Result codes: 7 characters (shown as XXX-XXXX) that contain the result itself, so no server is needed.
     Packs the five scores (in steps of 2) and rounds completed (1-3), then scrambles the number so codes look random.
     Alphabet skips I, L, O and U so codes are easy to read out; when typed, I/L count as 1 and O as 0.
     Older 12-character links still work. */
  const ALPHA = "0123456789ABCDEFGHJKMNPQRSTVWXYZ", CODE_N = 7, CODE_M = 32n ** 7n;
  const MIX_A = 0x5DEECE66Dn % CODE_M | 1n, MIX_B = 0x2F1B3A9C7n % CODE_M;
  const modInv = (a, m) => { let [r0, r1, s0, s1] = [a, m, 1n, 0n]; while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; } return ((s0 % m) + m) % m; };
  const MIX_AI = modInv(MIX_A, CODE_M);
  const PREC_BY_DONE = [0, 72, 84, 92];
  function encode(r, done = S.done) {
    let v = BigInt(clamp(done || 1, 1, 3) - 1);
    r.vec.forEach((x) => (v = v * 101n + BigInt(Math.round((clamp(x, -100, 100) + 100) / 2))));
    let y = (v * MIX_A + MIX_B) % CODE_M, out = "";
    for (let i = 0; i < CODE_N; i++) { out = ALPHA[Number(y % 32n)] + out; y /= 32n; }
    return out;
  }
  const fmtCode = (c) => (c.length === CODE_N ? `${c.slice(0, 3)}-${c.slice(3)}` : c);
  const cleanCode = (t) => String(t || "").toUpperCase().replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
  function decodeShort(code) {
    const c = cleanCode(code);
    if (c.length !== CODE_N || [...c].some((ch) => !ALPHA.includes(ch))) return null;
    let y = 0n; for (const ch of c) y = y * 32n + BigInt(ALPHA.indexOf(ch));
    let v = (((y - MIX_B) % CODE_M + CODE_M) * MIX_AI) % CODE_M;
    const vec = []; for (let i = 0; i < 5; i++) { vec.unshift(Number(v % 101n) * 2 - 100); v /= 101n; }
    if (v > 2n) return null;
    const done = Number(v) + 1, precision = PREC_BY_DONE[done];
    const scores = {}, margin = {}; AXES.forEach((a, i) => { scores[a.k] = vec[i]; margin[a.k] = Math.round((100 - precision) / 1.6); });
    return { vec, scores, margin, precision, stances: [], shared: true, done };
  }
  function decodeLong(code) {
    const [c, d] = String(code || "").split("-");
    if (!c || c.length !== 12) return null;
    const vals = []; for (let i = 0; i < 12; i += 2) vals.push(parseInt(c.slice(i, i + 2), 36));
    if (vals.some(isNaN)) return null;
    const vec = vals.slice(0, 5).map((v) => clamp(v - 100, -100, 100));
    const scores = {}, margin = {}; AXES.forEach((a, i) => { scores[a.k] = vec[i]; margin[a.k] = Math.round((100 - vals[5]) / 1.6); });
    return { vec, scores, margin, precision: clamp(vals[5], 5, 99), stances: [], shared: true, done: +d || 0 };
  }
  const decode = (code) => (/^[0-9a-z]{12}(-\d+)?$/i.test(String(code || "")) ? decodeLong(code) : decodeShort(code));
  // Accepts a code (with or without the dash) or a full link; returns the canonical code or null.
  const codeFromText = (t) => {
    const s = String(t || "").trim(), link = s.match(/#\/r\/([0-9a-z-]+)/i), raw = link ? link[1] : s;
    if (/^[0-9a-z]{12}(-\d+)?$/i.test(raw)) return raw.toLowerCase();
    return decodeShort(raw) ? cleanCode(raw) : null;
  };

  /* Resolve a compare token: me | r.<code> | f.3 | p.2 | c.1 | h.4 | i.<id> */
  function resolve(tok) {
    if (!tok) return null;
    if (tok === "me") { const v = store.get("pc_last", null); return v ? { name: "You", kind: "you", pos: stretch(v), tok } : null; }
    if (tok.startsWith("r.")) { const r = decode(tok.slice(2)); return r ? { name: "Your friend", kind: "friend", pos: stretch(r.vec), tok } : null; }
    const [k, id] = tok.split(".");
    if (k === "i") return ENT.i.find((x) => x.id === id) || null;
    return (ENT[k] || [])[+id] || null;
  }

  /* ───── Components ───── */
  function avatar(o, size = "") {
    const c = o.color || posColor(o.pos);
    if (o.kind === "you" || o.kind === "friend") return `<span class="av you ${size}"><b>${o.kind === "you" ? "YOU" : "★"}</b></span>`;
    if (o.kind === "ctry" || o.kind === "hist") { const s = flagSrc(o.flag); return `<span class="av flagav ${size}" style="--c:${c}"><b>${esc(initials(o.name))}</b>${s ? `<img src="${s}" alt="" loading="lazy" ${IMGOK}>` : ""}</span>`; }
    if (o.kind === "ideo") return `<span class="av ideo ${size}" style="--c:${c}"><b>${esc(initials(o.name))}</b></span>`;
    const title = o.kind === "party" ? o.wiki : WIKI[o.name] || o.name;
    return `<span class="av ${o.kind} ${size}" style="--c:${c}"><b>${esc(o.kind === "party" ? o.short : initials(o.name))}</b>${o.noLogo ? "" : `<img data-wiki="${esc(title)}" alt="" ${IMGOK}>`}${o.flag ? flagImg(o.flag, "badge") : ""}</span>`;
  }
  const eraTag = (o) => (o.era ? `<span class="era ${o.era}">${o.era === "past" ? "Historical" : "Current"}</span>` : "");
  function matchRow(r, link = true) {
    const o = r.x;
    const inner = `${avatar(o)}<div class="mt"><div class="nm">${esc(o.name)} ${o.kind === "fig" || o.tok.startsWith("q.") ? eraTag(o) : ""}</div><div class="rl">${esc(o.sub || "")}</div>${confTag(r.conf)}</div><div class="pct"><b>${r.pct}%</b><span class="meter"><i style="width:${r.pct}%"></i></span></div>`;
    return link ? `<a class="match" href="#/compare/me/${o.tok}" title="Compare with ${esc(o.name)}">${inner}</a>` : `<div class="match">${inner}</div>`;
  }
  function personCard(r) {
    const o = r.x;
    return `<a class="pcard" href="#/compare/me/${o.tok}">${avatar(o, "lg")}<div class="pn">${esc(o.name)}</div><div class="pr">${esc(o.sub || "")}</div>${confTag(r.conf)}<div class="pp">${r.pct}%<small>match</small></div></a>`;
  }

  function bipolar(ax, val, m) {
    const l = Math.round((100 - val) / 2), r = 100 - l;
    return `<div class="bip">
      <div class="bip-h"><span>${ax.neg}</span><b>${ax.name}</b><span>${ax.pos}</span></div>
      <div class="bip-t"><i class="l" style="width:${l}%;background:${ax.cn}"><em>${l}%</em></i><i class="r" style="width:${r}%;background:${ax.cp}"><em>${r}%</em></i>
        ${m !== undefined ? `<span class="band" style="left:${clamp((val + 100) / 2 - m / 2, 0, 100)}%;width:${Math.min(m, 100)}%"></span>` : ""}</div>
      ${m !== undefined ? `<div class="bip-f">${Math.abs(val) < 8 ? "Balanced" : (Math.abs(val) > 45 ? "Strongly " : "Leans ") + (val < 0 ? ax.neg : ax.pos).toLowerCase()} · ±${m}</div>` : ""}
    </div>`;
  }
  function ring(p) {
    const C = 2 * Math.PI * 30;
    return `<svg class="ring" viewBox="0 0 72 72"><circle cx="36" cy="36" r="30" class="ring-bg"/><circle cx="36" cy="36" r="30" class="ring-fg" stroke-dasharray="${(C * p) / 100} ${C}" transform="rotate(-90 36 36)"/><text x="36" y="41" text-anchor="middle">${p}</text></svg>`;
  }

  /* Ideological fingerprint: pentagon where each vertex = distance toward the "+" pole */
  function fingerprint(vec, color, compare, compareColor) {
    const cx = 200, cy = 200, R = 140;
    const pt = (i, r) => { const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]; };
    const poly = (v) => v.map((x, i) => pt(i, R * (0.12 + 0.88 * (x + 100) / 200)).join(",")).join(" ");
    let g = "";
    [0.25, 0.5, 0.75, 1].forEach((f) => (g += `<polygon class="fp-grid${f === 0.5 ? " mid" : ""}" points="${[0, 1, 2, 3, 4].map((i) => pt(i, R * f).join(",")).join(" ")}"/>`));
    AXES.forEach((a, i) => {
      const [x, y] = pt(i, R), [lx, ly] = pt(i, R + 30);
      g += `<line class="fp-grid" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`;
      g += `<text x="${lx}" y="${ly - 5}" text-anchor="middle" class="fp-l" fill="${a.cp}">${a.pos}</text><text x="${lx}" y="${ly + 10}" text-anchor="middle" class="fp-s">vs ${a.neg.toLowerCase()}</text>`;
    });
    if (compare) g += `<polygon points="${poly(compare)}" fill="${compareColor || "none"}" fill-opacity=".14" stroke="${compareColor || "currentColor"}" stroke-dasharray="${compareColor ? "0" : "5 4"}" stroke-width="2.5" class="${compareColor ? "" : "fp-cmp"}"/>`;
    g += `<polygon points="${poly(vec)}" fill="${color}" fill-opacity=".2" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`;
    vec.forEach((x, i) => { const [px, py] = pt(i, R * (0.12 + 0.88 * (x + 100) / 200)); g += `<circle cx="${px}" cy="${py}" r="4.5" fill="${color}"/>`; });
    return `<svg class="fp" viewBox="-30 -10 460 430">${g}</svg>`;
  }

  /* 2D plane with selectable axes */
  function plane(id, opts) {
    const { xa = 0, ya = 1, you, items = [], size = 600 } = opts;
    const X = AXES[xa], Y = AXES[ya], P = 40, W = size - P * 2;
    const sx = (v) => P + ((v + 100) / 200) * W, sy = (v) => P + ((100 - v) / 200) * W;
    let g = `<rect class="pl-bg" width="${size}" height="${size}" rx="14"/>`;
    [[mix(X.cn, Y.cp, .5), P, P], [mix(X.cp, Y.cp, .5), P + W / 2, P], [mix(X.cn, Y.cn, .5), P, P + W / 2], [mix(X.cp, Y.cn, .5), P + W / 2, P + W / 2]]
      .forEach(([c, x, y]) => (g += `<rect x="${x}" y="${y}" width="${W / 2}" height="${W / 2}" fill="${c}" fill-opacity=".13"/>`));
    for (let i = 1; i < 10; i++) { const t = P + (W * i) / 10; g += `<line class="pl-grid" x1="${t}" y1="${P}" x2="${t}" y2="${P + W}"/><line class="pl-grid" x1="${P}" y1="${t}" x2="${P + W}" y2="${t}"/>`; }
    g += `<line class="pl-axis" x1="${P + W / 2}" y1="${P}" x2="${P + W / 2}" y2="${P + W}"/><line class="pl-axis" x1="${P}" y1="${P + W / 2}" x2="${P + W}" y2="${P + W / 2}"/>`;
    const lab = (t, x, y, c, a = "middle") => `<text x="${x}" y="${y}" text-anchor="${a}" class="pl-lab" fill="${c}">${t}</text>`;
    g += lab(Y.pos, size / 2, 26, Y.cp) + lab(Y.neg, size / 2, size - 13, Y.cn) + lab(X.neg, 12, size / 2 - 8, X.cn, "start") + lab(X.pos, size - 12, size / 2 - 8, X.cp, "end");
    items.forEach((it, i) => {
      const x = sx(it.pos[xa]), y = sy(it.pos[ya]), fs = flagSrc(it.flag);
      if (it.kind === "ideo") g += `<rect class="dot" data-i="${i}" x="${x - 6}" y="${y - 6}" width="12" height="12" transform="rotate(45 ${x} ${y})" fill="${it.color}"/>`;
      else if ((it.kind === "ctry" || it.kind === "hist") && fs) g += `<image class="dot flagdot" data-i="${i}" href="${fs}" x="${x - 12}" y="${y - 8}" width="24" height="16" preserveAspectRatio="xMidYMid slice"/>`;
      else if (it.kind === "party") g += `<rect class="dot" data-i="${i}" x="${x - 6}" y="${y - 6}" width="12" height="12" rx="3" fill="${posColor(it.pos)}"/>`;
      else g += `<circle class="dot" data-i="${i}" cx="${x}" cy="${y}" r="6.5" fill="${it.kind === "hist" ? "#8B8D98" : posColor(it.pos)}"/>`;
      if (it.label) g += `<text class="pl-name" x="${x + 10}" y="${y + 4}" pointer-events="none">${esc(it.label)}</text>`;
    });
    if (you) {
      const x = sx(you[xa]), y = sy(you[ya]);
      g += `<circle cx="${x}" cy="${y}" r="26" class="pl-you-halo pulse"/><circle cx="${x}" cy="${y}" r="11" class="pl-you"/>`;
      g += `<text x="${x}" y="${y - 18}" text-anchor="middle" class="pl-you-t">YOU</text>`;
    }
    return `<svg class="plane" id="${id}" viewBox="0 0 ${size} ${size}">${g}</svg>`;
  }
  const tip = $("#tip");
  function bindPlane(id, items) {
    const svg = document.getElementById(id); if (!svg) return;
    svg.querySelectorAll(".dot").forEach((d) => {
      const it = items[+d.dataset.i];
      const show = (e) => {
        tip.innerHTML = `<div class="tip-h">${avatar(it, "sm")}<div><b>${esc(it.name)}</b><span>${esc(KIND_NAME[it.kind] || "")}${it.sub ? " · " + esc(it.sub) : ""}</span></div></div>${it.blurb || it.note ? `<small>${esc(it.blurb || it.note)}</small>` : ""}<small class="tip-a">Click to compare with you →</small>`;
        tip.classList.add("on");
        const x = e.clientX ?? e.touches?.[0]?.clientX, y = e.clientY ?? e.touches?.[0]?.clientY;
        tip.style.left = Math.min(x + 14, innerWidth - 300) + "px"; tip.style.top = Math.min(y + 14, innerHeight - 160) + "px";
      };
      d.addEventListener("mousemove", show);
      d.addEventListener("mouseleave", () => tip.classList.remove("on"));
      d.addEventListener("click", (e) => { if (matchMedia("(hover:hover)").matches && it.tok) location.hash = `#/compare/me/${it.tok}`; else show(e); });
    });
  }
  document.addEventListener("scroll", () => tip.classList.remove("on"), { passive: true });
  const axisSelect = (id, sel) => `<select id="${id}" aria-label="${id.endsWith("x") ? "Horizontal" : "Vertical"} axis">${AXES.map((a, i) => `<option value="${i}" ${i === sel ? "selected" : ""}>${id.endsWith("x") ? "↔" : "↕"} ${a.name}</option>`).join("")}</select>`;
  function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }
  const lastName = (n) => n.split(" ").slice(-1)[0];

  /* ───── Ideal government ───── */
  function idealGov(p) {
    const [e, a, s, w, g] = p;
    const system = a < -60 ? (e < 0 ? "federation of self-governing communes" : "minimal 'night-watchman' state") : a < -20 ? "decentralised direct democracy" : a < 20 ? "parliamentary republic" : a < 55 ? "presidential republic with a strong executive" : s > 60 ? "religious-authoritarian state" : "one-party state";
    const econ = e < -60 ? "socialist" : e < -20 ? "social-democratic" : e < 20 ? "mixed-economy" : e < 60 ? "free-market" : "laissez-faire";
    const pre = s < -45 ? "secular " : s > 55 && a <= 55 ? "traditionalist " : w > 60 ? "nationalist " : w < -55 ? "federalist " : "";
    const name = cap(`${pre}${econ} ${system}`);
    const tax = Math.round(clamp(42 - e * 0.38, 0, 85));
    const rows = [
      ["Political system", a < -60 ? "No central state: power sits with local assemblies and voluntary associations." : a < -20 ? "Frequent referendums, strong local government and tight limits on state power." : a < 20 ? "Elected parliament, independent courts, free press and checks and balances." : a < 55 ? "An elected but powerful leader, firm policing and wide emergency powers." : "Power concentrated in one party or ruler, with limited opposition."],
      ["Economy", e < -60 ? "Major industry publicly or worker owned, with economic planning." : e < -20 ? "Markets with a large welfare state, strong unions and public services." : e < 20 ? "A balance of private enterprise and public provision." : e < 60 ? "Low taxes, light regulation and private enterprise first, with a basic safety net." : "Near-total free markets: privatised services and minimal taxation."],
      ["Society", s < -40 ? "Socially progressive: equal rights, secular institutions and individual lifestyle freedom." : s < -10 ? "Socially liberal with room for tradition." : s < 25 ? "Pluralist and moderate on cultural questions." : s < 60 ? "Socially conservative: family, faith and national culture are promoted." : "Traditional and religious values written into law."],
      ["Sovereignty", w < -50 ? "Deep integration into supranational unions, with open borders as a goal." : w < -15 ? "An active member of international institutions and trade agreements." : w < 20 ? "Pragmatic cooperation while keeping national control." : w < 55 ? "Sovereignty first: firm borders and selective treaties." : "A self-reliant nation-state: tight borders and economic nationalism."],
      ["Foreign policy", g < -50 ? "A core member of a Western alliance such as NATO." : g < -15 ? "A Western-leaning partner that keeps its own voice." : g < 15 ? "Non-aligned: trade with all blocs, take no sides." : g < 50 ? "Balancing toward a multipolar order (BRICS, SCO)." : "Aligned with the Russia–China axis against Western dominance."],
    ];
    const ds = (a + s) / 2;
    const dials = [
      ["Top income tax", `≈${tax}%`, tax / 85],
      ["Healthcare", e < -30 ? "Single-payer, free at use" : e < 20 ? "Universal, mixed public/private" : e < 60 ? "Mostly private + safety net" : "Private market", clamp((40 - e) / 140, 0, 1)],
      ["Immigration", w < -40 ? "Open and generous" : w < 0 ? "Managed, fairly open" : w < 40 ? "Selective, skills-based" : "Very restrictive", clamp((w + 100) / 200, 0, 1)],
      ["Free speech", a < -40 ? "Near-absolute" : a < 0 ? "Broad protections" : a < 40 ? "Limits on hate speech" : "State-controlled media", clamp((100 - a) / 200, 0, 1)],
      ["Religion & state", s < -40 ? "Strictly secular" : s < 20 ? "Neutral, free religion" : s < 60 ? "Majority faith recognised" : "Religious law in legislation", clamp((s + 100) / 200, 0, 1)],
      ["Drugs", ds < -40 ? "Legalise and regulate" : ds < 0 ? "Decriminalise" : ds < 40 ? "Prohibition with treatment" : "Harsh penalties", clamp((ds + 100) / 200, 0, 1)],
      ["Death penalty", ds > 30 ? "Retained" : "Abolished", ds > 30 ? 0.85 : 0.15],
      ["Military", g < -40 ? "Strong, alliance-based" : Math.abs(g) <= 40 ? (w > 30 ? "Armed neutrality" : "Modest, diplomacy first") : "Built to counter the West", clamp((Math.abs(g) + Math.max(w, 0)) / 160, 0, 1)],
    ];
    const like = nearestTo([...ENT.c, ...ENT.h], p, 3);
    return { name, rows, dials, like };
  }
  function govBlock(p, compact) {
    const G = idealGov(p);
    return `<div class="gov">
      <div class="gov-name"><span class="eyebrow">Ideal government</span><h3>${esc(G.name)}</h3>
        <p class="muted">Closest real examples: ${G.like.map((r) => `<span class="inl">${flagImg(r.x.flag, "fl-s")}${esc(r.x.name)}</span>`).join(", ")}</p></div>
      ${compact ? "" : `<dl class="gov-rows">${G.rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`}
      <div class="dials">${G.dials.map(([k, v, f]) => `<div class="dial"><span>${k}</span><b>${v}</b><i><u style="width:${Math.round(f * 100)}%"></u></i></div>`).join("")}</div>
    </div>`;
  }

  /* ───── Comparative analysis ───── */
  function analysis(A, B) {
    const rows = AXES.map((ax, i) => ({ ax, a: A.pos[i], b: B.pos[i], gap: Math.abs(A.pos[i] - B.pos[i]) }));
    const agree = Math.round(100 - rows.reduce((t, x) => t + x.gap, 0) / rows.length / 2);
    const verdict = agree >= 85 ? ["Political twins", "You would vote the same way almost every time."] : agree >= 72 ? ["Natural allies", "Same camp, with a few family arguments."] : agree >= 58 ? ["Could work together", "A workable coalition if you stick to common ground."] : agree >= 45 ? ["Uneasy coalition", "You would agree on some things and clash on most."] : ["Opposite camps", "You see the political world very differently."];
    const lean = (v, ax) => (Math.abs(v) < 10 ? "balanced" : (Math.abs(v) > 50 ? "strongly " : "leaning ") + (v < 0 ? ax.neg : ax.pos).toLowerCase());
    const by = [...rows].sort((x, y) => x.gap - y.gap);
    const you = A.kind === "you", isA = you ? "are" : "is", mapA = you ? "map" : "maps";
    const text = [];
    const same = by.filter((x) => x.gap < 30 && Math.abs(x.a) >= 15 && Math.abs(x.b) >= 15 && Math.sign(x.a) === Math.sign(x.b));
    if (same.length) text.push(`<b>Common ground:</b> ${same.map((x) => `${x.ax.name.toLowerCase()} (both ${(x.a < 0 ? x.ax.neg : x.ax.pos).toLowerCase()})`).join(", ")}.`);
    else text.push(`<b>Closest axis:</b> ${by[0].ax.name.toLowerCase()}, only ${by[0].gap} points apart.`);
    const big = by[by.length - 1];
    if (big.gap >= 25) text.push(`<b>Biggest divide:</b> ${big.ax.name.toLowerCase()}. ${esc(A.name)} ${isA} ${lean(big.a, big.ax)} while ${esc(B.name)} is ${lean(big.b, big.ax)}, a gap of ${big.gap} points.`);
    const opp = rows.filter((x) => x.gap >= 40 && Math.sign(x.a) !== Math.sign(x.b) && Math.abs(x.a) > 15 && Math.abs(x.b) > 15 && x !== big);
    if (opp.length) text.push(`<b>Also on opposite sides:</b> ${opp.map((x) => x.ax.name.toLowerCase()).join(" and ")}.`);
    const ia = nearestTo(ENT.i, A.pos, 1)[0].x, ib = nearestTo(ENT.i, B.pos, 1)[0].x;
    text.push(ia === ib ? `<b>Same ideology family:</b> both map closest to <a href="#/learn/${ia.id}">${esc(ia.name)}</a>.` : `<b>Ideologies:</b> ${esc(A.name)} ${mapA} to <a href="#/learn/${ia.id}">${esc(ia.name)}</a>; ${esc(B.name)} maps to <a href="#/learn/${ib.id}">${esc(ib.name)}</a>.`);
    const mid = A.pos.map((v, i) => (v + B.pos[i]) / 2);
    const bridge = nearestTo([...ENT.f, ...ENT.p].filter((x) => x.name !== A.name && x.name !== B.name), mid, 3);
    const ex = getEx();
    [[A, B], [B, A]].forEach(([me, o]) => { if (me.kind !== "you") return; const c = conflictFor(o, ex); if (c) text.unshift(`<b>Religion:</b> ${esc(o.name)} has a record of hostility to ${esc(relName(c.rel))}. ${esc(c.why)}`); });
    return { rows, agree, verdict, text, bridge, ia, ib };
  }

  /* ───── Extras: general stances + religion ───── */
  const LEVELS = ["Strongly anti", "Anti", "Neutral", "Pro", "Strongly pro"];
  const lvl = (v) => LEVELS[clamp(Math.round(v / 50) + 2, 0, 4)];
  function extrasBlock(ex, party, shown) {
    if (!ex) return `<section class="card sec ex-cta"><div><span class="eyebrow">Sharpen your matches</span><h3>Five quick stances and your religion</h3><p class="muted">Set where you stand on the environment, the economy, immigration, religion in public life and law and order, and tell us your religion so we can flag parties and leaders hostile to it. It takes 30 seconds and stays on this device.</p></div><a class="btn primary" href="#/extras/results">Add them</a></section>`;
    const pt = party ? topicsOf(party.pos) : null;
    const flagged = shown.filter((r) => r.conf);
    const seen = new Set();
    const uniq = flagged.filter((r) => !seen.has(r.x.tok) && seen.add(r.x.tok));
    return `<section class="card sec"><div class="sec-head"><div><span class="eyebrow">Your general stances</span><h3>Where you stand, in general</h3></div><a class="btn sm" href="#/extras/results">Edit</a></div>
      ${pt ? `<div class="legend" style="margin-bottom:14px"><span><i style="background:var(--you)"></i>You</span><span><i style="background:var(--dim)"></i>${esc(party.name)} (estimated)</span></div>` : ""}
      <div class="grid g2 ex-grid">${TOPICS.map((t, i) => { const v = ex.t[i]; return `<div class="exs"><div class="h"><span>${t.anti}</span><b>${t.name}</b><span>${t.pro}</span></div><div class="t"><span class="c"></span>${pt ? `<i class="them" style="left:${(pt[i] + 100) / 2}%"></i>` : ""}<i class="me" style="left:${(v + 100) / 2}%"></i></div><div class="v">${lvl(v)}</div></div>`; }).join("")}</div>
      <div class="ex-rel"><b>Religion:</b> ${esc((RELIGIONS.find((r) => r[0] === ex.rel) || [, "Not given"])[1])}
        ${ex.rel && ex.rel !== "skip" ? (uniq.length ? `<p class="muted small">We lowered the match for anyone with a record of hostility to ${esc(relName(ex.rel))}: ${uniq.map((r) => `<span class="inl" title="${esc(r.conf.why)}">${avatar(r.x, "xs")}${esc(r.x.name)}</span>`).join(" · ")}. Hover a name to see why.</p>` : `<p class="muted small">None of your top matches has a record of hostility to ${esc(relName(ex.rel))}.</p>`) : ""}</div>
    </section>`;
  }
  function viewExtras(back) {
    const ex = getEx() || { t: TOPICS.map(() => 0), rel: "" };
    const ret = back === "results" ? "#/results" : back ? `#/checkpoint/${encodeURIComponent(back)}` : "#/results";
    app.innerHTML = `<div class="page test">
      <span class="eyebrow">Final step · optional</span>
      <h1 style="font-size:clamp(36px,5vw,54px);margin:10px 0 8px">In general, where do you stand?</h1>
      <p class="lead" style="margin-top:0">Five big topics, pro or anti. These are added to your answers when we match you with figures, parties and countries.</p>
      <div class="card ex-form">${TOPICS.map((t, i) => `<div class="exf"><div class="h"><b>${t.name}</b><span id="lv${i}">${lvl(ex.t[i] ?? 0)}</span></div>
        <input type="range" min="-2" max="2" step="1" value="${Math.round((ex.t[i] ?? 0) / 50)}" data-i="${i}" aria-label="${t.name}"/><div class="ends"><span>${t.anti}</span><span>${t.pro}</span></div></div>`).join("")}</div>
      <div class="card ex-form"><div class="exf"><div class="h"><b>What is your religion?</b></div>
        <p class="muted small" style="margin:4px 0 12px">Used only to flag parties, leaders and states with a record of hostility toward your faith, and to lower how well they match you. Stays on this device and is never put in share links.</p>
        <div class="rel-pick">${RELIGIONS.map(([id, label]) => `<label class="chip rel ${ex.rel === id ? "on" : ""}"><input type="radio" name="rel" value="${id}" ${ex.rel === id ? "checked" : ""}/>${label}</label>`).join("")}</div></div></div>
      <div class="test-actions"><a class="linkbtn" href="${ret}">Skip for now</a><button class="btn primary" id="exsave">See my results</button></div>
    </div>`;
    app.querySelectorAll("input[type=range]").forEach((r) => (r.oninput = () => ($("#lv" + r.dataset.i).textContent = lvl(+r.value * 50))));
    app.querySelectorAll("input[name=rel]").forEach((r) => (r.onchange = () => app.querySelectorAll(".chip.rel").forEach((c) => c.classList.toggle("on", c.contains(r) && r.checked))));
    $("#exsave").onclick = () => {
      const t = [...app.querySelectorAll("input[type=range]")].map((r) => +r.value * 50);
      const rel = (app.querySelector("input[name=rel]:checked") || {}).value || "skip";
      store.set("pc_extra", { t, rel }); location.hash = ret;
    };
  }

  /* ───── Views ───── */
  function viewHome() {
    const n = answeredCount();
    const faces = ["Karl Marx", "Che Guevara", "Bernie Sanders", "Barack Obama", "Angela Merkel", "Nelson Mandela", "Javier Milei", "Donald Trump", "Charlie Kirk", "Xi Jinping", "Vladimir Putin", "Emmanuel Macron"].map((nm) => ENT.f.find((f) => f.name === nm)).filter(Boolean);
    const logos = ["p.0", "p.1", "p.5", "p.12", "p.18", "p.30", "p.41", "p.37", "p.52", "p.50", "p.15"].map(resolve).filter(Boolean);
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="hero">
        <div class="hero-copy">
          <span class="eyebrow">Five axes · 150 questions · ${FIG.length + PARTY.length + PAST.length + CTRY.length + HIST.length} matches</span>
          <h1>Find where you <em>really</em> stand.</h1>
          <p class="lead">The old political compass has two lines. Policompass measures five: economy, authority, ethics, sovereignty and geopolitics. Then it shows you the leaders, parties and countries, past and present, that think like you.</p>
          <div class="row">
            <a class="btn primary" href="#/test">${n ? (S.pos >= TEST_LEN ? "See your results" : `Resume ${S.mode === "quick" ? "quick test" : "test"} · ${S.pos}/${TEST_LEN}`) : "Start the full test"}</a>
            <a class="btn" href="#/quick">Quick test · 30 questions</a>
          </div>
          <p class="small muted">Free · no sign-up · answers stay on your device</p>
          <form class="friend home-code" id="hcode"><input class="search" name="code" placeholder="Got a friend's code? e.g. K7Q-4ZP2" aria-label="Friend's code" autocapitalize="characters"/><button class="btn sm">See their result</button></form>
        </div>
        <div class="hero-map" aria-hidden="true">
          <div class="hm-q"></div><span class="hm-l t">Authority</span><span class="hm-l b">Liberty</span><span class="hm-l l">Collective</span><span class="hm-l r">Market</span>
          ${faces.map((f) => `<span class="hm-dot" style="left:${clamp((f.pos[0] + 100) / 2, 7, 93)}%;top:${clamp((100 - f.pos[1]) / 2, 14, 88)}%">${avatar(f, "sm")}<em>${esc(lastName(f.name))}</em></span>`).join("")}
        </div>
      </section>

      <section class="strip">
        <div><b>5</b><span>independent axes</span></div><div><b>${Q.length}</b><span>questions in the bank</span></div><div><b>${FIG.length}</b><span>political figures</span></div><div><b>${PARTY.length + PAST.length}</b><span>parties, current & past</span></div><div><b>${CTRY.length + HIST.length}</b><span>countries, past & present</span></div>
      </section>

      <section class="block">
        <div class="sec-head"><h2>What you get</h2></div>
        <div class="grid g3">
          ${[
            ["Five-axis profile", "Scores on all five dimensions with confidence bands that tighten every 50 questions."],
            ["Figures with portraits", `Your closest matches among ${FIG.length} leaders and thinkers, from Marx and Thatcher to Charlie Kirk and Xi Jinping.`],
            ["Parties around the world", `See which of ${PARTY.length} parties in ${new Set(PARTY.map((p) => p.flag)).size} countries you would vote for, plus ${PAST.length} historical parties.`],
            ["Past & present countries", "Compatibility with today's governments and with historical states from the Roman Republic to the Soviet Union."],
            ["Your ideal government", "We turn your answers into a system of government: economy, rights, borders and foreign policy."],
            ["Compare & analyse", "Put yourself side by side with a friend, a leader or a country and get a point-by-point analysis."],
          ].map(([t, d], i) => `<div class="card feat"><span class="num">0${i + 1}</span><h4>${t}</h4><p>${d}</p></div>`).join("")}
        </div>
      </section>

      <section class="block">
        <div class="sec-head"><h2>The five axes</h2><a class="btn sm" href="#/about">How scoring works</a></div>
        <div class="axes-list">${AXES.map((a) => `<div class="axis-row"><span style="color:${a.cn}">${a.neg}</span><div><b>${a.name}</b><p>${a.q}</p><i style="background:linear-gradient(90deg,${a.cn},${a.cp})"></i></div><span style="color:${a.cp}">${a.pos}</span></div>`).join("")}</div>
      </section>

      <section class="block">
        <div class="sec-head"><h2>Parties from every continent</h2><a class="btn sm" href="#/parties">Browse all parties</a></div>
        <div class="logo-row">${logos.map((p) => `<a href="#/parties" class="logo-chip">${avatar(p)}<span>${esc(p.short)}</span></a>`).join("")}</div>
      </section>

      <section class="cta card">
        <h2>Ready to find out?</h2>
        <p class="muted">About 10 minutes per round of 50 questions. Stop at any checkpoint.</p>
        <a class="btn primary" href="#/test">Begin round 1</a>
      </section>
    </div></div>`;
    bindHomeCode();
  }

  function bindHomeCode() {
    const f = $("#hcode"); if (!f) return;
    f.onsubmit = (e) => { e.preventDefault(); const c = codeFromText(e.target.code.value); if (!c) return toast("That code isn't valid. Check it and try again"); location.hash = `#/r/${c}`; };
  }
  function viewTest() {
    if (S.pos >= TEST_LEN) { location.hash = "#/results"; return; }
    const qi = ORDER[S.pos], q = Q[qi], round = Math.floor(S.pos / ROUND), sec = SECTIONS[q.s];
    const side = q.type === "side", labels = side ? q.labels : LIKERT;
    const st = side ? STANCES.find((x) => x.id === q.tag) : null;
    const cur = S.ans[qi], live = compute(S.ans);
    app.innerHTML = `<div class="page test">
      <div class="prog">${[...Array(ROUNDS)].map((_, r) => `<div class="seg"><i style="width:${clamp((S.pos - r * ROUND) / ROUND, 0, 1) * 100}%"></i></div>`).join("")}</div>
      <div class="prog-meta"><span>${S.mode === "quick" ? "Quick test · 30 questions" : `Round ${round + 1} of ${ROUNDS} · ${["Foundations", "Depth", "Hard trade-offs"][round] || ""}`}</span><span>${S.pos + 1} / ${TEST_LEN}</span></div>
      <div class="qcard swap">
        <span class="chip"><i style="background:${sec.color}"></i>${sec.name}${side ? " · Geopolitics" : ""}</span>
        <h2>${withTerms(q.t)}</h2>
        <div class="gloss" id="gloss" hidden></div>
        <div class="qfoot"><div class="qn">${S.mode === "quick" ? "Results" : "Checkpoint"} in ${ROUND - (S.pos % ROUND)} question${ROUND - (S.pos % ROUND) === 1 ? "" : "s"}</div><button type="button" class="btn sm ghost" id="rephrase">Explain simply</button></div>
        <div class="qhelp" id="qhelp" hidden></div>
      </div>
      <div class="answers ${side ? "side" : ""}" ${st ? `style="--sa:${st.colA};--sb:${st.colB}"` : ""}>
        ${labels.map((l, i) => `<button class="ans a${i}${cur === i - 2 ? " sel" : ""}" data-v="${i - 2}"><span class="dot"></span><span class="al">${esc(l)}</span><kbd>${i + 1}</kbd></button>`).join("")}
      </div>
      <div class="test-actions">
        <button class="linkbtn" id="back" ${S.pos === 0 ? "disabled" : ""}>← Back</button>
        <div class="row"><button class="linkbtn" id="skip">Skip / not sure</button><button class="linkbtn dim" id="reset">Restart</button></div>
      </div>
      <div class="live" title="Live read, updates as you answer">${AXES.map((a) => `<div><div class="lt"><i style="left:${(live.scores[a.k] + 100) / 2}%;background:${live.scores[a.k] < 0 ? a.cn : a.cp}"></i></div>${a.name}</div>`).join("")}</div>
    </div>`;
    app.querySelectorAll(".ans").forEach((b) => b.addEventListener("click", () => answer(+b.dataset.v, b)));
    bindQuestionHelp(q, qi);
    $("#back").onclick = () => { if (S.pos > 0) { S.pos--; save(); viewTest(); } };
    $("#skip").onclick = () => answer("skip");
    $("#reset").onclick = () => { if (confirm("Restart the test and clear all answers?")) { resetAll(); viewTest(); } };
  }
  /* Key terms: underline glossary words in a question; click to see the definition. */
  const GLOSS_RE = Object.keys(GLOSS).length ? new RegExp("\\b(" + Object.keys(GLOSS).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\b", "gi") : null;
  const withTerms = (t) => (GLOSS_RE ? esc(t).replace(GLOSS_RE, (m) => `<button type="button" class="term" data-term="${esc(m.toLowerCase())}">${m}</button>`) : esc(t));
  function agreeMeans(q) {
    if (q.type === "side") return "";
    const parts = Object.entries(q.fx).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([k, w]) => { const ax = AXES.find((a) => a.k === k); return { ax, toward: w > 0 ? ax.pos : ax.neg, away: w > 0 ? ax.neg : ax.pos }; });
    return `<p class="small"><b>Agreeing</b> moves you toward ${parts.map((x) => `<b style="color:${x.toward === x.ax.pos ? x.ax.cp : x.ax.cn}">${x.toward}</b> (${x.ax.name.toLowerCase()})`).join(" and ")}. <b>Disagreeing</b> moves you toward ${parts.map((x) => x.away).join(" and ")}.</p>`;
  }
  function bindQuestionHelp(q, qi) {
    const box = $("#qhelp");
    const show = (html) => { box.innerHTML = html; box.hidden = false; };
    $("#rephrase").onclick = () => {
      if (!box.hidden && box.dataset.k === "simple") { box.hidden = true; return; }
      box.dataset.k = "simple";
      show(`<span class="eyebrow">In plain English</span><p class="simple">${withTerms(SIMPLE[qi] || q.t)}</p>${agreeMeans(q)}`);
      bindTerms(box);
    };
    const bindTerms = (root) => root.querySelectorAll(".term").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      const k = b.dataset.term, def = GLOSS[k];
      if (!def) return;
      app.querySelectorAll(".term.on").forEach((x) => x.classList.remove("on")); b.classList.add("on");
      const g = $("#gloss"); g.innerHTML = `<b>${esc(cap(b.textContent))}</b> ${esc(def)}`; g.hidden = false;
    }));
    bindTerms(app.querySelector(".qcard"));
  }

  let busy = false;
  function answer(v, btn) {
    if (busy) return;
    S.ans[ORDER[S.pos]] = v;
    if (btn) { app.querySelectorAll(".ans").forEach((b) => b.classList.remove("sel")); btn.classList.add("sel"); }
    busy = true;
    setTimeout(() => {
      busy = false; S.pos++;
      if (S.pos % ROUND === 0 || S.pos >= TEST_LEN) {
        S.done = Math.max(S.done, Math.ceil(S.pos / ROUND)); save();
        location.hash = S.pos >= TEST_LEN ? (getEx() ? "#/results" : "#/extras/results") : `#/checkpoint/${S.pos / ROUND}`;
      } else { save(); viewTest(); }
    }, btn ? 160 : 0);
  }
  document.addEventListener("keydown", (e) => {
    if (!location.hash.startsWith("#/test") || e.metaKey || e.ctrlKey || e.target.tagName === "INPUT") return;
    if (e.key >= "1" && e.key <= "5") { const b = app.querySelectorAll(".ans")[+e.key - 1]; if (b) b.click(); }
    else if (e.key === "Backspace" || e.key === "ArrowLeft") { e.preventDefault(); $("#back")?.click(); }
    else if (e.key.toLowerCase() === "s" || e.key === "ArrowRight") $("#skip")?.click();
  });

  /* Results (also checkpoints and shared links) */
  function viewResults(mode, arg) {
    let R, ckpt = 0;
    if (mode === "shared") { R = decode(arg); if (!R) { app.innerHTML = `<div class="page"><div class="wrap empty"><h2>Invalid share link</h2><p class="muted">That result code couldn't be read.</p><a class="btn primary" href="#/test">Take the test</a></div></div>`; return; } }
    else {
      if (answeredCount() === 0) { app.innerHTML = `<div class="page"><div class="wrap empty"><span class="eyebrow">No results yet</span><h2>You haven't started.</h2><p class="muted">Answer 50 questions to unlock your first checkpoint.</p><a class="btn primary" href="#/test">Start the test</a></div></div>`; return; }
      R = compute(S.ans); ckpt = mode === "checkpoint" ? +arg : 0;
    }
    if (mode !== "shared") store.set("pc_last", R.vec);
    const P = stretch(R.vec);
    const done = mode === "shared" ? R.done : ckpt || Math.ceil(answeredCount() / ROUND);
    const near = mode === "shared" ? nearestTo : nearestMe, ex = mode === "shared" ? null : getEx();
    const ideos = nearestTo(ENT.i, P, 3), figs = near(ENT.f, P, 8), parties = near(ENT.p, P, 6), oldParties = near(ENT.q, P, 6);
    const ctry = near(ENT.c, P, 6), hist = near(ENT.h, P, 6);
    const top = ideos[0].x, fam = FAM.find((f) => f.id === top.fam);
    const showStances = R.stances.filter((s) => s.val !== null);
    const label = ckpt ? `Checkpoint ${ckpt} of ${ROUNDS} · ${ckpt * ROUND} questions` : mode === "shared" ? "Shared result" : S.mode === "quick" ? `Quick test results · ${answeredCount()} questions` : `Full results · ${answeredCount()} questions`;
    const code = mode === "shared" ? (codeFromText(arg) || arg) : encode(R, done);
    const shareUrl = `${location.origin}${location.pathname}#/r/${code}`;
    const sentence = AXES.map((a) => { const v = R.scores[a.k]; return Math.abs(v) < 10 ? null : `${Math.abs(v) > 45 ? "strongly " : ""}${(v < 0 ? a.neg : a.pos).toLowerCase()}`; }).filter(Boolean);
    const planeItems = [...figs.map((r) => ({ ...r.x, label: lastName(r.x.name) })), ...parties.slice(0, 3).map((r) => ({ ...r.x, label: r.x.short })), { ...top, label: top.name }];
    const me = { name: mode === "shared" ? "Your friend" : "You", pos: P };
    const quick = [figs[0].x, parties[0].x, ctry[0].x, hist[0].x];
    if (mode !== "shared") {
      const H = store.get("pc_history", []), entry = { t: Date.now(), code, name: top.name, vec: R.vec, n: answeredCount(), mode: S.mode, seed: S.seed };
      if (H.length && H[H.length - 1].seed === S.seed) H[H.length - 1] = entry; else H.push(entry);
      store.set("pc_history", H.slice(-40));
    }
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="res-hero">
        <div>
          <span class="eyebrow">${label}</span>
          <h1>${esc(top.name)}</h1>
          <p class="lead"><b>${esc(top.tagline)}</b> ${sentence.length ? `${mode === "shared" ? "This profile" : "Your profile"} reads as ${sentence.slice(0, -1).join(", ")}${sentence.length > 1 ? " and " : ""}${sentence.slice(-1)}.` : "This profile sits close to the centre on every axis."}</p>
          <div class="precision">${ring(R.precision)}<div><b>${PREC_LABEL(R.precision)}</b><span class="muted">Precision ${R.precision}/100 · ${mode !== "shared" && S.mode === "quick" ? "the full test is far more precise" : ckpt && ckpt < ROUNDS ? "another round will sharpen this" : done >= ROUNDS ? "maximum depth reached" : "keep going for more accuracy"}</span></div></div>
          <div class="row">
            <button class="btn primary sm" id="share">Copy share link</button>
            ${code.length === CODE_N ? `<button class="code-pill" id="copycode" title="Copy code">${mode === "shared" ? "Code" : "Your code"} <b>${fmtCode(code)}</b></button>` : ""}
            <button class="btn sm" id="card">Save as image</button>
            ${mode === "shared" ? `<a class="btn sm" href="#/compare/me/r.${esc(arg)}">Compare with me</a><a class="btn sm" href="#/test">Take it yourself</a>` : `<a class="btn sm" href="#/history">My history</a><button class="btn sm ghost" id="retake">Retake</button>`}
          </div>
        </div>
        <div class="fp-wrap">${fingerprint(R.vec, top.color, top.pos)}<p class="cap">Solid: ${mode === "shared" ? "this result" : "you"} · dashed: ${esc(top.name)}</p></div>
      </section>

      ${mode !== "shared" && S.mode === "quick" && !ckpt ? `<div class="ckpt"><div><h3>That was the quick version</h3><p class="muted">30 questions give a rough read. The full test asks 150 across three rounds and pins you down far more precisely.</p></div><div class="row"><a class="btn primary" href="#/full">Take the full test</a></div></div>` : ""}
      ${ckpt && ckpt < ROUNDS ? `<div class="ckpt"><div><h3>Round ${ckpt} complete</h3><p class="muted">Round ${ckpt + 1} (${["", "Depth", "Hard trade-offs"][ckpt]}) asks ${ROUND} tougher questions and tightens your confidence bands.</p></div><div class="row"><a class="btn primary" href="#/test">Continue to Q${ckpt * ROUND + 1}</a><a class="btn sm ghost" href="${getEx() ? "#/results" : "#/extras/results"}">Stop here</a></div></div>` : ""}

      <section class="card sec"><div class="sec-head"><h3>Your five axes</h3><span class="chip">Shaded band = confidence</span></div>
        <div class="bars">${AXES.map((a) => bipolar(a, R.scores[a.k], R.margin[a.k])).join("")}</div></section>

      <section class="sec"><div class="sec-head"><div><span class="eyebrow">People</span><h3>Most similar political figures</h3></div><a class="btn sm" href="#/atlas">See all on the atlas</a></div>
        <div class="pgrid">${figs.map(personCard).join("")}</div>
        <p class="muted small">${esc(figs[0].x.name)}: ${esc(figs[0].x.blurb)}</p></section>

      <div class="grid g2">
        <section class="card sec"><div class="sec-head"><div><span class="eyebrow">Parties</span><h3>Parties you'd vote for</h3></div>
          <div class="tabs" id="ptab"><button class="on" data-t="now">Today</button><button data-t="past">History</button></div></div>
          <div id="plist-now">${parties.map((r) => matchRow(r)).join("")}</div><div id="plist-past" hidden>${oldParties.map((r) => matchRow(r)).join("")}</div></section>
        <section class="card sec"><div class="sec-head"><div><span class="eyebrow">Countries</span><h3>Compatible countries</h3></div>
          <div class="tabs" id="ctab"><button class="on" data-t="now">Today</button><button data-t="past">History</button></div></div>
          <div id="clist-now">${ctry.map((r) => matchRow(r)).join("")}</div><div id="clist-past" hidden>${hist.map((r) => matchRow(r)).join("")}</div></section>
      </div>

      <section class="card sec">${govBlock(P)}</section>

      ${mode === "shared" ? "" : extrasBlock(ex, parties[0] && parties[0].x, [...figs, ...parties, ...ctry, ...hist])}

      <section class="card sec"><div class="sec-head"><div><span class="eyebrow">Comparative analysis</span><h3>How ${mode === "shared" ? "this result compares" : "you compare"}</h3></div><a class="btn sm" href="#/compare">Open compare tool</a></div>
        <div class="qcmp">${quick.map((o) => { const A = analysis(me, o); return `<a class="qc" href="#/compare/${mode === "shared" ? "r." + esc(arg) : "me"}/${o.tok}">${avatar(o)}<div><div class="nm">${esc(o.name)}</div><div class="rl">${KIND_NAME[o.kind]} · ${A.verdict[0]}</div></div><b>${A.agree}%</b></a>`; }).join("")}</div>
        <form class="friend" id="friend"><input class="search" name="code" placeholder="Enter a friend's code, e.g. K7Q-4ZP2" aria-label="Friend's code" autocapitalize="characters"/><button class="btn primary sm">Compare</button></form></section>

      ${showStances.length ? `<section class="card sec"><div class="sec-head"><div><span class="eyebrow">World events</span><h3>Your geopolitical stances</h3></div><p class="muted small" style="max-width:380px;margin:0">Calculated from every question that touches each conflict.</p></div>
        <div class="grid g3">${showStances.map((s) => { const v = s.val, pct = Math.abs(v) * 50, lean = Math.abs(v) < 0.15 ? "Neutral" : `${Math.abs(v) > 0.6 ? "Strongly " : "Leans "}${v < 0 ? s.a : s.b}`;
          return `<div class="stance"><div class="h"><span style="color:${s.colA}">${s.a}</span><b>${s.title}</b><span style="color:${s.colB}">${s.b}</span></div><div class="t"><div class="c"></div><i style="${v < 0 ? `right:50%;width:${pct}%;background:${s.colA}` : `left:50%;width:${pct}%;background:${s.colB}`}"></i></div><div class="v">${lean}</div></div>`; }).join("")}</div></section>` : ""}

      <div class="grid g2">
        <section class="card sec ideo-card" style="--tc:${top.color}"><span class="eyebrow">Your ideology, explained</span>
          <h3>${esc(top.name)}</h3><p class="tag">${esc(top.tagline)}</p><p class="muted">${esc(top.desc)}</p>
          <ul class="beliefs">${top.beliefs.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
          <p class="small"><b>Key thinkers:</b> <span class="muted">${top.thinkers.map(esc).join(", ")}</span></p>
          <p class="small"><b>Critics say:</b> <span class="muted">${esc(top.critique)}</span></p>
          <p class="small"><b>Family:</b> <span class="muted">${esc(fam?.name || "")}</span> · also close: ${ideos.slice(1).map((r) => `<a href="#/learn/${r.x.id}">${esc(r.x.name)} (${r.pct}%)</a>`).join(", ")}</p>
          <a class="btn sm" href="#/learn/${top.id}">Full profile</a></section>
        <section class="card sec"><div class="sec-head"><h3>On the map</h3><div class="plane-ctrl">${axisSelect("rx", 0)}${axisSelect("ry", 1)}</div></div>
          <div id="rp-host"></div><p class="muted small">Circles are figures, rounded squares are parties, the diamond is your ideology. Click any dot to compare.</p></section>
      </div>
    </div></div>`;
    const drawRP = () => { $("#rp-host").innerHTML = plane("rp", { xa: +$("#rx").value, ya: +$("#ry").value, you: P, items: planeItems }); bindPlane("rp", planeItems); };
    $("#rx").onchange = $("#ry").onchange = drawRP; drawRP();
    const tabs = (id, a, b) => ($(id).onclick = (e) => { const t = e.target.dataset.t; if (!t) return; $(id).querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === e.target)); $(a).hidden = t !== "now"; $(b).hidden = t !== "past"; });
    tabs("#ctab", "#clist-now", "#clist-past"); tabs("#ptab", "#plist-now", "#plist-past");
    $("#card").onclick = () => (window.PC_SHARE ? window.PC_SHARE({ name: top.name, tagline: top.tagline, color: top.color, vec: R.vec, code: code.length === CODE_N ? fmtCode(code) : "", figs: figs.slice(0, 3).map((r) => [r.x.name, r.pct]), parties: parties.slice(0, 3).map((r) => [`${r.x.name} (${r.x.sub})`, r.pct]), country: ctry[0] ? [ctry[0].x.name, ctry[0].pct] : null, shared: mode === "shared" }) : toast("Image export is loading, try again"));
    if ($("#copycode")) $("#copycode").onclick = () => navigator.clipboard?.writeText(fmtCode(code)).then(() => toast("Code copied"), () => prompt("Your code:", fmtCode(code)));
    $("#share").onclick = () => { navigator.clipboard?.writeText(shareUrl).then(() => toast("Share link copied"), () => prompt("Copy this link:", shareUrl)); };
    if ($("#retake")) $("#retake").onclick = () => { if (confirm("Clear all answers and start again?")) { resetAll(); location.hash = "#/test"; } };
    $("#friend").onsubmit = (e) => { e.preventDefault(); const c = codeFromText(e.target.code.value); if (!c) return toast("That code isn't valid. Check it and try again"); location.hash = `#/compare/${mode === "shared" ? "r." + arg : "me"}/r.${c}`; };
  }

  /* Compare two things: #/compare/<A>/<B> */
  function pickerOptions(sel) {
    const me = store.get("pc_last", null);
    const opt = (tok, name) => `<option value="${tok}" ${tok === sel ? "selected" : ""}>${esc(name)}</option>`;
    let h = `<option value="">Choose…</option>`;
    if (me) h += opt("me", "You (latest result)");
    if (sel && sel.startsWith("r.")) h += opt(sel, `Friend · code ${fmtCode(sel.slice(2).toUpperCase())}`);
    const grp = (label, list, nm = (x) => x.name) => `<optgroup label="${label}">${list.map((x) => opt(x.tok, nm(x))).join("")}</optgroup>`;
    h += grp("Political figures", [...ENT.f].sort((a, b) => a.name.localeCompare(b.name)));
    h += grp("Parties", [...ENT.p].sort((a, b) => a.sub.localeCompare(b.sub)), (x) => `${x.name} (${x.sub})`);
    h += grp("Historical parties", ENT.q, (x) => `${x.name} (${x.sub})`);
    h += grp("Countries today", [...ENT.c].sort((a, b) => a.name.localeCompare(b.name)));
    h += grp("Historical states", ENT.h, (x) => `${x.name} (${x.years})`);
    h += grp("Ideologies", ENT.i);
    return h;
  }
  function viewCompare(ta, tb) {
    if (!ta && store.get("pc_last", null)) ta = "me";
    const A = resolve(ta), B = resolve(tb);
    const nav = (a, b) => { location.hash = `#/compare/${a || "-"}/${b || "-"}`; };
    let out = "";
    if (A && B) {
      const X = analysis(A, B), ca = A.kind === "you" || A.kind === "friend" ? "#C9A227" : posColor(A.pos), cb = "#E5484D";
      out = `<section class="cmp-head card">
          <div class="cmp-side">${avatar(A, "lg")}<b>${esc(A.name)}</b><span class="muted small">${esc(KIND_NAME[A.kind] || "")}</span></div>
          <div class="cmp-score"><div class="big">${X.agree}%</div><div class="eyebrow">agreement</div><h3>${X.verdict[0]}</h3><p class="muted small">${X.verdict[1]}</p></div>
          <div class="cmp-side">${avatar(B, "lg")}<b>${esc(B.name)}</b><span class="muted small">${esc(KIND_NAME[B.kind] || "")}</span></div>
        </section>
        <div class="grid g2">
          <section class="card sec"><div class="sec-head"><h3>Axis by axis</h3><div class="legend"><span><i style="background:${ca}"></i>${esc(A.name)}</span><span><i style="background:${cb}"></i>${esc(B.name)}</span></div></div>
            ${X.rows.map((r) => `<div class="duo"><div class="duo-h"><span>${r.ax.neg}</span><b>${r.ax.name}</b><span>${r.ax.pos}</span></div>
              <div class="duo-t" style="background:linear-gradient(90deg,${r.ax.cn}33,${r.ax.cp}33)"><span class="c"></span><span class="gap" style="left:${(Math.min(r.a, r.b) + 100) / 2}%;width:${r.gap / 2}%"></span><i style="left:${(r.a + 100) / 2}%;background:${ca}"></i><i style="left:${(r.b + 100) / 2}%;background:${cb}"></i></div>
              <div class="duo-f"><span>${r.a > 0 ? "+" : ""}${r.a}</span><span>${r.gap} apart</span><span>${r.b > 0 ? "+" : ""}${r.b}</span></div></div>`).join("")}</section>
          <section class="card sec"><h3>Fingerprints</h3>${fingerprint(A.pos, ca, B.pos, cb)}</section>
        </div>
        <section class="card sec"><span class="eyebrow">Comparative analysis</span><h3>What this means</h3><ul class="analysis">${X.text.map((t) => `<li>${t}</li>`).join("")}</ul>
          <p class="small"><b>Who sits between you:</b> ${X.bridge.map((r) => `<span class="inl">${avatar(r.x, "xs")}${esc(r.x.name)}</span>`).join(" · ")}</p></section>
        <div class="grid g2"><section class="card sec"><p class="eyebrow">${esc(A.name)}</p>${govBlock(A.pos, true)}</section><section class="card sec"><p class="eyebrow">${esc(B.name)}</p>${govBlock(B.pos, true)}</section></div>`;
    } else if (!store.get("pc_last", null) && !A) {
      out = `<div class="card empty"><h3>Take the test to compare yourself</h3><p class="muted">Or pick any two figures, parties or countries above to compare them with each other.</p><a class="btn primary" href="#/test">Start the test</a></div>`;
    } else out = `<div class="card empty"><h3>Pick someone to compare with</h3><p class="muted">Choose from ${FIG.length} figures, ${PARTY.length + PAST.length} parties, ${CTRY.length + HIST.length} countries and ${IDEO.length} ideologies, or enter a friend's code.</p></div>`;
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero"><span class="eyebrow">Compare</span><h1>Side by side</h1><p class="lead">Compare yourself with a friend, a leader, a party or a country, or compare any two of them with each other.</p></section>
      <div class="pickers card"><label>First<select id="pa">${pickerOptions(ta)}</select></label><button class="btn sm ghost" id="swap" title="Swap">⇄</button><label>Second<select id="pb">${pickerOptions(tb)}</select></label>
        <form id="pf" class="friend"><input class="search" name="code" placeholder="…or enter a friend's code" aria-label="Friend's code" autocapitalize="characters"/><button class="btn sm">Compare</button></form></div>
      ${out}
    </div></div>`;
    $("#pa").onchange = (e) => nav(e.target.value, tb); $("#pb").onchange = (e) => nav(ta, e.target.value);
    $("#swap").onclick = () => nav(tb, ta);
    $("#pf").onsubmit = (e) => { e.preventDefault(); const c = codeFromText(e.target.code.value); if (!c) return toast("That code isn't valid. Check it and try again"); nav(ta || "me", "r." + c); };
  }

  function viewParties() {
    const you = store.get("pc_last", null), P = you ? stretch(you) : null;
    const countries = [...new Set([...ENT.p.map((p) => p.sub), ...ENT.q.map((p) => p.country)])].sort();
    let era = "p";
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero"><span class="eyebrow">Parties</span><h1>Parties of the world</h1><p class="lead">${PARTY.length} current and ${PAST.length} historical parties from ${countries.length} countries, mapped on all five axes.${P ? " Sorted by how closely they match your latest result." : " Take the test to see how closely each matches you."}</p></section>
      <div class="toolbar"><div class="tabs" id="pera" style="margin:0"><button class="on" data-e="p">Current (${PARTY.length})</button><button data-e="q">Historical (${PAST.length})</button></div><input class="search" id="ps" placeholder="Search parties…"/><select id="pc"><option value="">All countries</option>${countries.map((c) => `<option>${esc(c)}</option>`).join("")}</select></div>
      <div class="party-grid" id="pg"></div>
    </div></div>`;
    const draw = () => {
      const q = $("#ps").value.toLowerCase(), c = $("#pc").value;
      let list = ENT[era].filter((p) => (!c || (p.country || p.sub) === c) && (p.name + p.short + p.sub).toLowerCase().includes(q)).map((x) => ({ x, pct: P ? matchPct(myDist(P, x)) : null, conf: P ? conflictFor(x) : null }));
      if (P) list.sort((a, b) => b.pct - a.pct);
      $("#pg").innerHTML = list.map(({ x, pct, conf }) => { const ide = nearestTo(ENT.i, x.pos, 1)[0].x;
        return `<a class="card party" href="#/compare/${P ? "me" : "-"}/${x.tok}">${avatar(x, "lg")}<div class="pt"><div class="nm">${esc(x.name)}</div><div class="rl">${flagImg(x.flag, "fl-s")} ${esc(x.sub)} · ${esc(x.short)} ${era === "q" ? eraTag(x) : ""}</div><p>${esc(x.note)}</p>${confTag(conf)}<span class="chip"><i style="background:${ide.color}"></i>${esc(ide.name)}</span></div>${pct !== null ? `<div class="pp">${pct}%<small>match</small></div>` : ""}</a>`; }).join("") || `<p class="muted">No parties found.</p>`;
    };
    $("#ps").oninput = draw; $("#pc").onchange = draw;
    $("#pera").onclick = (e) => { if (!e.target.dataset.e) return; era = e.target.dataset.e; $("#pera").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.target)); draw(); };
    draw();
  }

  function viewLearn() {
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero"><span class="eyebrow">Learn</span><h1>The ideology library</h1><p class="lead">Start with the big families of political thought, then go deep on ${IDEO.length} ideologies, each mapped on all five axes.</p></section>
      <section class="block"><div class="sec-head"><h2>The big picture</h2></div>
        <div class="grid g3">${FAM.map((f) => `<div class="card fam"><div class="ico" style="color:${f.color}">${f.icon}</div><h3>${f.name}</h3><p>${esc(f.text)}</p><div class="sp">${esc(f.spans)}</div></div>`).join("")}</div></section>
      <section class="block"><div class="sec-head"><h2>Specific ideologies</h2><input class="search" id="isearch" placeholder="Search ideologies…"/></div>
        <div class="tabs" id="ifil">${[["all", "All"], ["left", "Left"], ["right", "Right"], ["liberty", "Liberal / centre / libertarian"]].map(([k, n], i) => `<button data-f="${k}" class="${i ? "" : "on"}">${n}</button>`).join("")}</div>
        <div class="grid g4" id="igrid"></div></section>
      <section class="block card"><div class="sec-head"><h3>Every ideology on two axes</h3><div class="plane-ctrl">${axisSelect("lx", 0)}${axisSelect("ly", 1)}</div></div>
        <div style="max-width:720px;margin:0 auto" id="lp-host"></div></section>
    </div></div>`;
    let f = "all", qs = "";
    const draw = () => {
      $("#igrid").innerHTML = IDEO.filter((i) => (f === "all" || i.fam === f) && (i.name + i.tagline).toLowerCase().includes(qs)).map((i) => `
        <a class="card ideo-tile" href="#/learn/${i.id}" style="--tc:${i.color}"><span class="chip"><i style="background:${i.color}"></i>${esc((FAM.find((x) => x.id === i.fam) || {}).name || "")}</span><h4>${esc(i.name)}</h4><p>${esc(i.tagline)}</p>
        <div class="mini">${AXES.map((a, k) => `<i title="${a.name}"><b style="left:${(i.pos[k] + 100) / 2}%;background:${i.pos[k] < 0 ? a.cn : a.cp}"></b></i>`).join("")}</div></a>`).join("") || `<p class="muted">No matches.</p>`;
    };
    $("#ifil").onclick = (e) => { if (e.target.dataset.f) { f = e.target.dataset.f; $("#ifil").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.target)); draw(); } };
    $("#isearch").oninput = (e) => { qs = e.target.value.toLowerCase(); draw(); };
    draw();
    const items = ENT.i.map((i) => ({ ...i, label: i.name.length > 22 ? i.name.split(" ")[0] : i.name }));
    const you = store.get("pc_last", null);
    const dp = () => { $("#lp-host").innerHTML = plane("lp", { xa: +$("#lx").value, ya: +$("#ly").value, items, you: you && stretch(you) }); bindPlane("lp", items); };
    $("#lx").onchange = $("#ly").onchange = dp; dp();
  }

  function viewIdeology(id) {
    const i = ENT.i.find((x) => x.id === id);
    if (!i) { location.hash = "#/learn"; return; }
    const fam = FAM.find((f) => f.id === i.fam);
    const near = nearestTo(ENT.i.filter((x) => x.id !== id), i.pos, 3);
    const you = store.get("pc_last", null);
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero"><a class="back" href="#/learn">← All ideologies</a><span class="chip"><i style="background:${i.color}"></i>${esc(fam?.name || "")}</span>
        <h1>${esc(i.name)}</h1><p class="lead"><b>${esc(i.tagline)}</b></p>${you ? `<a class="btn sm" href="#/compare/me/${i.tok}">Compare with me</a>` : ""}</section>
      <div class="grid g2">
        <div class="card sec"><span class="eyebrow">Overview</span><p class="body-l">${esc(i.desc)}</p>
          <h4>Core beliefs</h4><ul class="beliefs">${i.beliefs.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
          <h4>Key thinkers & figures</h4><p class="muted">${i.thinkers.map(esc).join(" · ")}</p>
          <h4>Criticisms</h4><p class="muted">${esc(i.critique)}</p>
          <h4>Related ideologies</h4><div class="row">${near.map((n) => `<a class="chip" href="#/learn/${n.x.id}"><i style="background:${n.x.color}"></i>${esc(n.x.name)}</a>`).join("")}</div></div>
        <div class="card sec"><span class="eyebrow">Position on the five axes</span><div class="bars">${AXES.map((a, k) => bipolar(a, i.pos[k])).join("")}</div>
          ${fingerprint(i.pos, i.color, you && stretch(you))}${you ? `<p class="cap">Dashed: your latest result</p>` : ""}</div>
      </div>
      <div class="grid g3">
        <div class="card sec"><span class="eyebrow">Closest figures</span>${nearestTo(ENT.f, i.pos, 5).map((r) => matchRow(r, false)).join("")}</div>
        <div class="card sec"><span class="eyebrow">Closest parties</span>${nearestTo(ENT.p, i.pos, 5).map((r) => matchRow(r, false)).join("")}</div>
        <div class="card sec"><span class="eyebrow">Closest countries, past & present</span>${nearestTo([...ENT.c, ...ENT.h], i.pos, 5).map((r) => matchRow(r, false)).join("")}</div>
      </div>
      <section class="card sec">${govBlock(i.pos)}</section>
    </div></div>`;
  }

  function viewAtlas() {
    const you = store.get("pc_last", null);
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero"><span class="eyebrow">World atlas</span><h1>The political world, mapped</h1><p class="lead">${FIG.length} figures, ${PARTY.length + PAST.length} parties and ${CTRY.length + HIST.length} countries past and present, on any two of the five axes.${you ? " You're the blue dot." : ""}</p></section>
      <div class="card">
        <div class="plane-ctrl">${axisSelect("ax", 0)}${axisSelect("ay", 1)}
          <label class="toggle"><input type="checkbox" id="tf" checked/> Figures</label><label class="toggle"><input type="checkbox" id="tp"/> Parties</label>
          <label class="toggle"><input type="checkbox" id="tq"/> Old parties</label><label class="toggle"><input type="checkbox" id="tc"/> Countries</label><label class="toggle"><input type="checkbox" id="th"/> History</label>
          <label class="toggle"><input type="checkbox" id="ti"/> Ideologies</label>
          <select id="era"><option value="all">All eras</option><option value="present">Present</option><option value="past">Historical</option></select>
          <label class="toggle"><input type="checkbox" id="tl"/> Labels</label></div>
        <div style="max-width:820px;margin:0 auto" id="at-host"></div>
      </div>
      <section class="block"><div class="sec-head"><h2>Directory</h2><input class="search" id="fs" placeholder="Search…"/></div>
        <div class="tabs" id="dfil"><button data-f="f" class="on">Figures</button><button data-f="p">Parties</button><button data-f="q">Past parties</button><button data-f="c">Countries</button><button data-f="h">History</button></div>
        <div class="people" id="dir"></div></section>
    </div></div>`;
    const draw = () => {
      const era = $("#era").value, lab = $("#tl").checked, L = (x, t) => ({ ...x, label: lab ? t : "" });
      const items = [];
      if ($("#tf").checked) items.push(...ENT.f.filter((f) => era === "all" || f.era === era).map((x) => L(x, lastName(x.name))));
      if ($("#tp").checked) items.push(...ENT.p.map((x) => L(x, x.short)));
      if ($("#tq").checked) items.push(...ENT.q.map((x) => L(x, x.short)));
      if ($("#tc").checked) items.push(...ENT.c.map((x) => L(x, x.name)));
      if ($("#th").checked) items.push(...ENT.h.map((x) => L(x, x.name)));
      if ($("#ti").checked) items.push(...ENT.i.map((x) => L(x, x.name)));
      $("#at-host").innerHTML = plane("at", { xa: +$("#ax").value, ya: +$("#ay").value, items, you: you && stretch(you), size: 700 }); bindPlane("at", items);
    };
    ["ax", "ay", "tf", "tp", "tq", "tc", "th", "ti", "era", "tl"].forEach((id) => ($("#" + id).onchange = draw)); draw();
    let df = "f", q = "";
    const dir = () => {
      $("#dir").innerHTML = ENT[df].filter((x) => (x.name + (x.sub || "")).toLowerCase().includes(q)).map((x) => { const ide = nearestTo(ENT.i, x.pos, 1)[0].x;
        return `<a class="card person" href="#/compare/${you ? "me" : "-"}/${x.tok}">${avatar(x)}<div><b>${esc(x.name)} ${x.kind === "fig" ? eraTag(x) : ""}</b><small>${esc(x.sub || "")}</small>${x.blurb || x.note ? `<small class="bl">${esc(x.blurb || x.note)}</small>` : ""}<small class="id"><i style="background:${ide.color}"></i>${esc(ide.name)}</small></div></a>`; }).join("");
    };
    $("#dfil").onclick = (e) => { if (e.target.dataset.f) { df = e.target.dataset.f; $("#dfil").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.target)); dir(); } };
    $("#fs").oninput = (e) => { q = e.target.value.toLowerCase(); dir(); };
    dir();
  }

  function viewAbout() {
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero"><span class="eyebrow">About</span><h1>About Policompass</h1><p class="lead">A free political compass that goes past the usual two lines. It measures five axes, matches you with real figures, parties and countries, and explains what the result means.</p></section>
      <div class="grid g2">
        <div class="card prose">
          <h3>Why another compass?</h3>
          <p>The classic political compass squeezes everything into left vs right and libertarian vs authoritarian. But much of modern politics happens elsewhere: culture wars, nationalism vs globalism, and which side of a world conflict you're on. Two people at the same point on the old chart can disagree on Ukraine, immigration and religion.</p>
          <h3>How scoring works</h3>
          <p>Each test draws 150 statements from a bank of ${Q.length}, in a different order each time. Every statement carries weights on one or more axes. "Strongly agree" counts +2 and "strongly disagree" −2, multiplied by each weight. Your axis score is the weighted total divided by the maximum possible, from −100 to +100. Skipped questions don't count.</p>
          <p><b>Precision:</b> your confidence band narrows with the square root of the evidence on each axis, so each 50-question round sharpens the result.</p>
          <p><b>Matching:</b> figures, parties, countries and ideologies are positioned on all five axes, and we find the closest by five-dimensional distance. Raw averages bunch toward the centre, so scores are stretched slightly before comparison.</p>
          <p><b>General stances and religion:</b> at the end you can set five pro/anti sliders and your religion. The sliders are added to the match, and anyone with a documented record of hostility toward your faith (party platforms, policies or persecution) is flagged and drops down your list.</p>
          <p><b>Comparisons:</b> agreement is 100 minus the average gap between two profiles across the five axes, halved to a 0–100 scale.</p>
        </div>
        <div class="card prose">
          <h3>The five axes</h3>
          ${AXES.map((a) => `<p><b style="color:${a.cn}">${a.neg}</b> ↔ <b style="color:${a.cp}">${a.pos}</b>. ${a.q}</p>`).join("")}
          <h3>Honest disclaimer</h3>
          <p>No quiz can capture a person. Positions of figures, parties and countries are editorial estimates from public records, platforms and rhetoric. Historical states are read against the blocs of their own era. Use Policompass to start conversations, not to label people.</p>
          <h3>Images & privacy</h3>
          <p>Portraits and party logos load from Wikipedia and Wikimedia Commons; flags from flagcdn. Your answers, stances and religion stay in your browser. Share links and codes contain only your five scores and how many rounds you finished.</p>
        </div>
      </div>
      <div class="credit"><span class="m3-mark" role="img" aria-label="M3"></span><span>Created by M3</span></div>
    </div></div>`;
  }

  function viewAccount() {
    app.innerHTML = `<div class="page"><div class="wrap construct">
      <span class="eyebrow">Accounts</span><h1>Under construction</h1><div class="tape"></div>
      <p class="lead">We're building accounts so you can save results across devices, track how your views change and keep a list of friends to compare with.</p>
      <div class="fake-form" aria-hidden="true"><input placeholder="Email address" disabled/><input placeholder="Password" type="password" disabled/><button class="btn" disabled>Sign in</button></div>
      <p class="muted">Until then, your progress is saved in this browser.</p><a class="btn primary" href="#/test">Continue the test</a>
    </div></div>`;
  }

  /* ───── Shared helpers for extension pages (js/pages.js, js/share.js) ───── */
  window.PC = { Q, AXES, ENT, TOPICS, RELIGIONS, IDEO, FAM, GLOSS, SIMPLE, store, esc, clamp, cap, $, app, avatar, matchRow, personCard, nearestTo, nearestMe,
    stretch, dist, matchPct, myDist, conflictFor, confTag, getEx, topicsOf, govBlock, plane, bindPlane, axisSelect, flagImg, flagSrc, toast, posColor,
    fmtCode, decode, codeFromText, KIND_NAME, lastName, fingerprint, ring, eraTag, bipolar, relName, lvl, analysis };
  function startMode(mode) {
    if (S.pos > 0 && S.pos < TEST_LEN && !confirm(`You have a test in progress (${S.pos}/${TEST_LEN}). Start a new ${mode === "quick" ? "quick" : "full"} test instead?`)) { location.hash = "#/test"; return; }
    resetAll(mode); location.hash = "#/test";
  }

  /* ───── Router ───── */
  function route() {
    const h = location.hash.replace(/^#\/?/, "");
    const [r, arg, arg2] = h.split("/");
    document.body.classList.remove("nav-open"); tip.classList.remove("on");
    const navKey = r === "checkpoint" || r === "results" || r === "r" || r === "extras" ? "test" : r;
    document.querySelectorAll(".nav-links a").forEach((a) => a.classList.toggle("on", a.dataset.r === navKey));
    window.scrollTo(0, 0);
    const clean = (t) => (t && t !== "-" ? decodeURIComponent(t) : null);
    switch (r) {
      case "test": viewTest(); break;
      case "checkpoint": viewResults("checkpoint", arg); break;
      case "results": viewResults("full"); break;
      case "r": viewResults("shared", arg); break;
      case "compare": viewCompare(clean(arg), clean(arg2)); break;
      case "parties": viewParties(); break;
      case "learn": arg ? viewIdeology(arg) : viewLearn(); break;
      case "atlas": viewAtlas(); break;
      case "about": viewAbout(); break;
      case "account": viewAccount(); break;
      case "extras": viewExtras(arg); break;
      case "quick": startMode("quick"); return;
      case "full": startMode("full"); return;
      default: if (window.PC_ROUTES && window.PC_ROUTES[r]) window.PC_ROUTES[r](arg && decodeURIComponent(arg), arg2 && decodeURIComponent(arg2)); else viewHome();
    }
    const titles = { test: "Test", learn: "Ideologies", atlas: "World atlas", about: "About", account: "Account", results: "Your results", checkpoint: "Checkpoint", compare: "Compare", parties: "Parties", r: "Shared result", extras: "Your stances" };
    const t2 = titles[r] || (window.PC_TITLES || {})[r];
    document.title = t2 ? `${t2} · Policompass` : "Policompass: find where you really stand";
  }
  addEventListener("hashchange", route);
  // Extension pages load after this file, so wait for them before the first render.
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", route); else route();
})();
