/* Policompass: label layout for the 2D planes.
   After each chart renders, every label tries 8 positions around its dot and takes the first
   one that collides with no other dot, label or the "YOU" marker. Labels with no free spot are
   hidden (the dot still shows its details on hover). */
(() => {
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const box = (b, p = 0) => ({ x: b.x - p, y: b.y - p, w: b.width + 2 * p, h: b.height + 2 * p });

  // Planes label figures by surname; use the full name when it is short and the surname is unique.
  const full = {};
  const dup = new Set();
  (window.PC_FIGURES || []).forEach((f) => {
    const last = f.name.split(" ").slice(-1)[0];
    if (full[last]) dup.add(last);
    full[last] = f.name;
  });
  dup.forEach((d) => delete full[d]);

  function layout(svg) {
    if (svg.dataset.laid) return;
    svg.dataset.laid = "1";
    const labels = [...svg.querySelectorAll('text[pointer-events="none"]')];
    if (!labels.length) return;
    const vb = svg.viewBox.baseVal;
    const obstacles = [];
    svg.querySelectorAll(".dot").forEach((d) => obstacles.push({ el: d, ...box(d.getBBox(), 1) }));
    svg.querySelectorAll('circle[r="11"]').forEach((c) => obstacles.push({ el: c, ...box(c.getBBox(), 4) }));

    labels.forEach((t) => {
      const dot = t.previousElementSibling;
      if (!dot || !dot.classList.contains("dot")) return;
      const name = t.textContent;
      if (full[name] && full[name].length <= 14) t.textContent = full[name];
      const o = dot.getBBox();
      const cx = o.x + o.width / 2, cy = o.y + o.height / 2;
      const w = t.getComputedTextLength(), h = 11;
      const R = o.x + o.width + 3, L = o.x - 3, T = o.y - 3, B = o.y + o.height + h;
      const cands = [
        [R, cy + 4, "start"], [L, cy + 4, "end"], [cx, T, "middle"], [cx, B, "middle"],
        [R - 2, T + 2, "start"], [L + 2, T + 2, "end"], [R - 2, B - 2, "start"], [L + 2, B - 2, "end"],
      ];
      for (const [x, y, anchor] of cands) {
        const x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
        const b = { x: x0 - 4, y: y - h - 1, w: w + 8, h: h + 5 };
        if (b.x < vb.x + 2 || b.x + b.w > vb.x + vb.width - 2 || b.y < vb.y + 34 || b.y + b.h > vb.y + vb.height - 20) continue;
        if (obstacles.some((ob) => ob.el !== dot && hit(ob, b))) continue;
        t.setAttribute("x", x);
        t.setAttribute("y", y);
        t.setAttribute("text-anchor", anchor);
        obstacles.push({ el: t, ...b });
        return;
      }
      t.remove();
    });
  }

  // Text widths depend on the web font, so lay out only once fonts have loaded.
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const run = () => fontsReady.then(() => document.querySelectorAll("svg.plane").forEach(layout));
  const app = document.getElementById("app");
  if (app) new MutationObserver(run).observe(app, { childList: true, subtree: true });
  run();
})();
