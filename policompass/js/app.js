/* Policompass app — vanilla JS, hash router. Built by M3. */
(() => {
  const Q = window.PC_QUESTIONS, IDEO = window.PC_IDEOLOGIES, FAM = window.PC_FAMILIES;
  const FIG = window.PC_FIGURES, CTRY = window.PC_COUNTRIES, STANCES = window.PC_STANCES;
  const ROUND = 50, ROUNDS = Math.ceil(Q.length / ROUND);
  const AXES = [
    { k: "e", name: "Economy", neg: "Collective", pos: "Market", cn: "#FF3B5C", cp: "#2D6BFF", sec: "econ" },
    { k: "a", name: "Authority", neg: "Liberty", pos: "Authority", cn: "#C6FF3D", cp: "#A855F7", sec: "ethics" },
    { k: "s", name: "Ethics", neg: "Progressive", pos: "Traditional", cn: "#22D3EE", cp: "#FFB020", sec: "ethics" },
    { k: "w", name: "Sovereignty", neg: "Globalist", pos: "Nationalist", cn: "#14B8A6", cp: "#F97316", sec: "world" },
    { k: "g", name: "Geopolitics", neg: "Western", pos: "Multipolar", cn: "#4F7CFF", cp: "#FF5A36", sec: "world" },
  ];
  const SECTIONS = {
    econ: { name: "Economy", color: "#2D6BFF" },
    ethics: { name: "Ethics", color: "#FFB020" },
    world: { name: "World View", color: "#22D3EE" },
  };
  const LIKERT = ["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"];
  const app = document.getElementById("app");
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const initials = (n) => n.replace(/\(.*?\)/g, "").split(/[\s-]+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const mix = (c1, c2, t) => {
    const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const a = p(c1), b = p(c2);
    return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("");
  };
  const posColor = (pos) => mix("#FF3B5C", "#2D6BFF", (pos[0] + 100) / 200);

  /* Interleave sections inside each round so questions alternate Economy / Ethics / World. */
  const ORDER = [];
  for (let r = 0; r < ROUNDS; r++) {
    const ids = Q.map((q, i) => i).filter((i) => Math.floor(i / ROUND) === r);
    const by = { econ: [], ethics: [], world: [] };
    ids.forEach((i) => by[Q[i].s].push(i));
    const keys = ["econ", "ethics", "world"];
    let k = 0;
    while (keys.some((s) => by[s].length)) { const s = keys[k++ % 3]; if (by[s].length) ORDER.push(by[s].shift()); }
  }

  /* ───── State ───── */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  let S = store.get("pc_state", null);
  if (!S || !Array.isArray(S.ans) || S.ans.length !== Q.length) S = { ans: Array(Q.length).fill(null), pos: 0, done: 0 };
  const save = () => store.set("pc_state", S);
  const answeredCount = () => S.ans.filter((v) => v !== null).length;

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
  // Raw averages compress toward the centre; stretch slightly before matching against archetypes.
  const stretch = (v) => v.map((x) => clamp(Math.sign(x) * Math.pow(Math.abs(x) / 100, 0.8) * 100, -100, 100));
  const dist = (a, b) => Math.sqrt(a.reduce((t, x, i) => t + (x - b[i]) ** 2, 0));
  const matchPct = (d) => Math.round(100 * Math.exp(-d / 110));
  function nearest(list, vec, n = 5) {
    const v = stretch(vec);
    return list.map((x) => ({ x, d: dist(v, x.pos) })).sort((a, b) => a.d - b.d).slice(0, n).map((r) => ({ ...r, pct: matchPct(r.d) }));
  }
  const PREC_LABEL = (p) => (p < 60 ? "Rough read" : p < 75 ? "Sharpening" : p < 85 ? "Focused" : "High definition");

  /* Share code: 5 scores (+100 → 0..200) + precision, base36 */
  const encode = (r) => r.vec.map((v) => (v + 100).toString(36).padStart(2, "0")).join("") + r.precision.toString(36).padStart(2, "0") + "-" + S.done;
  function decode(code) {
    const [c, d] = code.split("-");
    if (!c || c.length !== 12) return null;
    const vals = []; for (let i = 0; i < 12; i += 2) vals.push(parseInt(c.slice(i, i + 2), 36));
    if (vals.some(isNaN)) return null;
    const vec = vals.slice(0, 5).map((v) => clamp(v - 100, -100, 100));
    const scores = {}, margin = {}; AXES.forEach((a, i) => { scores[a.k] = vec[i]; margin[a.k] = Math.round((100 - vals[5]) / 1.6); });
    return { vec, scores, margin, precision: vals[5], stances: [], shared: true, done: +d || 0 };
  }

  /* ───── Components ───── */
  function bipolar(ax, val, m) {
    const left = (val + 100) / 2;
    const lean = Math.abs(val) < 8 ? "Balanced" : `${Math.abs(val)}% ${val < 0 ? ax.neg : ax.pos}`;
    return `<div class="bipolar">
      <div class="lbl"><span style="color:${ax.cn}">${ax.neg}</span><span class="ax">${ax.name}</span><span style="color:${ax.cp}">${ax.pos}</span></div>
      <div class="tr" style="background:linear-gradient(90deg,${ax.cn},${mix(ax.cn, "#2a2a3a", .7)} 50%,${ax.cp})">
        <div class="mid"></div>
        ${m !== undefined ? `<div class="band" style="left:${clamp(left - m / 2, 0, 100)}%;width:${Math.min(m, 100)}%"></div>` : ""}
        <div class="mk" style="left:50%" data-left="${left}"></div>
      </div>
      <div class="val"><span>${lean}</span>${m !== undefined ? `<span>±${m}</span>` : ""}</div>
    </div>`;
  }
  const animateMarkers = () => requestAnimationFrame(() => setTimeout(() => document.querySelectorAll(".mk[data-left]").forEach((el) => (el.style.left = el.dataset.left + "%")), 60));

  function ring(p, color = "#C6FF3D") {
    const C = 2 * Math.PI * 32;
    return `<svg class="ring" viewBox="0 0 76 76"><circle cx="38" cy="38" r="32" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="8"/>
      <circle cx="38" cy="38" r="32" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(C * p) / 100} ${C}" transform="rotate(-90 38 38)"/>
      <text x="38" y="44" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" font-size="17" fill="#F4F3EE">${p}</text></svg>`;
  }

  /* Ideological fingerprint: pentagon where each vertex = distance toward the "+" pole */
  function fingerprint(vec, color = "#C6FF3D", compare) {
    const cx = 200, cy = 200, R = 140;
    const pt = (i, r) => { const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]; };
    const poly = (v) => v.map((x, i) => pt(i, R * (0.12 + 0.88 * (x + 100) / 200)).join(",")).join(" ");
    let g = "";
    [0.25, 0.5, 0.75, 1].forEach((f) => (g += `<polygon points="${[0, 1, 2, 3, 4].map((i) => pt(i, R * f).join(",")).join(" ")}" fill="none" stroke="rgba(255,255,255,${f === 0.5 ? .22 : .08})" ${f === 0.5 ? 'stroke-dasharray="4 4"' : ""}/>`));
    AXES.forEach((a, i) => {
      const [x, y] = pt(i, R); const [lx, ly] = pt(i, R + 30);
      g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,.08)"/>`;
      g += `<text x="${lx}" y="${ly - 6}" text-anchor="middle" font-family="Unbounded" font-weight="800" font-size="12" fill="${a.cp}">${a.pos.toUpperCase()}</text>`;
      g += `<text x="${lx}" y="${ly + 9}" text-anchor="middle" font-family="JetBrains Mono" font-size="10" fill="#6B6A80">vs ${a.neg.toLowerCase()}</text>`;
    });
    if (compare) g += `<polygon points="${poly(compare)}" fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.5)" stroke-dasharray="5 4" stroke-width="2"/>`;
    g += `<polygon points="${poly(vec)}" fill="${color}" fill-opacity=".22" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`;
    vec.forEach((x, i) => { const [px, py] = pt(i, R * (0.12 + 0.88 * (x + 100) / 200)); g += `<circle cx="${px}" cy="${py}" r="5" fill="${color}" stroke="#07070C" stroke-width="2"/>`; });
    return `<svg class="fp" viewBox="-20 -10 440 430">${g}</svg>`;
  }

  /* 2D plane with selectable axes */
  function plane(id, opts) {
    const { xa = 0, ya = 1, you, items = [], size = 600 } = opts;
    const X = AXES[xa], Y = AXES[ya], P = 40, W = size - P * 2;
    const sx = (v) => P + ((v + 100) / 200) * W, sy = (v) => P + ((100 - v) / 200) * W; // + is up
    let g = `<defs><radialGradient id="${id}glow"><stop offset="0" stop-color="#C6FF3D" stop-opacity=".55"/><stop offset="1" stop-color="#C6FF3D" stop-opacity="0"/></radialGradient></defs>`;
    const q = [[mix(X.cn, Y.cp, .5), P, P], [mix(X.cp, Y.cp, .5), P + W / 2, P], [mix(X.cn, Y.cn, .5), P, P + W / 2], [mix(X.cp, Y.cn, .5), P + W / 2, P + W / 2]];
    g += `<rect width="${size}" height="${size}" fill="#0B0B13"/>`;
    q.forEach(([c, x, y]) => (g += `<rect x="${x}" y="${y}" width="${W / 2}" height="${W / 2}" fill="${c}" fill-opacity=".16"/>`));
    for (let i = 1; i < 10; i++) { const t = P + (W * i) / 10; g += `<line x1="${t}" y1="${P}" x2="${t}" y2="${P + W}" stroke="rgba(255,255,255,.05)"/><line x1="${P}" y1="${t}" x2="${P + W}" y2="${t}" stroke="rgba(255,255,255,.05)"/>`; }
    g += `<line x1="${P + W / 2}" y1="${P}" x2="${P + W / 2}" y2="${P + W}" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/><line x1="${P}" y1="${P + W / 2}" x2="${P + W}" y2="${P + W / 2}" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>`;
    const lab = (t, x, y, c, a = "middle") => `<text x="${x}" y="${y}" text-anchor="${a}" font-family="Unbounded" font-weight="800" font-size="13" fill="${c}">${t.toUpperCase()}</text>`;
    g += lab(Y.pos, size / 2, 25, Y.cp) + lab(Y.neg, size / 2, size - 12, Y.cn) + lab(X.neg, 10, size / 2 - 8, X.cn, "start") + lab(X.pos, size - 10, size / 2 - 8, X.cp, "end");
    items.forEach((it, i) => {
      const x = sx(it.pos[xa]), y = sy(it.pos[ya]);
      if (it.kind === "ideo") g += `<rect class="dot" data-i="${i}" x="${x - 6}" y="${y - 6}" width="12" height="12" transform="rotate(45 ${x} ${y})" fill="${it.color}" stroke="#07070C" stroke-width="2"/>`;
      else if (it.kind === "ctry") g += `<text class="dot" data-i="${i}" x="${x}" y="${y + 7}" text-anchor="middle" font-size="20">${it.flag}</text>`;
      else g += `<circle class="dot" data-i="${i}" cx="${x}" cy="${y}" r="6.5" fill="${it.color}" stroke="#07070C" stroke-width="2"/>`;
      if (it.label) g += `<text x="${x + 10}" y="${y + 4}" font-family="Manrope" font-weight="700" font-size="11" fill="rgba(244,243,238,.75)" pointer-events="none">${esc(it.label)}</text>`;
    });
    if (you) {
      const x = sx(you[xa]), y = sy(you[ya]);
      g += `<circle cx="${x}" cy="${y}" r="38" fill="url(#${id}glow)" class="pulse"/>`;
      g += `<circle cx="${x}" cy="${y}" r="11" fill="#C6FF3D" stroke="#07070C" stroke-width="3"/>`;
      g += `<text x="${x}" y="${y - 18}" text-anchor="middle" font-family="Unbounded" font-weight="900" font-size="13" fill="#C6FF3D" stroke="#07070C" stroke-width="4" paint-order="stroke">YOU</text>`;
    }
    return `<svg class="plane" id="${id}" viewBox="0 0 ${size} ${size}">${g}</svg>`;
  }
  const tip = $("#tip");
  function bindPlane(id, items) {
    const svg = document.getElementById(id); if (!svg) return;
    svg.querySelectorAll(".dot").forEach((d) => {
      const it = items[+d.dataset.i];
      const show = (e) => {
        tip.innerHTML = `<b>${it.flag ? it.flag + " " : ""}${esc(it.name)}</b>${esc(it.sub || "")}${it.blurb ? `<small>${esc(it.blurb)}</small>` : ""}`;
        tip.classList.add("on");
        const x = e.clientX ?? e.touches?.[0]?.clientX, y = e.clientY ?? e.touches?.[0]?.clientY;
        tip.style.left = Math.min(x + 14, innerWidth - 296) + "px"; tip.style.top = y + 14 + "px";
      };
      d.addEventListener("mousemove", show); d.addEventListener("click", show);
      d.addEventListener("mouseleave", () => tip.classList.remove("on"));
      if (it.href) d.addEventListener("dblclick", () => (location.hash = it.href));
    });
  }
  document.addEventListener("scroll", () => tip.classList.remove("on"), { passive: true });

  const figItems = (list) => list.map((f) => ({ ...f, kind: "fig", color: posColor(f.pos), sub: ` · ${f.role}`, }));
  const ctryItems = (list) => list.map((c) => ({ ...c, kind: "ctry", sub: ` · ${c.system}` }));
  const ideoItems = (list) => list.map((i) => ({ ...i, kind: "ideo", sub: " · Ideology", blurb: i.tagline, href: "#/learn/" + i.id }));

  function avatar(f, cls = "av") {
    return `<div class="${cls}" style="background:${posColor(f.pos)}">${initials(f.name)}<em>${f.flag || ""}</em></div>`;
  }
  function matchRow(r, sub) {
    return `<div class="match">${avatar(r.x)}<div><div class="nm">${esc(r.x.name)} ${r.x.era ? `<span class="era ${r.x.era}">${r.x.era.toUpperCase()}</span>` : ""}</div><div class="rl">${esc(sub || r.x.role || r.x.system || "")}</div></div><div class="pct">${r.pct}%<small>MATCH</small></div></div>`;
  }
  function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }

  /* ───── Views ───── */
  function viewHome() {
    const n = answeredCount();
    const art = `<svg viewBox="0 0 400 400" aria-hidden="true">
      <g class="spin-r"><circle cx="200" cy="200" r="190" fill="none" stroke="rgba(255,255,255,.12)" stroke-dasharray="2 10"/></g>
      <g class="spin">${[...Array(5)].map((_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; const x = 200 + Math.cos(a) * 160, y = 200 + Math.sin(a) * 160;
        return `<circle cx="${x}" cy="${y}" r="13" fill="${AXES[i].cp}"/><circle cx="${400 - x}" cy="${400 - y}" r="7" fill="${AXES[i].cn}"/>`; }).join("")}
        <polygon points="${[...Array(5)].map((_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; return [200 + Math.cos(a) * 160, 200 + Math.sin(a) * 160].join(","); }).join(" ")}" fill="none" stroke="#C6FF3D" stroke-width="3" stroke-linejoin="round"/>
      </g>
      <polygon points="200,92 296,170 262,296 132,280 118,160" fill="#FF3B5C" fill-opacity=".25" stroke="#FF3B5C" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="200" cy="200" r="34" fill="#C6FF3D" class="pulse" opacity=".35"/>
      <circle cx="200" cy="200" r="16" fill="#C6FF3D"/>
    </svg>`;
    const mods = [
      { n: "01", t: "Economy", c: "#2D6BFF", g: "$", d: "Markets vs collective ownership, taxes, welfare, unions, trade and the future of work." },
      { n: "02", t: "Ethics", c: "#FFB020", g: "⚖", d: "Liberty vs authority, progressive vs traditional: rights, speech, crime, family and morality." },
      { n: "03", t: "World View", c: "#22D3EE", g: "◎", d: "Nationalism vs globalism and West vs multipolar: Ukraine, Gaza, Taiwan, NATO, BRICS, migration." },
      { n: "04", t: "Religion", c: "#A855F7", g: "✦", d: "Faith, secularism and the sacred in public life. Module in development.", soon: true },
    ];
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="hero">
        <div>
          <span class="eyebrow">● The political compass, re-engineered</span>
          <h1>POLI<br/><span class="l">COM</span><span class="o">PASS</span></h1>
          <p class="lead">Two axes can't hold a whole worldview. Policompass maps you on <b style="color:var(--text)">five</b>: economics, authority, ethics, sovereignty and geopolitics. It sharpens its read of you every 50 questions and matches you to the ideologies, leaders and nations closest to you.</p>
          <div class="row">
            <a class="btn lime" href="#/test">${n ? (n >= Q.length ? "View your results →" : `Resume test (${n}/${Q.length}) →`) : "Start the test →"}</a>
            <a class="btn ghost" href="#/learn">Explore ideologies</a>
          </div>
        </div>
        <div class="hero-art">${art}</div>
      </section>
      <div class="stats">
        <div><b>5</b><span>Political axes</span></div>
        <div><b>${Q.length}</b><span>Questions, in 3 rounds</span></div>
        <div><b>${FIG.length}+</b><span>Figures, past & present</span></div>
        <div><b>${IDEO.length}</b><span>Ideologies explained</span></div>
      </div>

      <section class="block">
        <div class="sec-head"><h2>Four lenses.<br/>One worldview.</h2><p class="muted" style="max-width:380px">Questions rotate between modules so no single topic dominates and your result stays balanced.</p></div>
        <div class="grid g4">${mods.map((m) => `<div class="card mod ${m.soon ? "soon" : ""}"><span class="glyph" style="color:${m.c}">${m.g}</span><span class="num">MODULE ${m.n}${m.soon ? " · COMING SOON" : ""}</span><h3>${m.t}</h3><p>${m.d}</p><div class="bar" style="background:${m.c}"></div></div>`).join("")}</div>
      </section>

      <section class="block">
        <div class="sec-head"><h2>The five axes</h2><a class="btn ghost sm" href="#/learn">What do they mean? →</a></div>
        <div class="axes-list">${AXES.map((a) => `<div class="card axis-row"><div class="p" style="color:${a.cn}">${a.neg}<small>${a.name}</small></div><div class="track" style="background:linear-gradient(90deg,${a.cn},#2a2a3a 50%,${a.cp})"></div><div class="p" style="color:${a.cp}">${a.pos}<small>${{ e: "Who owns & decides", a: "How much state power", s: "How fast morals change", w: "Nation or world first", g: "Which order you back" }[a.k]}</small></div></div>`).join("")}</div>
      </section>

      <section class="block">
        <div class="sec-head"><h2>Why it's different</h2></div>
        <div class="grid g3">
          ${[
            ["◉", "#C6FF3D", "Progressive precision", "Results arrive at checkpoints after 50, 100 and 150 questions. Each round tightens your confidence band, from a rough read to high definition."],
            ["⊕", "#22D3EE", "Geopolitics built in", "Where you stand on Russia–Ukraine, Israel–Palestine, China–Taiwan, NATO and the world order, and how that shifts your profile."],
            ["☺", "#FF3B5C", "Figure matching", `Find your closest match among ${FIG.length}+ political figures, from Marx and Thatcher to Charlie Kirk, Bernie Sanders and Xi Jinping.`],
            ["▦", "#FFB020", "World atlas", "An interactive map of leaders and countries on any two axes you choose. Plot the world, then see yourself on it."],
            ["✎", "#A855F7", "Learn as you go", `${IDEO.length} ideologies explained in depth: beliefs, thinkers, real-world examples and honest criticisms.`],
            ["⇪", "#2D6BFF", "Shareable fingerprint", "Your five-axis 'ideological fingerprint' gets a share link, so friends can compare shapes."],
          ].map(([i, c, t, d]) => `<div class="card feat"><div class="ic" style="background:${c}">${i}</div><h4>${t}</h4><p>${d}</p></div>`).join("")}
        </div>
      </section>

      <section class="card" style="text-align:center;padding:56px 24px;border-color:var(--lime)">
        <span class="eyebrow">Ready?</span>
        <h2 style="font-size:clamp(28px,5vw,52px);margin:14px 0 16px">Find out where you really stand.</h2>
        <p class="muted" style="margin:0 auto 28px;max-width:520px">About 12 minutes per round. Your answers stay on your device, and you can stop at any checkpoint.</p>
        <a class="btn lime" href="#/test">Begin round 1 →</a>
      </section>
    </div></div>`;
  }

  function viewTest() {
    if (S.pos >= Q.length) { location.hash = "#/results"; return; }
    const qi = ORDER[S.pos], q = Q[qi], round = Math.floor(S.pos / ROUND), sec = SECTIONS[q.s];
    const side = q.type === "side", labels = side ? q.labels : LIKERT;
    const st = side ? STANCES.find((x) => x.id === q.tag) : null;
    const cur = S.ans[qi];
    const live = compute(S.ans);
    app.innerHTML = `<div class="page test">
      <div class="prog">${[...Array(ROUNDS)].map((_, r) => { const f = clamp((S.pos - r * ROUND) / ROUND, 0, 1); return `<div class="seg"><i style="width:${f * 100}%"></i></div>`; }).join("")}</div>
      <div class="prog-meta"><span>ROUND ${round + 1} / ${ROUNDS} · ${["FOUNDATIONS", "DEPTH", "HARD TRADE-OFFS"][round] || ""}</span><span>Q ${S.pos + 1} / ${Q.length}</span></div>
      <div class="card qcard swap">
        <div><span class="chip"><i style="background:${sec.color}"></i>${sec.name}${side ? " · Geopolitics" : ""}</span></div>
        <h2>${esc(q.t)}</h2>
        <div class="qn">Next checkpoint in ${ROUND - (S.pos % ROUND)} question${ROUND - (S.pos % ROUND) === 1 ? "" : "s"}</div>
      </div>
      <div class="answers ${side ? "side" : ""}" ${st ? `style="--sa:${st.colA};--sb:${st.colB}"` : ""}>
        ${labels.map((l, i) => `<button class="ans ${cur === i - 2 ? "sel" : ""}" data-v="${i - 2}"><span class="dot"></span><span>${esc(l)}</span><kbd>${i + 1}</kbd></button>`).join("")}
      </div>
      <div class="test-actions">
        <button class="linkbtn" id="back" ${S.pos === 0 ? "disabled style='opacity:.3'" : ""}>← Back</button>
        <div class="row" style="gap:6px">
          <button class="linkbtn" id="skip">Skip / not sure →</button>
          <button class="linkbtn" id="reset" style="color:var(--dim)">Restart</button>
        </div>
      </div>
      <div class="live" title="Live read (updates as you answer)">
        ${AXES.map((a) => `<div><div class="lt"><i style="left:${(live.scores[a.k] + 100) / 2}%;background:${live.scores[a.k] < 0 ? a.cn : a.cp}"></i></div>${a.name}</div>`).join("")}
      </div>
    </div>`;
    app.querySelectorAll(".ans").forEach((b) => b.addEventListener("click", () => answer(+b.dataset.v, b)));
    $("#back").onclick = () => { if (S.pos > 0) { S.pos--; save(); viewTest(); } };
    $("#skip").onclick = () => answer("skip");
    $("#reset").onclick = () => { if (confirm("Restart the test and clear all answers?")) { S = { ans: Array(Q.length).fill(null), pos: 0, done: 0 }; save(); viewTest(); } };
  }
  let busy = false;
  function answer(v, btn) {
    if (busy) return;
    const qi = ORDER[S.pos];
    S.ans[qi] = v;
    if (btn) { app.querySelectorAll(".ans").forEach((b) => b.classList.remove("sel")); btn.classList.add("sel"); }
    busy = true;
    setTimeout(() => {
      busy = false;
      S.pos++;
      if (S.pos % ROUND === 0 || S.pos >= Q.length) {
        S.done = Math.max(S.done, Math.ceil(S.pos / ROUND)); save();
        location.hash = S.pos >= Q.length ? "#/results" : `#/checkpoint/${S.pos / ROUND}`;
      } else { save(); viewTest(); }
    }, btn ? 170 : 0);
  }
  document.addEventListener("keydown", (e) => {
    if (!location.hash.startsWith("#/test") || e.metaKey || e.ctrlKey) return;
    if (e.key >= "1" && e.key <= "5") { const b = app.querySelectorAll(".ans")[+e.key - 1]; if (b) b.click(); }
    else if (e.key === "Backspace" || e.key === "ArrowLeft") { e.preventDefault(); $("#back")?.click(); }
    else if (e.key.toLowerCase() === "s" || e.key === "ArrowRight") $("#skip")?.click();
  });

  /* Results (also used for checkpoints and shared links) */
  function viewResults(mode, arg) {
    let R, ckpt = 0;
    if (mode === "shared") { R = decode(arg); if (!R) { app.innerHTML = `<div class="wrap empty"><h2>Invalid share link</h2><p class="muted">That result code couldn't be read.</p><a class="btn lime" href="#/test">Take the test</a></div>`; return; } }
    else {
      if (answeredCount() === 0) { app.innerHTML = `<div class="wrap empty page"><span class="eyebrow">No results yet</span><h2 style="font-size:40px;margin:16px 0">You haven't started.</h2><p class="muted">Answer at least 50 questions to unlock your first checkpoint.</p><br/><a class="btn lime" href="#/test">Start the test →</a></div>`; return; }
      R = compute(S.ans);
      ckpt = mode === "checkpoint" ? +arg : 0;
    }
    const done = mode === "shared" ? R.done : ckpt || Math.ceil(answeredCount() / ROUND);
    const ideos = nearest(IDEO, R.vec, 3), figs = nearest(FIG, R.vec, 6), ctrys = nearest(CTRY, R.vec, 3);
    const top = ideos[0].x, fam = FAM.find((f) => f.id === top.fam);
    const tf = figs[0];
    const showStances = R.stances.filter((s) => s.val !== null);
    const label = ckpt ? `CHECKPOINT ${ckpt} OF ${ROUNDS} · ${ckpt * ROUND} QUESTIONS` : mode === "shared" ? "SHARED RESULT" : `FULL RESULTS · ${answeredCount()} QUESTIONS ANSWERED`;
    const sentence = AXES.map((a) => { const v = R.scores[a.k]; return Math.abs(v) < 10 ? null : `${Math.abs(v) > 45 ? "strongly " : ""}${(v < 0 ? a.neg : a.pos).toLowerCase()}`; }).filter(Boolean);
    const shareUrl = `${location.origin}${location.pathname}#/r/${mode === "shared" ? arg : encode(R)}`;
    const planeItems = [...figItems(figs.map((f) => f.x)).map((x) => ({ ...x, label: x.name.split(" ").slice(-1)[0] })), ...ideoItems([top])];
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="res-hero">
        <div>
          <span class="eyebrow">${label}</span>
          <h1 style="color:${top.color}">${esc(top.name)}</h1>
          <p class="lead"><b style="color:var(--text)">${esc(top.tagline)}</b> ${sentence.length ? `Your profile reads as ${sentence.slice(0, -1).join(", ")}${sentence.length > 1 ? " and " : ""}${sentence.slice(-1)}.` : "Your profile sits close to the centre on every axis."}</p>
          <div class="precision">${ring(R.precision)}<div><b>${PREC_LABEL(R.precision)}</b><span class="muted">Precision ${R.precision}/100 · ${ckpt && ckpt < ROUNDS ? "another round will sharpen this" : done >= ROUNDS ? "maximum depth reached" : "keep going for more accuracy"}</span></div></div>
        </div>
        <div>${fingerprint(R.vec, top.color, top.pos)}<p class="muted mono" style="text-align:center;font-size:11px;margin:0">YOUR FINGERPRINT (solid) vs ${esc(top.name.toUpperCase())} (dashed)</p></div>
      </section>

      ${ckpt && ckpt < ROUNDS ? `<div class="ckpt-banner"><div><h3>Round ${ckpt} complete. Your read is ${PREC_LABEL(R.precision).toLowerCase()}.</h3><p class="muted" style="margin:4px 0 0">Round ${ckpt + 1} (${["", "Depth", "Hard trade-offs"][ckpt]}) asks ${ROUND} tougher questions and tightens your confidence bands.</p></div><div class="row"><a class="btn lime" href="#/test">Continue to Q${ckpt * ROUND + 1}–${Math.min((ckpt + 1) * ROUND, Q.length)} →</a><a class="btn ghost sm" href="#/results">Stop here</a></div></div>` : ""}

      <div class="grid g2" style="margin-top:30px">
        <div class="card"><div class="sec-head" style="margin-bottom:22px"><h3 style="font-size:22px">Your five axes</h3><span class="chip">Bands = confidence</span></div>
          <div class="bars">${AXES.map((a) => bipolar(a, R.scores[a.k], R.margin[a.k])).join("")}</div></div>
        <div class="card"><span class="eyebrow">Most similar figure</span>
          <div class="top-fig" style="margin:18px 0 10px">${avatar(tf.x, "big")}<div><h3>${esc(tf.x.name)}</h3><div class="muted">${esc(tf.x.role)} <span class="era ${tf.x.era}">${tf.x.era.toUpperCase()}</span></div><div class="mono" style="color:var(--lime);font-size:22px;font-weight:700;margin-top:6px">${tf.pct}% match</div></div></div>
          <p class="muted" style="font-size:15px">${esc(tf.x.blurb)}</p>
          <div style="margin-top:8px">${figs.slice(1).map((r) => matchRow(r)).join("")}</div>
        </div>
      </div>

      <div class="grid g2" style="margin-top:18px">
        <div class="card ideo-card"><div class="stripe" style="background:${top.color}"></div>
          <span class="eyebrow">Your ideology, explained</span>
          <h3>${esc(top.name)}</h3><p class="tag">${esc(top.tagline)}</p>
          <p class="muted">${esc(top.desc)}</p>
          <ul class="beliefs">${top.beliefs.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
          <p class="muted" style="font-size:14px"><b style="color:var(--text)">Key thinkers:</b> ${top.thinkers.map(esc).join(", ")}</p>
          <p class="muted" style="font-size:14px"><b style="color:var(--text)">Critics say:</b> ${esc(top.critique)}</p>
          <p class="muted" style="font-size:14px"><b style="color:var(--text)">Family:</b> ${esc(fam?.name || "")}</p>
          <a class="btn ghost sm" href="#/learn/${top.id}">Read the full profile →</a>
        </div>
        <div class="card">
          <span class="eyebrow">Ideology matches</span>
          <div style="margin:10px 0 24px">${ideos.map((r) => `<a href="#/learn/${r.x.id}" style="text-decoration:none"><div class="match"><div class="av" style="background:${r.x.color}">${initials(r.x.name)}</div><div><div class="nm">${esc(r.x.name)}</div><div class="rl">${esc(r.x.tagline)}</div></div><div class="pct">${r.pct}%<small>MATCH</small></div></div></a>`).join("")}</div>
          <span class="eyebrow">Closest countries</span>
          <div style="margin-top:10px">${ctrys.map((r) => `<div class="match"><div class="av" style="background:var(--ink-3);font-size:26px">${r.x.flag}</div><div><div class="nm">${esc(r.x.name)}</div><div class="rl">${esc(r.x.system)}</div></div><div class="pct">${r.pct}%<small>MATCH</small></div></div>`).join("")}</div>
        </div>
      </div>

      ${showStances.length ? `<div class="card" style="margin-top:18px"><div class="sec-head" style="margin-bottom:22px"><div><span class="eyebrow">World events</span><h3 style="font-size:26px;margin-top:8px">Your geopolitical stances</h3></div><p class="muted" style="max-width:420px;margin:0">Calculated from every question touching each conflict. These answers also feed your Geopolitics and Sovereignty axes.</p></div>
        <div class="grid g3">${showStances.map((s) => { const v = s.val, pct = Math.abs(v) * 50, lean = Math.abs(v) < 0.15 ? "Neutral" : `${Math.abs(v) > 0.6 ? "Strongly " : "Leans "}${v < 0 ? s.a : s.b}`;
          return `<div class="stance"><div class="h"><span style="color:${s.colA}">${s.a}</span><b>${s.title}</b><span style="color:${s.colB}">${s.b}</span></div><div class="t"><div class="c"></div><i style="${v < 0 ? `right:50%;width:${pct}%;background:${s.colA}` : `left:50%;width:${pct}%;background:${s.colB}`}"></i></div><div class="v">${lean.toUpperCase()}</div></div>`; }).join("")}</div></div>` : ""}

      <div class="card" style="margin-top:18px">
        <div class="sec-head" style="margin-bottom:16px"><div><span class="eyebrow">The map</span><h3 style="font-size:26px;margin-top:8px">You among your closest figures</h3></div>
          <div class="plane-ctrl" id="rp-ctrl">${axisSelect("rx", 0)}${axisSelect("ry", 1)}</div></div>
        <div class="grid g2" style="align-items:center"><div class="plane-wrap" id="rp-host"></div>
          <div><p class="muted">The classic political compass uses only these two axes. Switch them to see how your position changes across all five dimensions. Hover any dot for details.</p>
          <div class="legend"><span><i style="background:#C6FF3D"></i>You</span><span><i style="background:${top.color};border-radius:2px;transform:rotate(45deg)"></i>${esc(top.name)}</span><span><i style="background:linear-gradient(90deg,#FF3B5C,#2D6BFF)"></i>Figures (colour = economy)</span></div>
          <div class="row" style="margin-top:26px">
            <button class="btn sm" id="share">Copy share link</button>
            <a class="btn ghost sm" href="#/atlas">Open the full atlas →</a>
            ${mode !== "shared" ? `<button class="btn ghost sm" id="retake">Retake test</button>` : `<a class="btn ghost sm" href="#/test">Take it yourself</a>`}
          </div></div></div>
      </div>
    </div></div>`;
    const drawRP = () => { const xa = +$("#rx").value, ya = +$("#ry").value; $("#rp-host").innerHTML = plane("rp", { xa, ya, you: R.vec, items: planeItems }); bindPlane("rp", planeItems); };
    $("#rx").onchange = $("#ry").onchange = drawRP; drawRP();
    $("#share").onclick = () => { navigator.clipboard?.writeText(shareUrl).then(() => toast("Share link copied!"), () => prompt("Copy this link:", shareUrl)); };
    if ($("#retake")) $("#retake").onclick = () => { if (confirm("Clear all answers and start again?")) { S = { ans: Array(Q.length).fill(null), pos: 0, done: 0 }; save(); location.hash = "#/test"; } };
    if (mode !== "shared") store.set("pc_last", R.vec);
    animateMarkers();
  }
  const axisSelect = (id, sel) => `<select id="${id}" aria-label="${id.endsWith("x") ? "X" : "Y"} axis">${AXES.map((a, i) => `<option value="${i}" ${i === sel ? "selected" : ""}>${id.endsWith("x") ? "X" : "Y"}: ${a.name}</option>`).join("")}</select>`;

  function viewLearn() {
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero"><span class="eyebrow">Political education</span><h1>The ideology library</h1><p class="lead">Start with the big families and dimensions of political thought, then go deep on ${IDEO.length} specific ideologies, each mapped on all five Policompass axes.</p></section>
      <section class="block"><div class="sec-head"><h2>The big picture</h2></div>
        <div class="grid g3">${FAM.map((f) => `<div class="card fam"><div class="ico" style="color:${f.color}">${f.icon}</div><h3>${f.name}</h3><p>${esc(f.text)}</p><div class="sp">${esc(f.spans)}</div></div>`).join("")}</div></section>
      <section class="block"><div class="sec-head"><h2>Specific ideologies</h2><input class="search" id="isearch" placeholder="Search ideologies…"/></div>
        <div class="filters" id="ifil">${[["all", "All"], ["left", "Left"], ["right", "Right"], ["liberty", "Liberal / Centre / Libertarian"]].map(([k, n], i) => `<button data-f="${k}" class="${i ? "" : "on"}">${n}</button>`).join("")}</div>
        <div class="grid g4" id="igrid"></div></section>
      <section class="block card"><div class="sec-head"><div><span class="eyebrow">Ideology map</span><h3 style="font-size:26px;margin-top:8px">Every ideology on two axes</h3></div><div class="plane-ctrl">${axisSelect("lx", 0)}${axisSelect("ly", 1)}</div></div>
        <div style="max-width:720px;margin:0 auto" id="lp-host"></div><p class="muted" style="text-align:center;font-size:13px">Hover for details · double-click to open</p></section>
    </div></div>`;
    let f = "all", qs = "";
    const draw = () => {
      $("#igrid").innerHTML = IDEO.filter((i) => (f === "all" || i.fam === f || (f === "right" && i.fam === "right")) && (i.name + i.tagline).toLowerCase().includes(qs)).map((i) => `
        <a class="card ideo-tile" href="#/learn/${i.id}" style="--tc:${i.color}"><span class="chip" style="align-self:flex-start"><i style="background:${i.color}"></i>${(FAM.find((x) => x.id === i.fam) || {}).name}</span><h4>${esc(i.name)}</h4><p>${esc(i.tagline)}</p>
        <div class="mini">${AXES.map((a, k) => `<i title="${a.name}"><b style="left:${(i.pos[k] + 100) / 2}%;background:${i.pos[k] < 0 ? a.cn : a.cp}"></b></i>`).join("")}</div></a>`).join("") || `<p class="muted">No matches.</p>`;
    };
    $("#ifil").onclick = (e) => { if (e.target.dataset.f) { f = e.target.dataset.f; $("#ifil").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.target)); draw(); } };
    $("#isearch").oninput = (e) => { qs = e.target.value.toLowerCase(); draw(); };
    draw();
    const items = ideoItems(IDEO).map((i) => ({ ...i, label: i.name.length > 22 ? i.name.split(" ")[0] : i.name }));
    const you = store.get("pc_last", null);
    const dp = () => { $("#lp-host").innerHTML = plane("lp", { xa: +$("#lx").value, ya: +$("#ly").value, items, you }); bindPlane("lp", items); };
    $("#lx").onchange = $("#ly").onchange = dp; dp();
  }

  function viewIdeology(id) {
    const i = IDEO.find((x) => x.id === id);
    if (!i) { location.hash = "#/learn"; return; }
    const fam = FAM.find((f) => f.id === i.fam);
    const figs = FIG.map((x) => ({ x, d: dist(i.pos, x.pos) })).sort((a, b) => a.d - b.d).slice(0, 6).map((r) => ({ ...r, pct: matchPct(r.d) }));
    const ctrys = CTRY.map((x) => ({ x, d: dist(i.pos, x.pos) })).sort((a, b) => a.d - b.d).slice(0, 4).map((r) => ({ ...r, pct: matchPct(r.d) }));
    const near = IDEO.filter((x) => x.id !== id).map((x) => ({ x, d: dist(i.pos, x.pos) })).sort((a, b) => a.d - b.d).slice(0, 3);
    const you = store.get("pc_last", null);
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero"><a class="back" href="#/learn">← All ideologies</a><br/><br/><span class="chip"><i style="background:${i.color}"></i>${esc(fam?.name || "")}</span>
        <h1 style="color:${i.color}">${esc(i.name)}</h1><p class="lead" style="color:var(--text);font-weight:700">${esc(i.tagline)}</p></section>
      <div class="grid g2">
        <div class="card"><span class="eyebrow">Overview</span><p class="muted" style="font-size:17px">${esc(i.desc)}</p>
          <h4 style="margin-top:20px">Core beliefs</h4><ul class="beliefs">${i.beliefs.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
          <h4 style="margin-top:20px">Key thinkers & figures</h4><p class="muted">${i.thinkers.map(esc).join(" · ")}</p>
          <h4 style="margin-top:20px">Criticisms</h4><p class="muted">${esc(i.critique)}</p>
          <h4 style="margin-top:20px">Related ideologies</h4><div class="row" style="gap:8px;margin-top:8px">${near.map((n) => `<a class="chip" style="text-decoration:none" href="#/learn/${n.x.id}"><i style="background:${n.x.color}"></i>${esc(n.x.name)}</a>`).join("")}</div>
        </div>
        <div class="card"><span class="eyebrow">Position on the five axes</span><div class="bars" style="margin:20px 0 26px">${AXES.map((a, k) => bipolar(a, i.pos[k])).join("")}</div>
          ${fingerprint(i.pos, i.color, you)}${you ? `<p class="muted mono" style="text-align:center;font-size:11px">DASHED = YOUR LAST RESULT</p>` : ""}</div>
      </div>
      <div class="grid g2" style="margin-top:18px">
        <div class="card"><span class="eyebrow">Figures closest to this ideology</span><div style="margin-top:10px">${figs.map((r) => matchRow(r)).join("")}</div></div>
        <div class="card"><span class="eyebrow">Countries closest to this ideology</span><div style="margin-top:10px">${ctrys.map((r) => `<div class="match"><div class="av" style="background:var(--ink-3);font-size:26px">${r.x.flag}</div><div><div class="nm">${esc(r.x.name)}</div><div class="rl">${esc(r.x.system)}</div></div><div class="pct">${r.pct}%<small>FIT</small></div></div>`).join("")}</div>
          <p class="muted" style="font-size:13px;margin-top:16px">Country positions describe the current governing system and policy mix, not the views of its citizens.</p></div>
      </div>
    </div></div>`;
    animateMarkers();
  }

  function viewAtlas() {
    const you = store.get("pc_last", null);
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero"><span class="eyebrow">World atlas</span><h1>Leaders, thinkers<br/>& nations, mapped.</h1><p class="lead">${FIG.length} political figures and ${CTRY.length} countries plotted on all five Policompass axes. Choose any two dimensions and filter by era.${you ? " Your last result is shown in lime." : ""}</p></section>
      <div class="card">
        <div class="plane-ctrl">${axisSelect("ax", 0)}${axisSelect("ay", 1)}
          <label class="toggle"><input type="checkbox" id="tf" checked/> Figures</label>
          <label class="toggle"><input type="checkbox" id="tc"/> Countries</label>
          <label class="toggle"><input type="checkbox" id="ti"/> Ideologies</label>
          <select id="era"><option value="all">All eras</option><option value="present">Present</option><option value="past">Historical</option></select>
          <label class="toggle"><input type="checkbox" id="tl"/> Labels</label>
        </div>
        <div style="max-width:820px;margin:0 auto" id="at-host"></div>
        <div class="legend" style="justify-content:center"><span><i style="background:#FF3B5C"></i>Collective economics</span><span><i style="background:#2D6BFF"></i>Market economics</span><span>🏳️ Countries</span><span><i style="background:#fff;border-radius:2px;transform:rotate(45deg)"></i>Ideologies</span>${you ? `<span><i style="background:#C6FF3D"></i>You</span>` : ""}</div>
      </div>
      <section class="block" style="margin-top:50px"><div class="sec-head"><h2>Directory</h2><div class="row"><input class="search" id="fs" placeholder="Search people or countries…"/></div></div>
        <div class="filters" id="dfil"><button data-f="fig" class="on">Figures</button><button data-f="ctry">Countries</button></div>
        <div class="people" id="dir"></div></section>
    </div></div>`;
    const draw = () => {
      const era = $("#era").value, lab = $("#tl").checked;
      let items = [];
      if ($("#tf").checked) items.push(...figItems(FIG.filter((f) => era === "all" || f.era === era)).map((x) => ({ ...x, label: lab ? x.name.split(" ").slice(-1)[0] : "" })));
      if ($("#tc").checked) items.push(...ctryItems(CTRY).map((x) => ({ ...x, label: lab ? x.name : "" })));
      if ($("#ti").checked) items.push(...ideoItems(IDEO).map((x) => ({ ...x, label: lab ? x.name : "" })));
      $("#at-host").innerHTML = plane("at", { xa: +$("#ax").value, ya: +$("#ay").value, items, you, size: 700 }); bindPlane("at", items);
    };
    ["ax", "ay", "tf", "tc", "ti", "era", "tl"].forEach((id) => ($("#" + id).onchange = draw)); draw();
    let df = "fig", q = "";
    const dir = () => {
      const near = (p) => IDEO.map((x) => ({ x, d: dist(p, x.pos) })).sort((a, b) => a.d - b.d)[0].x.name;
      $("#dir").innerHTML = (df === "fig" ? FIG : CTRY).filter((x) => x.name.toLowerCase().includes(q)).map((x) => df === "fig"
        ? `<div class="card person">${avatar(x)}<div><b>${esc(x.name)}<span class="era ${x.era}">${x.era.toUpperCase()}</span></b><small>${esc(x.flag)} ${esc(x.role)}</small><small style="color:var(--text);margin-top:6px">${esc(x.blurb)}</small><small style="color:var(--lime);margin-top:6px">≈ ${esc(near(x.pos))}</small></div></div>`
        : `<div class="card person"><div class="av" style="background:var(--ink-3);font-size:24px">${x.flag}</div><div><b>${esc(x.name)}</b><small>${esc(x.system)}</small><small style="color:var(--lime);margin-top:6px">≈ ${esc(near(x.pos))}</small></div></div>`).join("");
    };
    $("#dfil").onclick = (e) => { if (e.target.dataset.f) { df = e.target.dataset.f; $("#dfil").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.target)); dir(); } };
    $("#fs").oninput = (e) => { q = e.target.value.toLowerCase(); dir(); };
    dir();
  }

  function viewAbout() {
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero" style="display:grid;grid-template-columns:1fr auto;gap:30px;align-items:end"><div><span class="eyebrow">About Policompass</span><h1>Made by <span class="m3">M3</span>.</h1><p class="lead">Policompass is an independent project that aims to show people their politics in more depth than a two-line chart ever could, and to teach along the way.</p></div><div class="m3-badge" aria-hidden="true">M3</div></section>
      <div class="grid g2">
        <div class="card prose">
          <h3 style="margin-top:0">Why build another compass?</h3>
          <p>The classic political compass squeezes everything into two lines: left vs right and libertarian vs authoritarian. But much of modern politics happens elsewhere: culture wars, nationalism vs globalism, and which side of a world conflict you're on. Two people at the same point on the old chart can disagree on Ukraine, immigration and religion.</p>
          <p>Policompass measures five independent dimensions, adds live tracking of where you stand on major world events, and shows how sure it is about each result.</p>
          <h3>How the scoring works</h3>
          <p>Each of the ${Q.length} statements carries weights on one or more axes. "Strongly agree" counts as +2 and "strongly disagree" as −2, multiplied by each weight. Your score on an axis is your weighted total divided by the maximum possible, so it runs from −100 to +100. Skipped questions don't count.</p>
          <p><b style="color:var(--text)">Precision:</b> your confidence band (±) narrows with the square root of how much evidence each axis has. That's why each 50-question round makes your result sharper, moving from a "rough read" to "high definition".</p>
          <p><b style="color:var(--text)">Matching:</b> ideologies, figures and countries are archetypes positioned on all five axes. We find the closest by five-dimensional distance. Raw averages tend to bunch toward the centre, so your scores are stretched slightly before comparison.</p>
        </div>
        <div class="card prose">
          <h3 style="margin-top:0">The five axes</h3>
          ${AXES.map((a) => `<p><b style="color:${a.cn}">${a.neg}</b> ↔ <b style="color:${a.cp}">${a.pos}</b>: <span style="color:var(--text)">${a.name}.</span> ${{ e: "Who should own and direct economic life: the community or the market?", a: "How much power should the state hold over individuals: speech, surveillance, policing and emergency powers?", s: "Should moral and cultural norms evolve, or be conserved?", w: "Should loyalty and decision-making sit with the nation or with international institutions and humanity at large?", g: "Do you back the US-led Western order, or a multipolar world balanced by China, Russia and the Global South? The centre means neutrality." }[a.k]}</p>`).join("")}
          <h3>An honest disclaimer</h3>
          <p>No quiz can capture a person. Positions of figures and countries are editorial estimates based on public records, policies and rhetoric, and reasonable people will disagree with some of them. Use Policompass to start conversations and learn, not to label people.</p>
          <h3>Privacy</h3>
          <p>Your answers never leave your device. They're stored only in your browser. Share links contain just your five scores.</p>
        </div>
      </div>
      <div class="card" style="margin-top:18px;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap"><div><span class="eyebrow">Roadmap</span><h3 style="font-size:22px;margin-top:8px">Coming next: the Religion module, accounts, friend comparisons</h3></div><a class="btn lime" href="#/test">Take the test →</a></div>
    </div></div>`;
  }

  function viewAccount() {
    app.innerHTML = `<div class="page"><div class="wrap construct">
      <span class="eyebrow">Accounts</span>
      <h1 style="font-size:clamp(38px,7vw,80px);font-weight:900;margin:16px 0">Under construction</h1>
      <div class="tape"></div>
      <p class="lead" style="margin:0 auto">We're building Policompass accounts so you can save results across devices, track how your views change over time and compare fingerprints with friends.</p>
      <div class="fake-form" aria-hidden="true"><input placeholder="Email address" disabled/><input placeholder="Password" type="password" disabled/><button class="btn" disabled style="justify-content:center">Sign in</button></div>
      <div class="grid g3" style="margin-top:50px;text-align:left">
        ${[["Save your history", "Track how your fingerprint shifts after elections, wars and life changes."], ["Compare with friends", "Overlay fingerprints and see exactly where you agree and clash."], ["Religion module", "A fourth lens on faith, secularism and the sacred in public life."]].map(([t, d]) => `<div class="card"><span class="chip">Soon</span><h4 style="font-size:17px;margin:14px 0 6px">${t}</h4><p class="muted" style="margin:0;font-size:15px">${d}</p></div>`).join("")}
      </div>
      <p class="muted" style="margin-top:36px">In the meantime, your progress is saved automatically in this browser.</p>
      <a class="btn lime" href="#/test">Continue the test →</a>
    </div></div>`;
  }

  /* ───── Router ───── */
  function route() {
    const h = location.hash.replace(/^#\/?/, "");
    const [r, arg] = h.split("/");
    document.body.classList.remove("nav-open"); tip.classList.remove("on");
    document.querySelectorAll(".nav-links a").forEach((a) => a.classList.toggle("on", a.dataset.r === (r === "checkpoint" || r === "results" ? "test" : r)));
    window.scrollTo(0, 0);
    switch (r) {
      case "test": viewTest(); break;
      case "checkpoint": viewResults("checkpoint", arg); break;
      case "results": viewResults("full"); break;
      case "r": viewResults("shared", arg); break;
      case "learn": arg ? viewIdeology(arg) : viewLearn(); break;
      case "atlas": viewAtlas(); break;
      case "about": viewAbout(); break;
      case "account": viewAccount(); break;
      default: viewHome();
    }
    const titles = { test: "Test", learn: "Ideologies", atlas: "World Atlas", about: "About", account: "Account", results: "Your Results", checkpoint: "Checkpoint" };
    document.title = titles[r] ? `${titles[r]} · Policompass` : "Policompass: Find your place in the political world";
  }
  addEventListener("hashchange", route);
  route();
})();
