/* Policompass: draws a shareable result card (1080×1350, Instagram portrait) and downloads or shares it. Built by M3. */
(() => {
  const C = { navy: "#14213D", gold: "#C9A227", paper: "#F7F5EF", ink: "#111316", muted: "#6B6F76", line: "#DAD6CC", soft: "#E9D9A6" };
  const AX = [["Market", "Collective", "#3E63DD", "#E5484D"], ["Authority", "Liberty", "#8E4EC6", "#30A46C"], ["Traditional", "Progressive", "#E79D13", "#0091FF"], ["Nationalist", "Globalist", "#F76B15", "#12A594"], ["Multipolar", "Western", "#D13415", "#5B5BD6"]];

  function wrap(ctx, text, x, y, maxW, lh, maxLines = 3) {
    const words = String(text).split(" "); let line = "", n = 0;
    for (const w of words) {
      const t = line ? line + " " + w : w;
      if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; if (++n >= maxLines - 1) { line = words.slice(words.indexOf(w)).join(" "); break; } } else line = t;
    }
    while (ctx.measureText(line).width > maxW && line.length > 3) line = line.slice(0, -2).trimEnd() + "…";
    ctx.fillText(line, x, y); return y + lh;
  }
  const fit = (ctx, text, maxW) => { let t = text; while (ctx.measureText(t).width > maxW && t.length > 3) t = t.slice(0, -2).trimEnd() + "…"; return t; };

  async function draw(d) {
    await Promise.all(["400 80px 'Playfair Display'", "700 80px 'Playfair Display'", "600 30px Montserrat", "400 30px Inter", "600 30px Inter"].map((f) => document.fonts.load(f).catch(() => {})));
    const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
    // header band
    ctx.fillStyle = C.navy; ctx.fillRect(0, 0, W, 120);
    ctx.fillStyle = "#fff"; ctx.font = "400 46px 'Playfair Display', Georgia, serif"; ctx.textBaseline = "middle"; ctx.fillText("Policompass", 72, 62);
    ctx.fillStyle = C.gold; ctx.font = "600 22px Montserrat, Inter, sans-serif"; ctx.textAlign = "right";
    ctx.fillText((d.shared ? "A FRIEND'S RESULT" : "MY POLITICAL COMPASS").split("").join(String.fromCharCode(8202)), W - 72, 62); ctx.textAlign = "left";
    ctx.fillStyle = C.gold; ctx.fillRect(72, 168, 64, 4);
    // ideology
    ctx.textBaseline = "alphabetic"; ctx.fillStyle = C.ink; ctx.font = "700 84px 'Playfair Display', Georgia, serif";
    let y = wrap(ctx, d.name, 72, 270, W - 144, 92, 2);
    ctx.fillStyle = C.muted; ctx.font = "400 32px Inter, sans-serif"; y = wrap(ctx, d.tagline, 72, y + 4, W - 144, 44, 2);
    // pentagon
    const cx = 285, cy = y + 240, R = 165, pt = (i, r) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    ctx.strokeStyle = C.line; ctx.lineWidth = 2;
    [0.33, 0.66, 1].forEach((f) => { ctx.beginPath(); for (let i = 0; i < 5; i++) { const [x, yy] = pt(i, R * f); i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); } ctx.closePath(); ctx.stroke(); });
    for (let i = 0; i < 5; i++) { const [x, yy] = pt(i, R); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, yy); ctx.stroke(); }
    ctx.beginPath(); d.vec.forEach((v, i) => { const [x, yy] = pt(i, R * (0.12 + 0.88 * (v + 100) / 200)); i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }); ctx.closePath();
    ctx.fillStyle = (d.color || C.navy) + "40"; ctx.fill(); ctx.strokeStyle = d.color || C.navy; ctx.lineWidth = 5; ctx.lineJoin = "round"; ctx.stroke();
    ctx.font = "600 21px Montserrat, Inter, sans-serif"; ctx.textAlign = "center";
    AX.forEach((a, i) => { const [x, yy] = pt(i, R + 34); ctx.fillStyle = a[2]; ctx.fillText(a[0].toUpperCase(), x, yy + 8); });
    ctx.textAlign = "left";
    // axis bars on the right
    const bx = 600, bw = W - 72 - bx; let by = cy - 180;
    d.vec.forEach((v, i) => {
      const a = AX[i], lean = Math.abs(v) < 8 ? "Balanced" : `${Math.abs(v) > 45 ? "Strongly " : ""}${v < 0 ? a[1] : a[0]}`;
      ctx.fillStyle = C.muted; ctx.font = "600 20px Montserrat, Inter, sans-serif"; ctx.fillText(lean.toUpperCase(), bx, by);
      ctx.fillStyle = C.line; ctx.fillRect(bx, by + 14, bw, 10);
      const mid = bx + bw / 2, end = mid + (v / 100) * (bw / 2);
      ctx.fillStyle = v < 0 ? a[3] : a[2]; ctx.fillRect(Math.min(mid, end), by + 14, Math.abs(end - mid), 10);
      ctx.fillStyle = C.ink; ctx.fillRect(mid - 1, by + 8, 2, 22);
      by += 78;
    });
    // matches
    y = cy + R + 110;
    ctx.fillStyle = C.line; ctx.fillRect(72, y - 46, W - 144, 2);
    const col = (title, rows, x) => {
      let yy = y; ctx.fillStyle = C.gold; ctx.font = "600 22px Montserrat, Inter, sans-serif"; ctx.fillText(title, x, yy); yy += 46;
      rows.forEach(([n, p]) => { ctx.fillStyle = C.ink; ctx.font = "600 28px Inter, sans-serif"; ctx.fillText(fit(ctx, n, 330), x, yy); ctx.fillStyle = C.navy; ctx.font = "700 28px Inter, sans-serif"; ctx.textAlign = "right"; ctx.fillText(p + "%", x + 440, yy); ctx.textAlign = "left"; yy += 46; });
    };
    col("CLOSEST FIGURES", d.figs, 72);
    col("CLOSEST PARTIES", d.parties, 568);
    // footer
    ctx.fillStyle = C.navy; ctx.fillRect(0, H - 150, W, 150);
    ctx.textBaseline = "middle";
    if (d.code) { ctx.fillStyle = C.soft; ctx.font = "600 22px Montserrat, Inter, sans-serif"; ctx.fillText("COMPARE WITH ME · CODE", 72, H - 98); ctx.fillStyle = "#fff"; ctx.font = "700 46px 'JetBrains Mono', ui-monospace, monospace"; ctx.fillText(d.code, 72, H - 52); }
    ctx.textAlign = "right"; ctx.fillStyle = "#fff"; ctx.font = "600 30px Inter, sans-serif"; ctx.fillText(location.host || "policompass", W - 72, H - 92);
    ctx.fillStyle = C.soft; ctx.font = "400 22px Inter, sans-serif"; ctx.fillText("Take the test · Created by M3", W - 72, H - 52);
    return cv;
  }

  window.PC_SHARE = async (d) => {
    const cv = await draw(d);
    const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
    const file = new File([blob], "policompass-result.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia("(pointer:coarse)").matches) {
      try { await navigator.share({ files: [file], title: "My Policompass result", text: d.code ? `My Policompass code: ${d.code}` : "My Policompass result" }); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "policompass-result.png"; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
  window.PC_SHARE_DRAW = draw;
})();
