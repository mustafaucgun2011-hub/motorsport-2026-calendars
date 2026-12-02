/* Policompass accounts (groundwork).
   Off by default: nothing here runs until js/config.js has a Supabase URL + anon key AND either
   accountsEnabled is true or the visitor opened the site once with ?accounts=beta.
   When live it: replaces the "under construction" account page with sign-in / sign-up,
   lists the user's saved results, and adds a "Save to my account" button on result pages. */
(() => {
  const cfg = window.PC_CONFIG || {};
  const configured = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
  try {
    const q = new URLSearchParams(location.search).get("accounts");
    if (q === "beta") localStorage.setItem("pc_accounts_beta", "1");
    if (q === "off") localStorage.removeItem("pc_accounts_beta");
  } catch {}
  let beta = false;
  try { beta = localStorage.getItem("pc_accounts_beta") === "1"; } catch {}
  const live = configured && (cfg.accountsEnabled || beta);
  window.PC_ACCOUNTS = { configured, live };
  if (!live) return;

  const SDK = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
  const AXES = [["economy", "Economy", "#FF3B5C", "#2D6BFF"], ["authority", "Authority", "#C6FF3D", "#A855F7"], ["ethics", "Ethics", "#22D3EE", "#FFB020"], ["sovereignty", "Sovereignty", "#14B8A6", "#F97316"], ["geopolitics", "Geopolitics", "#4F7CFF", "#FF5A36"]];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const app = document.getElementById("app");
  const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  let sb = null, user = null;

  const ready = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SDK; s.async = true;
    s.onload = () => {
      sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
      sb.auth.getSession().then(({ data }) => { user = data.session?.user || null; resolve(); });
      sb.auth.onAuthStateChange((_e, session) => { user = session?.user || null; refresh(); });
    };
    s.onerror = () => reject(new Error("Could not load the account service."));
    document.head.appendChild(s);
  });

  const route = () => location.hash.replace(/^#\/?/, "").split("/")[0];
  function refresh() {
    if (route() === "account") renderAccount();
    const acc = document.querySelector('.nav-links a[data-r="account"]');
    if (acc) acc.textContent = user ? "My account" : "Sign in";
  }

  /* ───── Account page ───── */
  async function renderAccount() {
    app.innerHTML = `<div class="page"><div class="wrap construct"><span class="eyebrow">Accounts · beta</span><h1 style="font-size:40px;margin:16px 0">Loading…</h1></div></div>`;
    try { await ready; } catch (e) { app.innerHTML = `<div class="page"><div class="wrap construct"><h1 style="font-size:40px">Accounts unavailable</h1><p class="lead" style="margin:16px auto">${esc(e.message)}</p></div></div>`; return; }
    if (route() !== "account") return;
    user ? renderDashboard() : renderAuthForm("in");
  }

  function renderAuthForm(mode, msg = "", isErr = false) {
    const up = mode === "up";
    app.innerHTML = `<div class="page"><div class="wrap" style="max-width:480px;padding-top:60px">
      <span class="eyebrow">Accounts · beta</span>
      <h1 style="font-size:clamp(34px,6vw,52px);font-weight:900;margin:14px 0 10px">${up ? "Create your account" : "Welcome back"}</h1>
      <p class="muted" style="margin:0 0 26px">${up ? "Save every result and watch your fingerprint change over time." : "Sign in to see your saved results."}</p>
      <form class="card" id="pc-auth" style="display:grid;gap:12px">
        ${up ? `<input class="search" name="name" placeholder="Display name" maxlength="40" autocomplete="nickname"/>` : ""}
        <input class="search" name="email" type="email" placeholder="Email address" required autocomplete="email"/>
        <input class="search" name="password" type="password" placeholder="Password (8+ characters)" minlength="8" required autocomplete="${up ? "new-password" : "current-password"}"/>
        <button class="btn lime" style="justify-content:center" type="submit">${up ? "Create account" : "Sign in"}</button>
        ${msg ? `<p style="margin:0;font-size:14px;color:${isErr ? "#FF8A9E" : "#C6FF3D"}">${esc(msg)}</p>` : ""}
      </form>
      <p class="muted" style="text-align:center;margin-top:18px">${up ? "Already have an account?" : "New to Policompass?"} <button class="linkbtn" id="pc-swap" style="color:var(--lime)">${up ? "Sign in" : "Create one"}</button></p>
    </div></div>`;
    document.getElementById("pc-swap").onclick = () => renderAuthForm(up ? "in" : "up");
    document.getElementById("pc-auth").onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target), email = f.get("email"), password = f.get("password");
      const btn = e.target.querySelector("button[type=submit]"); btn.disabled = true;
      const res = up
        ? await sb.auth.signUp({ email, password, options: { data: { display_name: f.get("name") || "" }, emailRedirectTo: location.origin + "/#/account" } })
        : await sb.auth.signInWithPassword({ email, password });
      btn.disabled = false;
      if (res.error) return renderAuthForm(mode, res.error.message, true);
      if (up && !res.data.session) return renderAuthForm("in", "Check your inbox to confirm your email, then sign in.");
      user = res.data.session?.user || res.data.user || null;
      refresh();
    };
  }

  async function renderDashboard() {
    const [{ data: profile }, { data: rows, error }] = await Promise.all([
      sb.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
      sb.from("results").select("id,created_at,economy,authority,ethics,sovereignty,geopolitics,questions_answered,ideology").order("created_at", { ascending: false }).limit(50),
    ]);
    if (route() !== "account") return;
    const name = profile?.display_name || user.email;
    app.innerHTML = `<div class="page"><div class="wrap">
      <section class="detail-hero" style="display:flex;justify-content:space-between;align-items:end;gap:20px;flex-wrap:wrap">
        <div><span class="eyebrow">My account · beta</span><h1>${esc(name)}</h1><p class="muted" style="margin:0">${esc(user.email)}</p></div>
        <div class="row"><a class="btn lime sm" href="#/test">Take the test</a><button class="btn ghost sm" id="pc-out">Sign out</button></div>
      </section>
      <div class="card"><div class="sec-head" style="margin-bottom:10px"><h3 style="font-size:22px">Saved results</h3><span class="chip">${rows ? rows.length : 0} saved</span></div>
        ${error ? `<p style="color:#FF8A9E">${esc(error.message)}</p>` : !rows.length ? `<p class="muted">Nothing saved yet. Finish a checkpoint and press <b style="color:var(--text)">Save to my account</b>.</p>` :
          rows.map((r) => `<div class="match" style="flex-wrap:wrap">
            <div style="min-width:180px"><div class="nm">${esc(r.ideology || "Result")}</div><div class="rl">${new Date(r.created_at).toLocaleString()} · ${r.questions_answered} questions</div></div>
            <div style="flex:1;min-width:220px;display:grid;grid-template-columns:repeat(5,1fr);gap:6px">${AXES.map(([k, n, cn, cp]) => `<div title="${n}: ${r[k]}" style="font:10px var(--mono);color:var(--dim);text-align:center"><div style="height:4px;border-radius:2px;background:rgba(255,255,255,.08);position:relative;margin-bottom:5px"><i style="position:absolute;top:-3px;left:${(r[k] + 100) / 2}%;width:10px;height:10px;border-radius:50%;transform:translateX(-50%);background:${r[k] < 0 ? cn : cp}"></i></div>${n}</div>`).join("")}</div>
            <button class="linkbtn" data-del="${r.id}" style="color:var(--dim)">Delete</button></div>`).join("")}
      </div>
    </div></div>`;
    document.getElementById("pc-out").onclick = async () => { await sb.auth.signOut(); user = null; refresh(); };
    app.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      if (!confirm("Delete this saved result?")) return;
      await sb.from("results").delete().eq("id", b.dataset.del);
      renderDashboard();
    }));
  }

  /* ───── "Save to my account" on result pages ───── */
  function addSaveButton() {
    const r = route();
    if (r !== "results" && r !== "checkpoint") return;
    const share = document.getElementById("share");
    if (!share || document.getElementById("pc-save")) return;
    const b = document.createElement("button");
    b.id = "pc-save"; b.className = "btn lime sm"; b.textContent = "Save to my account";
    share.parentNode.insertBefore(b, share);
    b.onclick = async () => {
      await ready;
      if (!user) { location.hash = "#/account"; return; }
      const vec = read("pc_last", null), st = read("pc_state", null);
      if (!vec) return;
      b.disabled = true; b.textContent = "Saving…";
      const answers = st && Array.isArray(st.ans) ? st.ans : null;
      const { error } = await sb.from("results").insert({
        economy: vec[0], authority: vec[1], ethics: vec[2], sovereignty: vec[3], geopolitics: vec[4],
        questions_answered: answers ? answers.filter((v) => v !== null).length : 0,
        ideology: (document.querySelector(".res-hero h1")?.textContent || "").slice(0, 80),
        answers,
      });
      b.textContent = error ? "Couldn't save, try again" : "Saved ✓";
      b.disabled = !error;
    };
  }

  addEventListener("hashchange", refresh);
  new MutationObserver(addSaveButton).observe(app, { childList: true });
  ready.then(refresh, () => {});
  refresh();
})();
