/* Policompass: extra pages (countries, issues, glossary, history, sources, privacy, terms). Built by M3. */
(() => {
  const P = window.PC;
  if (!P) return;
  const { ENT, AXES, TOPICS, esc, $, app, avatar, matchRow, nearestMe, stretch, matchPct, myDist, conflictFor, confTag, getEx, store, flagSrc, bipolar, govBlock, posColor, clamp } = P;
  const you = () => { const v = store.get("pc_last", null); return v ? stretch(v) : null; };
  const page = (inner) => (app.innerHTML = `<div class="page"><div class="wrap">${inner}</div></div>`);
  const sameFlag = (a, b) => a && b && flagSrc(a) === flagSrc(b);
  const slug = (s) => encodeURIComponent(s);

  /* ───── Issues: where every party stands ───── */
  // w = weights on [economy, authority, ethics, sovereignty, geopolitics]; a positive score means "for".
  const ISSUES = [
    ...TOPICS.map((t) => ({ id: t.id, name: t.name, w: t.w, topic: true })),
    { id: "health", name: "Universal public healthcare", w: [-0.9, 0, -0.1, 0, 0], q: "Should healthcare be paid for by the state and free for everyone?" },
    { id: "taxrich", name: "Higher taxes on the rich", w: [-1, 0, 0, 0, 0], q: "Should the wealthiest pay a much bigger share of tax?" },
    { id: "abortion", name: "Legal abortion", w: [0, -0.2, -1, 0, 0], q: "Should abortion be legal in most cases?" },
    { id: "ssm", name: "Same-sex marriage", w: [0, -0.1, -1, 0, 0], q: "Should same-sex couples be able to marry?" },
    { id: "guns", name: "Gun ownership rights", w: [0.2, -0.6, 0.4, 0, 0], q: "Should citizens be free to own firearms?" },
    { id: "death", name: "The death penalty", w: [0, 0.5, 0.5, 0.1, 0], q: "Should the worst crimes be punishable by death?" },
    { id: "drugs", name: "Legalising drugs", w: [0, -0.6, -0.6, 0, 0], q: "Should recreational drugs be legal and regulated?" },
    { id: "surv", name: "State surveillance powers", w: [0, 1, 0, 0.1, 0], q: "Should the state be able to monitor communications to fight crime and terrorism?" },
    { id: "union", name: "Regional integration (e.g. EU)", w: [0, 0, 0, -1, 0], q: "Should countries pool sovereignty in unions like the EU?" },
    { id: "ukraine", name: "Backing Ukraine against Russia", w: [0, 0, 0, 0, -1], q: "Should the West arm and fund Ukraine?" },
    { id: "china", name: "Closer ties with China", w: [0.1, 0, 0, 0, 0.9], q: "Should countries prioritise trade and partnership with China?" },
  ];
  const stanceOn = (iss, pos) => Math.round(clamp(iss.w.reduce((a, w, i) => a + w * pos[i], 0) * 1.25, -100, 100));
  const word = (v) => (v <= -55 ? "Strongly against" : v <= -15 ? "Against" : v < 15 ? "Mixed" : v < 55 ? "For" : "Strongly for");
  function myStance(iss) {
    const ex = getEx(), Y = you();
    if (iss.topic && ex) { const i = TOPICS.findIndex((t) => t.id === iss.id); if (i >= 0 && ex.t[i] !== null) return ex.t[i]; }
    return Y ? stanceOn(iss, Y) : null;
  }
  const bar = (v, color) => `<span class="sbar"><span class="c"></span><i style="${v < 0 ? `right:50%;width:${-v / 2}%` : `left:50%;width:${v / 2}%`};background:${color || (v < 0 ? "var(--neg)" : "var(--pos)")}"></i></span>`;

  function viewIssues(id) {
    if (id) return viewIssue(id);
    page(`<section class="detail-hero"><span class="eyebrow">Issues</span><h1>Where everyone stands</h1>
      <p class="lead">Pick an issue to see where ${ENT.p.length} parties around the world stand on it, and where you stand.</p></section>
      <div class="grid g3">${ISSUES.map((iss) => {
        const ps = ENT.p.map((p) => stanceOn(iss, p.pos)), forN = ps.filter((v) => v >= 15).length, agN = ps.filter((v) => v <= -15).length, m = myStance(iss);
        return `<a class="card issue-card" href="#/issues/${iss.id}"><span class="eyebrow">Issue</span><h3>${esc(iss.name)}</h3>
          <div class="split"><i class="for" style="flex:${forN}"></i><i class="mid" style="flex:${ps.length - forN - agN}"></i><i class="ag" style="flex:${agN}"></i></div>
          <p class="small muted">${forN} parties for · ${agN} against${m !== null ? ` · <b>You: ${word(m).toLowerCase()}</b>` : ""}</p></a>`;
      }).join("")}</div>`);
  }
  function viewIssue(id) {
    const iss = ISSUES.find((x) => x.id === id);
    if (!iss) { location.hash = "#/issues"; return; }
    const countries = [...new Set(ENT.p.map((p) => p.sub))].sort();
    const m = myStance(iss);
    page(`<section class="detail-hero"><a class="back" href="#/issues">← All issues</a><span class="eyebrow">Issue</span><h1>${esc(iss.name)}</h1>
      ${iss.q ? `<p class="lead">${esc(iss.q)}</p>` : `<p class="lead">How strongly each party supports ${esc(iss.name.toLowerCase())}.</p>`}
      ${m !== null ? `<div class="you-stance card"><b>You</b>${bar(m, "var(--you)")}<span>${word(m)}</span></div>` : `<p class="muted small">Take the test to see your own position on this issue.</p>`}</section>
      <div class="toolbar"><select id="ic"><option value="">All countries</option>${countries.map((c) => `<option>${esc(c)}</option>`).join("")}</select>
        <div class="tabs" id="isort" style="margin:0"><button class="on" data-s="for">Most for</button><button data-s="against">Most against</button>${m !== null ? `<button data-s="me">Closest to me</button>` : ""}</div></div>
      <div class="card"><div id="ilist"></div></div>
      <p class="muted small" style="margin-top:14px">Positions on single issues are estimated from each party's five-axis profile, so treat them as a guide rather than a voting record. <a href="#/sources">How we estimate</a>.</p>`);
    let sort = "for";
    const draw = () => {
      const c = $("#ic").value;
      let rows = ENT.p.filter((p) => !c || p.sub === c).map((p) => ({ p, v: stanceOn(iss, p.pos) }));
      rows.sort((a, b) => (sort === "for" ? b.v - a.v : sort === "against" ? a.v - b.v : Math.abs(a.v - m) - Math.abs(b.v - m)));
      $("#ilist").innerHTML = rows.map(({ p, v }) => `<a class="irow" href="#/compare/${you() ? "me" : "-"}/${p.tok}">${avatar(p, "sm")}<div class="mt"><div class="nm">${esc(p.name)}</div><div class="rl">${esc(p.sub)}</div></div>${bar(v)}<span class="iv">${word(v)}</span></a>`).join("");
    };
    $("#ic").onchange = draw;
    $("#isort").onclick = (e) => { if (!e.target.dataset.s) return; sort = e.target.dataset.s; $("#isort").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.target)); draw(); };
    draw();
  }

  /* ───── Countries ───── */
  function viewCountries() {
    const Y = you();
    const sorted = (list) => (Y ? list.map((x) => ({ x, pct: matchPct(myDist(Y, x)) })).sort((a, b) => b.pct - a.pct) : list.map((x) => ({ x, pct: null })).sort((a, b) => a.x.name.localeCompare(b.x.name)));
    const tile = ({ x, pct }) => `<a class="card ctile" href="#/country/${slug(x.name)}">${avatar(x)}<div class="mt"><div class="nm">${esc(x.name)}</div><div class="rl">${esc(x.kind === "hist" ? x.years : x.system)}</div></div>${pct !== null ? `<b class="cp">${pct}%</b>` : ""}</a>`;
    page(`<section class="detail-hero"><span class="eyebrow">Countries</span><h1>Countries, past and present</h1>
      <p class="lead">${ENT.c.length} countries today and ${ENT.h.length} historical states. Open one to see its parties, leaders and system of government.${Y ? " Sorted by how well each fits you." : ""}</p></section>
      <div class="toolbar"><input class="search" id="cs" placeholder="Search countries…"/></div>
      <h3 class="sub-h">Today</h3><div class="ctiles" id="cnow">${sorted(ENT.c).map(tile).join("")}</div>
      <h3 class="sub-h">In history</h3><div class="ctiles" id="cpast">${sorted(ENT.h).map(tile).join("")}</div>`);
    $("#cs").oninput = (e) => { const q = e.target.value.toLowerCase(); app.querySelectorAll(".ctile").forEach((t) => (t.hidden = !t.textContent.toLowerCase().includes(q))); };
  }
  function viewCountry(name) {
    const x = ENT.c.find((c) => c.name === name) || ENT.h.find((c) => c.name === name);
    const parties = ENT.p.filter((p) => p.sub === name), past = ENT.q.filter((p) => p.country === name);
    if (!x && !parties.length && !past.length) { location.hash = "#/countries"; return; }
    const Y = you(), ex = getEx();
    const ranked = (list) => (Y ? list.map((p) => ({ x: p, pct: matchPct(myDist(Y, p, ex)), conf: conflictFor(p, ex) })).sort((a, b) => b.pct - a.pct) : list.map((p) => ({ x: p, pct: "–" })));
    const flag = x ? x.flag : (parties[0] || past[0]).flag;
    const figs = ENT.f.filter((f) => sameFlag(f.flag, flag));
    const states = ENT.h.filter((h) => h !== x && sameFlag(h.flag, flag));
    const c = x && x.conf && conflictFor(x, ex);
    page(`<section class="detail-hero country-hero"><a class="back" href="#/countries">← All countries</a>
        <div class="row" style="gap:18px;align-items:center">${x ? avatar(x, "lg") : ""}<div><span class="eyebrow">${x && x.kind === "hist" ? `Historical state · ${esc(x.years)}` : "Country"}</span><h1>${esc(name)}</h1></div></div>
        ${x ? `<p class="lead">${esc(x.system)}</p>` : ""}
        ${x && Y ? `<div class="row"><span class="chip big">${matchPct(myDist(Y, x, ex))}% match with you</span><a class="btn sm" href="#/compare/me/${x.tok}">Compare in detail</a></div>` : ""}
        ${c ? `<p>${confTag(c)} <span class="muted small">${esc(c.why)}</span></p>` : ""}</section>
      ${x ? `<div class="grid g2"><section class="card sec"><span class="eyebrow">Position on the five axes</span><div class="bars">${AXES.map((a, i) => bipolar(a, x.pos[i])).join("")}</div></section>
        <section class="card sec">${govBlock(x.pos, true).replace("Ideal government", "Its system, in policy terms")}</section></div>` : ""}
      ${parties.length ? `<section class="card sec"><div class="sec-head"><div><span class="eyebrow">Parties</span><h3>${parties.length} parties in ${esc(name)}</h3></div></div>${ranked(parties).map((r) => matchRow(r)).join("")}</section>` : ""}
      ${past.length ? `<section class="card sec"><span class="eyebrow">Historical parties</span>${ranked(past).map((r) => matchRow(r)).join("")}</section>` : ""}
      ${figs.length ? `<section class="sec"><div class="sec-head"><div><span class="eyebrow">People</span><h3>Political figures from ${esc(name)}</h3></div></div><div class="people">${figs.map((f) => `<a class="card person" href="#/compare/${Y ? "me" : "-"}/${f.tok}">${avatar(f)}<div><b>${esc(f.name)} ${P.eraTag(f)}</b><small>${esc(f.role)}</small></div></a>`).join("")}</div></section>` : ""}
      ${states.length ? `<section class="card sec"><span class="eyebrow">Earlier regimes</span>${ranked(states).map((r) => matchRow(r)).join("")}</section>` : ""}`);
  }

  /* ───── Glossary ───── */
  function viewGlossary() {
    const terms = Object.entries(P.GLOSS).sort((a, b) => a[0].localeCompare(b[0]));
    page(`<section class="detail-hero"><span class="eyebrow">Glossary</span><h1>Political terms, explained</h1><p class="lead">${terms.length} terms that come up in the test, in plain English.</p></section>
      <div class="toolbar"><input class="search" id="gs" placeholder="Search terms…"/></div>
      <div class="gloss-list">${terms.map(([k, v]) => `<div class="card gterm"><b>${esc(k.length <= 4 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1))}</b><p>${esc(v)}</p></div>`).join("")}</div>`);
    $("#gs").oninput = (e) => { const q = e.target.value.toLowerCase(); app.querySelectorAll(".gterm").forEach((t) => (t.hidden = !t.textContent.toLowerCase().includes(q))); };
  }

  /* ───── History of your own results (this device only) ───── */
  function viewHistory() {
    const H = store.get("pc_history", []).slice().reverse();
    if (!H.length) { page(`<div class="empty"><span class="eyebrow">History</span><h2>No results yet</h2><p class="muted">Each time you finish a round or a test, it is saved here on this device so you can see how your views change.</p><a class="btn primary" href="#/test">Take the test</a></div>`); return; }
    const first = H[H.length - 1], last = H[0];
    page(`<section class="detail-hero"><span class="eyebrow">History</span><h1>How your views have moved</h1>
      <p class="lead">${H.length} saved result${H.length === 1 ? "" : "s"} on this device.${H.length > 1 ? " Below: the change from your first result to your latest." : ""}</p></section>
      ${H.length > 1 ? `<section class="card sec"><div class="bars">${AXES.map((a, i) => { const d = last.vec[i] - first.vec[i];
        return `<div class="hchg"><span>${a.name}</span>${bar(clamp(d, -100, 100), d < 0 ? a.cn : a.cp)}<b>${d > 0 ? "+" : ""}${d} ${Math.abs(d) < 5 ? "· steady" : `toward ${(d < 0 ? a.neg : a.pos).toLowerCase()}`}</b></div>`; }).join("")}</div>
        ${first.code && last.code ? `<a class="btn sm" href="#/compare/r.${first.code}/r.${last.code}">Compare first and latest</a>` : ""}</section>` : ""}
      <section class="card sec">${H.map((h) => `<div class="hrow"><div class="mt"><div class="nm">${esc(h.name)}</div><div class="rl">${new Date(h.t).toLocaleString()} · ${h.n} answers · ${h.mode === "quick" ? "quick test" : "full test"}</div></div>
        <div class="mini-axes">${AXES.map((a, i) => `<i title="${a.name}: ${h.vec[i]}"><b style="left:${(h.vec[i] + 100) / 2}%;background:${h.vec[i] < 0 ? a.cn : a.cp}"></b></i>`).join("")}</div>
        ${h.code ? `<a class="btn sm ghost" href="#/r/${h.code}">${P.fmtCode(h.code)}</a>` : ""}</div>`).join("")}
        <button class="linkbtn dim" id="hclear">Clear history</button></section>`);
    $("#hclear").onclick = () => { if (confirm("Delete your saved history on this device?")) { store.set("pc_history", []); viewHistory(); } };
  }

  /* ───── Sources, privacy, terms ───── */
  const wiki = (t) => `https://en.wikipedia.org/wiki/${encodeURIComponent(t.replace(/ /g, "_"))}`;
  function viewSources() {
    const flagged = [...ENT.p, ...ENT.q, ...ENT.f, ...ENT.c, ...ENT.h].filter((x) => x.conf);
    page(`<section class="detail-hero"><span class="eyebrow">Sources & methodology</span><h1>Where the numbers come from</h1>
      <p class="lead">Every figure, party and country on Policompass has a position on five axes. Here is how those positions are set, and what they rest on.</p></section>
      <div class="grid g2">
        <div class="card prose"><h3>How positions are estimated</h3>
          <p>Positions are editorial estimates on a scale from −100 to +100 per axis. For parties we start from their current manifesto and voting record, and cross-check against expert surveys where they exist. For figures we use their record in office and their own statements. For countries we look at how the state actually governs, not only its constitution. Historical states are judged against the blocs of their own era.</p>
          <p>Positions on single issues (the Issues pages) and on the five general stances are <b>derived</b> from the five-axis profile with a fixed formula, so they are a guide, not a voting record.</p>
          <h3>Reference sources</h3>
          <ul class="beliefs">
            <li><a href="https://www.chesdata.eu/" target="_blank" rel="noopener">Chapel Hill Expert Survey</a>: expert placements of European parties.</li>
            <li><a href="https://manifesto-project.wzb.eu/" target="_blank" rel="noopener">Manifesto Project</a>: coded party manifestos from over 50 countries.</li>
            <li><a href="https://v-dem.net/" target="_blank" rel="noopener">V-Dem</a> and <a href="https://freedomhouse.org/" target="_blank" rel="noopener">Freedom House</a>: how free and democratic each country is.</li>
            <li>Party manifestos, official websites and parliamentary voting records.</li>
            <li>Encyclopaedia entries (Wikipedia) for history, leaders and party background.</li>
          </ul>
          <h3>Found a mistake?</h3><p>Positions get revised as parties change. If something looks wrong, tell us what and why, with a source.</p></div>
        <div class="card prose"><h3>Hostility-to-religion flags</h3>
          <p>If you tell us your religion, anyone with a documented record of hostility toward it is flagged and drops down your matches. We only flag concrete platforms, laws or persecution, never vague rhetoric. Each flag and its basis:</p>
          <div class="src-list">${flagged.map((x) => `<div class="src"><b><a href="${wiki(x.wiki || x.name)}" target="_blank" rel="noopener">${esc(x.name)}</a></b>${Object.entries(x.conf).map(([r, why]) => `<span><em>${esc(r === "all" ? "All religions" : P.relName(r) || r)}:</em> ${esc(why)}</span>`).join("")}</div>`).join("")}</div></div>
      </div>`);
  }
  function viewPrivacy() {
    page(`<section class="detail-hero"><span class="eyebrow">Privacy</span><h1>Privacy policy</h1><p class="lead">Short version: your answers never leave your device unless you share them.</p></section>
      <div class="card prose narrow">
        <h3>What we store</h3><p>Your answers, results, general stances, religion (if you give it) and result history are saved in your browser's local storage on your own device. We do not have a server that receives them, and we cannot see them.</p>
        <h3>Share links and codes</h3><p>A share link or 7-character code contains only your five axis scores and how many rounds you finished. It never contains your individual answers, your stances or your religion.</p>
        <h3>Third parties</h3><p>Portraits and logos are loaded from Wikipedia and Wikimedia Commons, flags from flagcdn.com and fonts from Google Fonts. Loading them means those services see your IP address, as with any website that embeds images or fonts.</p>
        <h3>Analytics</h3><p>We may use privacy-friendly, cookie-free visit counts (Vercel Web Analytics) to see which pages are used. These do not identify you.</p>
        <h3>Deleting your data</h3><p>Use "Restart" in the test, "Clear history" on the history page, or clear this site's data in your browser settings.</p>
        <p class="muted small">Last updated December 2026.</p></div>`);
  }
  function viewTerms() {
    page(`<section class="detail-hero"><span class="eyebrow">Terms</span><h1>Terms of use</h1></section>
      <div class="card prose narrow">
        <h3>For education and discussion</h3><p>Policompass is a free educational tool. Results are an approximation based on your answers and on editorial estimates of public figures, parties and countries. They are not a professional assessment and should not be used to label or judge anyone.</p>
        <h3>No affiliation</h3><p>Policompass is independent and not affiliated with, funded by or endorsing any party, candidate or government. Names and logos belong to their owners and are shown for identification only.</p>
        <h3>Accuracy</h3><p>We try to keep positions accurate and up to date, but politics changes quickly and we make no guarantee. See <a href="#/sources">Sources & methodology</a>.</p>
        <h3>Fair use</h3><p>You are welcome to share your results and link to the site. Please don't copy the question bank or data wholesale.</p>
        <p class="muted small">Last updated December 2026.</p></div>`);
  }

  window.PC_ROUTES = { issues: viewIssues, countries: viewCountries, country: viewCountry, glossary: viewGlossary, history: viewHistory, sources: viewSources, privacy: viewPrivacy, terms: viewTerms };
  window.PC_TITLES = { issues: "Issues", countries: "Countries", country: "Country", glossary: "Glossary", history: "My history", sources: "Sources & methodology", privacy: "Privacy", terms: "Terms" };
  window.PC_ISSUES = ISSUES;
})();
