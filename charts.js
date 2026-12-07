// Animated versions of the paper's result figures (data: media/charts.json, from export_chart_data.py).
// Each <div class="chart" data-chart="..."> becomes an SVG that builds itself when it scrolls into view.
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const GREENS = ["#a9dccb", "#86c7b2", "#62b79c", "#4fac90", "#2f9a7b", "#258a6f", "#147560", "#0b5e4a"];
  const BLUES = ["#c3d4e8", "#a7c0dc", "#8aabd0", "#7398c4", "#5d86b8", "#4b77ab", "#36649a", "#24548c"];
  const C = { ours: "#1f8f73", oursInk: "#0b5e4a", base: "#3b6ea5", baseInk: "#24548c", third: "#a77654", thirdInk: "#7d5338",
              ink: "#273440", muted: "#697887", grid: "#ebe5db", axis: "#c9c1b4" };

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(parent, x, y, s, attrs = {}) {
    const t = el("text", { x, y, "font-size": 12, fill: C.muted, ...attrs }, parent);
    t.innerHTML = s;
    return t;
  }
  const pow10 = n => `10<tspan dy="-6" font-size="9">${n}</tspan>`;
  const logScale = (d0, d1, r0, r1) => v => r0 + (Math.log10(v) - Math.log10(d0)) / (Math.log10(d1) - Math.log10(d0)) * (r1 - r0);
  const linScale = (d0, d1, r0, r1) => v => r0 + (v - d0) / (d1 - d0) * (r1 - r0);

  // a panel: frame, grid and ticks; returns {g, x, y, box}
  function panel(svg, box, xs, ys, opt) {
    const g = el("g", { class: "panel" }, svg);
    const [L, T, W, H] = box;
    el("rect", { x: L, y: T, width: W, height: H, fill: "#fff", stroke: C.axis, "stroke-width": 1 }, g);
    const ax = el("g", { class: "axes" }, g);
    for (const [v, lab] of opt.xticks) {
      const X = xs(v);
      el("line", { x1: X, x2: X, y1: T, y2: T + H, stroke: C.grid }, ax);
      text(ax, X, T + H + 18, lab, { "text-anchor": "middle" });
    }
    for (const [v, lab] of opt.yticks) {
      const Y = ys(v);
      el("line", { x1: L, x2: L + W, y1: Y, y2: Y, stroke: C.grid }, ax);
      text(ax, L - 8, Y + 4, lab, { "text-anchor": "end" });
    }
    if (opt.title) text(g, L + 12, T + 22, opt.title, { "font-size": 14, fill: C.ink, "font-weight": 600 });
    if (opt.sub) text(g, L + 12, T + 40, opt.sub, { "font-size": 11.5 });
    if (opt.xlabel) text(g, L + W - 10, T + H - 10, opt.xlabel, { "text-anchor": "end", "font-size": 12, fill: C.ink });
    const clip = "c" + Math.random().toString(36).slice(2);
    el("rect", { x: L, y: T, width: W, height: H }, el("clipPath", { id: clip }, el("defs", {}, svg)));
    const plot = el("g", { "clip-path": `url(#${clip})` }, g);
    return { g, plot, x: xs, y: ys, box };
  }
  function line(parent, pts, attrs, delay, dur = 1.1) {
    const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
    return el("path", { d, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", pathLength: 1, class: "draw",
                        style: `--d:${delay}s;--t:${dur}s`, ...attrs }, parent);
  }
  function dot(parent, x, y, r, attrs, delay) {
    return el("circle", { cx: x, cy: y, r, class: "pop", style: `--d:${delay}s;transform-origin:${x}px ${y}px`, ...attrs }, parent);
  }
  function fade(node, delay) { node.classList.add("fade"); node.style.setProperty("--d", delay + "s"); return node; }

  // ------------------------------------------------------------------ inexact free motion
  function residual(svg, D) {
    const xs = logScale(1e-11, 2e-2, 62, 620), ys = logScale(1.1e-4, 3e-1, 372, 20);
    const P = panel(svg, [62, 20, 558, 352], xs, ys, {
      xticks: [[1e-10, pow10(-10)], [1e-8, pow10(-8)], [1e-6, pow10(-6)], [1e-4, pow10(-4)], [1e-2, pow10(-2)]],
      yticks: [[1e-3, pow10(-3)], [1e-2, pow10(-2)], [1e-1, pow10(-1)]],
      title: "Error of one step (m/s)", xlabel: "free motion gap (J): coarser free motion →" });
    const groups = [];
    D.forEach((s, k) => {
      const g = el("g", { class: "state" }, P.plot);
      groups.push(g);
      for (const mode of ["ours", "noR"]) {
        const pal = mode === "ours" ? GREENS : BLUES;
        const delay = mode === "ours" ? 0.3 + k * 0.12 : 1.5 + k * 0.25;
        line(g, s.curves[mode].map(([a, b]) => [xs(a), ys(b)]), { stroke: pal[s.shade], "stroke-width": mode === "ours" ? 2.6 : 2.2 }, delay, 1.2);
        s.points[mode].forEach(([a, b, f], j) => dot(g, xs(a), ys(b), 3.2,
          { fill: f === "v" ? pal[s.shade] : "#fff", stroke: pal[s.shade], "stroke-width": 1.3 }, delay + 0.2 + j * 0.05));
      }
    });
    // key with ratios, hover highlights a state
    const key = el("g", { class: "key" }, svg);
    text(key, 78, 70, "state", { "font-size": 11 }); text(key, 246, 70, "without / with residual", { "font-size": 11, "text-anchor": "end" });
    D.forEach((s, k) => {
      const y = 90 + k * 21;
      const row = fade(el("g", { class: "krow" }, key), 2.6 + k * 0.12);
      el("rect", { x: 70, y: y - 14, width: 186, height: 20, fill: "transparent" }, row);
      el("line", { x1: 78, x2: 92, y1: y - 4, y2: y - 4, stroke: BLUES[s.shade], "stroke-width": 3 }, row);
      el("line", { x1: 92, x2: 106, y1: y - 4, y2: y - 4, stroke: GREENS[s.shade], "stroke-width": 3 }, row);
      text(row, 114, y, `${s.t.toFixed(2)} s, ${s.phase}`, { fill: C.ink });
      text(row, 246, y, `${s.ratio}×`, { "text-anchor": "end", fill: C.ink, "font-weight": 700 });
      row.addEventListener("mouseenter", () => groups.forEach((g, j) => g.style.opacity = j === k ? 1 : 0.12));
      row.addEventListener("mouseleave", () => groups.forEach(g => g.style.opacity = 1));
    });
    const leg = fade(el("g", {}, svg), 0.2);
    el("line", { x1: 420, x2: 444, y1: 38, y2: 38, stroke: C.base, "stroke-width": 3 }, leg); text(leg, 450, 42, "without residual", { fill: C.ink });
    el("line", { x1: 420, x2: 444, y1: 58, y2: 58, stroke: C.ours, "stroke-width": 3 }, leg); text(leg, 450, 62, "Resin", { fill: C.ink });
  }

  // ------------------------------------------------------------------ linearization point
  function spin(svg, D) {
    const xs = logScale(D.h[0] / 1.35, D.h[2] * 1.5, 62, 300), ys = logScale(3e-6, 2.5e-1, 272, 20);
    const P = panel(svg, [62, 20, 238, 252], xs, ys, {
      xticks: D.hz.map((z, i) => [D.h[i], `1/${z}`]), yticks: [[1e-5, pow10(-5)], [1e-3, pow10(-3)], [1e-1, pow10(-1)]],
      title: "Free spin", sub: "trajectory error / bar length", xlabel: "time step h (s)" });
    el("rect", { x: 62, y: ys(D.floor), width: 238, height: 272 - ys(D.floor), fill: "#f3efe8" }, P.plot);
    const pv = D.h.map((h, i) => [xs(h), ys(D.v0[i])]), po = D.h.map((h, i) => [xs(h), ys(Math.max(D.ours[i], D.floor * .62))]);
    line(P.plot, pv, { stroke: C.base, "stroke-width": 3 }, 0.3, 1);
    line(P.plot, po, { stroke: C.ours, "stroke-width": 3.4 }, 0.5, 1);
    pv.forEach((p, i) => el("rect", { x: p[0] - 4.5, y: p[1] - 4.5, width: 9, height: 9, fill: C.base, stroke: "#fff", class: "pop", style: `--d:${0.5 + i * .3}s;transform-origin:${p[0]}px ${p[1]}px` }, P.plot));
    po.forEach((p, i) => dot(P.plot, p[0], p[1], 5, { fill: C.ours, stroke: "#fff", "stroke-width": 1.5 }, 0.7 + i * .3));
    text(fade(el("g", {}, P.g), 1.2), pv[1][0] - 10, pv[1][1] - 12, "start velocity", { "text-anchor": "end", fill: C.baseInk, "font-weight": 700 });
    text(fade(el("g", {}, P.g), 1.4), po[1][0], po[1][1] - 14, "Resin", { "text-anchor": "middle", fill: C.oursInk, "font-weight": 700 });
    const xb = pv[2][0] + 18, b = fade(el("g", {}, P.g), 1.7);
    el("line", { x1: xb, x2: xb, y1: pv[2][1] + 4, y2: po[2][1] - 6, stroke: C.ink, "stroke-width": 1.2, "marker-start": "url(#arr)", "marker-end": "url(#arr)" }, b);
    text(b, xb - 8, (pv[2][1] + po[2][1]) / 2 + 5, `${Math.round(D.v0[2] / D.ours[2])}×`, { "text-anchor": "end", fill: C.ink, "font-size": 16, "font-weight": 700 });
  }

  function lid(svg, D) {
    const T0 = 1.56, T1 = 1.98, CAP = 4e2;
    const xs = linScale(T0, T1, 370, 620), ys = logScale(3.5e-4, 9e2, 272, 20);
    const P = panel(svg, [370, 20, 250, 252], xs, ys, {
      xticks: [[1.6, "1.6"], [1.7, "1.7"], [1.8, "1.8"], [1.9, "1.9 s"]], yticks: [[1e-3, pow10(-3)], [1e-1, pow10(-1)], [1e1, pow10(1)]],
      title: "Lid snap", sub: "max vertex speed (m/s)" });
    const mk = arr => {
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const [t, v] = arr[i];
        if (t < T0 - 0.03 || t > T1 + 0.03) continue;
        if (v > CAP) { const [tp, vp] = arr[i - 1]; out.push([tp + (t - tp) * Math.log(CAP / vp) / Math.log(v / vp), CAP]); break; }
        out.push([t, v]);
      }
      return out.map(([t, v]) => [xs(t), ys(v)]);
    };
    const pv = mk(D.v0), po = mk(D.ours), pr = D.ref ? mk(D.ref) : null;
    // both curves are drawn by a moving playhead, so they unfold in time together
    const dur = 2.6;
    const playhead = el("line", { x1: 370, x2: 370, y1: 20, y2: 272, stroke: C.ink, "stroke-width": 1, "stroke-dasharray": "3 3", class: "playhead", style: `--d:0.3s;--t:${dur}s;--x:250px` }, P.plot);
    // the curves are revealed by a clip that grows in time with the playhead, so the two unfold in step
    const cid = "lidclip" + Math.random().toString(36).slice(2);
    const cr = el("rect", { x: 370, y: 0, width: 0, height: 400 }, el("clipPath", { id: cid }, el("defs", {}, svg)));
    const an = el("animate", { attributeName: "width", from: 0, to: 250, dur: dur + "s", begin: "indefinite", fill: "freeze" }, cr);
    (svg._smil = svg._smil || []).push([an, 0.3]);
    const cg = el("g", { "clip-path": `url(#${cid})` }, P.plot);
    const path = pts => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
    // reference: the exact incremental potential at the same h, dashed, behind the two curves
    if (pr) el("path", { d: path(pr), fill: "none", stroke: C.ink, "stroke-width": 1.8, "stroke-dasharray": "6 4", "stroke-linejoin": "round", opacity: 0.85 }, cg);
    el("path", { d: path(pv), fill: "none", stroke: C.base, "stroke-width": 3, "stroke-linejoin": "round" }, cg);
    el("path", { d: path(po), fill: "none", stroke: C.ours, "stroke-width": 3.4, "stroke-linejoin": "round" }, cg);
    const end = pv[pv.length - 1], g2 = fade(el("g", {}, P.g), 0.3 + dur * (end[0] - 370) / 250);
    el("path", { d: `M${end[0] - 6} ${34} L${end[0]} ${22} L${end[0] + 6} ${34}`, fill: C.base }, g2);
    text(g2, end[0] - 8, 92, "start velocity", { "text-anchor": "end", fill: C.baseInk, "font-weight": 700 });
    text(g2, end[0] - 8, 108, "&gt; 10<tspan dy='-6' font-size='9'>5</tspan><tspan dy='6'> m/s</tspan>", { "text-anchor": "end", fill: C.baseInk });
    const s = fade(el("g", {}, P.g), 0.3 + dur * ((xs(1.83) - 370) / 250));
    text(s, xs(1.83) - 6, ys(2), "corner snaps on", { "text-anchor": "end", "font-size": 11 });
    text(fade(el("g", {}, P.g), 0.3 + dur), 612, ys(0.012), "Resin", { "text-anchor": "end", fill: C.oursInk, "font-weight": 700 });
    if (pr) text(fade(el("g", {}, P.g), 0.3 + dur), xs(1.845), ys(0.0042), "exact", { "text-anchor": "middle", fill: C.ink, "font-size": 12 });
    void playhead;
  }

  function linpoint(svg, D) { spin(svg, D.spin); lid(svg, D.lid); }

  // ------------------------------------------------------------------ block Gauss-Seidel
  function bgs(svg, D) {
    const xa = logScale(1.6, 9e4, 62, 300), ya = logScale(8e-6, 2.2, 372, 20);
    const A = panel(svg, [62, 20, 238, 352], xa, ya, {
      xticks: [[10, pow10(1)], [1e2, pow10(2)], [1e3, pow10(3)], [1e4, pow10(4)]], yticks: [[1e-4, pow10(-4)], [1e-2, pow10(-2)], [1, pow10(0)]],
      title: "Convergence margin", sub: "1 − ρ of block Gauss–Seidel", xlabel: "χ" });
    const fam = { E: BLUES[6], rho: BLUES[3], ke: BLUES[7] };
    const sorted = D.margin.slice().sort((a, b) => a[0] - b[0]);
    sorted.forEach(([c, m, f], i) => dot(A.plot, xa(c), ya(m), 3.6, { fill: fam[f], stroke: "#fff", "stroke-width": 0.8 }, 0.3 + i * 0.012));
    const curve = []; for (let k = 0; k <= 60; k++) { const c = 10 ** (0.1 + k * 0.08); curve.push([xa(c), ya(1 / (1 + c))]); }
    line(A.plot, curve, { stroke: C.ink, "stroke-width": 1.6, "stroke-dasharray": "0" , class: "draw dashed" }, 1.8, 1.0);
    text(fade(el("g", {}, A.g), 2.4), xa(300) + 8, ya(1 / 301) - 10, "1/(1 + χ)", { fill: C.ink, "font-size": 13 });

    const xb = logScale(1.6, 3e3, 370, 620), yb = logScale(0.6, 6e4, 372, 20);
    const B = panel(svg, [370, 20, 250, 352], xb, yb, {
      xticks: [[10, pow10(1)], [1e2, pow10(2)], [1e3, pow10(3)]], yticks: [[1, pow10(0)], [1e2, pow10(2)], [1e4, pow10(4)]],
      title: "Iterations", sub: "to cut the error 1000×", xlabel: "χ" });
    const s2 = D.iters.slice().sort((a, b) => a[0] - b[0]);
    s2.forEach(([c, nb, nn, meas], i) => {
      const x = xb(c), y = yb(nb);
      el("rect", { x: x - 3.6, y: y - 3.6, width: 7.2, height: 7.2, fill: meas ? C.base : "#fff", stroke: C.base, "stroke-width": 1.2,
                   class: "pop", style: `--d:${0.6 + i * 0.02}s;transform-origin:${x}px ${y}px` }, B.plot);
      dot(B.plot, x, yb(nn), 3.8, { fill: C.ours, stroke: "#fff", "stroke-width": 0.8 }, 1.4 + i * 0.02);
    });
    const cb = []; for (let k = 0; k <= 50; k++) { const c = 10 ** (0.2 + k * 0.066); cb.push([xb(c), yb(Math.log(1e3) * (1 + c))]); }
    line(B.plot, cb, { stroke: C.base, "stroke-width": 1.6 }, 2.2, 1.0);
    text(fade(el("g", {}, B.g), 1.0), 382, yb(3e3), "block Gauss–Seidel", { fill: C.baseInk, "font-weight": 700 });
    text(fade(el("g", {}, B.g), 1.8), 382, yb(2.3), "Resin", { fill: C.oursInk, "font-weight": 700 });
    const key = fade(el("g", {}, A.g), 0.4);
    [["E", "stiffness"], ["rho", "density"], ["ke", "contact stiffness"]].forEach(([f, lab], i) => {
      el("circle", { cx: 288, cy: 36 + i * 17, r: 4, fill: fam[f] }, key);
      text(key, 280, 40 + i * 17, lab, { "text-anchor": "end", "font-size": 11 });
    });
  }

  // ------------------------------------------------------------------ preconditioner
  function precond(svg, D) {
    const xs = logScale(D.dof[0] / 1.7, D.dof[3] * 1.9, 62, 620), ys = logScale(28, 5.5e4, 372, 20);
    const fmt = n => n < 1e4 ? (n / 1e3).toFixed(1) + "k" : Math.round(n / 1e3) + "k";
    const P = panel(svg, [62, 20, 558, 352], xs, ys, {
      xticks: D.dof.map(n => [n, fmt(n)]), yticks: [[1e2, pow10(2)], [1e3, pow10(3)], [1e4, pow10(4)]],
      title: "PCG iterations per Newton system", xlabel: "degrees of freedom" });
    const V = [["nocurv", C.third, C.thirdInk, "no contact curvature", 0.3], ["jacobi", C.base, C.baseInk, "Jacobi", 0.6], ["ours", C.ours, C.oursInk, "Resin", 0.9]];
    for (const [k, col, ink, lab, d0] of V) {
      const v = D.variants[k];
      const pts = v.median.map((m, li) => [xs(D.dof[li]), ys(Math.min(m, D.cap))]);
      line(P.plot, pts, { stroke: col, "stroke-width": k === "ours" ? 4 : 3 }, d0, 1.4);
      pts.forEach((p, li) => { if (v.median[li] < D.cap) dot(P.plot, p[0], p[1], k === "ours" ? 6 : 5, { fill: col, stroke: "#fff", "stroke-width": 1.5 }, d0 + li * 0.35); });
      const last = pts[pts.length - 1];
      const lg = fade(el("g", {}, P.g), d0 + 1.4);
      if (v.median[3] >= D.cap) {
        el("path", { d: `M${last[0] - 7} ${last[1] + 4} L${last[0]} ${last[1] - 10} L${last[0] + 7} ${last[1] + 4}`, fill: col }, lg);
        text(lg, last[0] - 12, last[1] + 4, "not converged", { "text-anchor": "end", fill: ink, "font-size": 11 });
      }
      const labY = { ours: ys(v.median[2]) + 26, jacobi: ys(v.median[2]) - 14, nocurv: ys(v.median[2]) - 16 }[k];
      text(lg, xs(D.dof[2]) - (k === "nocurv" ? 14 : 0), labY, lab, { "text-anchor": k === "nocurv" ? "end" : "middle", fill: ink, "font-weight": 700, "font-size": 13 });
    }
    const n0 = D.variants.ours.median[0], n3 = D.variants.ours.median[3];
    text(fade(el("g", {}, P.g), 2.3), xs(D.dof[0]), ys(n0) + 22, String(n0), { "text-anchor": "middle", fill: C.oursInk });
    text(fade(el("g", {}, P.g), 2.3), xs(D.dof[3]), ys(n3) + 22, String(n3), { "text-anchor": "middle", fill: C.oursInk });
  }

  const BUILD = { residual, linpoint, bgs, precond };
  fetch("media/charts.json").then(r => r.json()).then(data => {
    document.querySelectorAll(".chart[data-chart]").forEach(box => {
      const svg = el("svg", { viewBox: box.dataset.chart === "linpoint" ? "0 0 640 300" : "0 0 640 400", role: "img", "aria-label": box.dataset.label || "" });
      const defs = el("defs", {}, svg);
      const m = el("marker", { id: "arr", viewBox: "0 0 10 10", refX: 5, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, defs);
      el("path", { d: "M0 0L10 5L0 10z", fill: C.ink }, m);
      BUILD[box.dataset.chart](svg, data[box.dataset.chart]);
      // phones: the chart keeps a readable size and scrolls sideways inside this wrapper
      const sc = document.createElement("div");
      sc.className = "cscroll";
      sc.appendChild(svg);
      box.appendChild(sc);
      const edge = () => box.classList.toggle("at-end", sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 4);
      sc.addEventListener("scroll", edge, { passive: true });
      addEventListener("resize", edge);
      edge();
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "replay"; btn.textContent = "↻ Replay";
      const play = () => {
        svg.classList.add("go");
        (svg._smil || []).forEach(([a, d]) => { a.endElement?.(); setTimeout(() => a.beginElement(), d * 1000); });
      };
      btn.addEventListener("click", () => { svg.classList.remove("go"); (svg._smil || []).forEach(([a]) => a.endElement?.()); void svg.getBoundingClientRect(); requestAnimationFrame(play); });
      box.appendChild(btn);
      new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { play(); o.disconnect(); } }), { threshold: 0.35 }).observe(box);
    });
  });
})();
