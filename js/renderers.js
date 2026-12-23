/*
 * renderers.js — canvas renderers for each visualization mode.
 *
 * Modes:
 *   ford       Ford circles: for each fraction p/q in F(n), a circle of
 *              radius 1/(2q^2) tangent to the x-axis at p/q. Neighboring
 *              Farey fractions give tangent circles; the picture is an
 *              Apollonian-style fractal gasket.
 *   plot       Borkovitz's pattern plot: point (p/q, q) for every reduced
 *              fraction with q <= n. Same-numerator fractions trace
 *              hyperbolas.
 *   line       The Farey sequence drawn on a number line, with the
 *              closest approximation to a target value highlighted.
 */

import { fareySequence, fareyLength, fmtFrac } from "./farey.js";

/* ---------- shared helpers ---------- */

export function drawBackground(ctx, W, H, palette) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, palette.bg[0]);
  g.addColorStop(1, palette.bg[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** Darken an "rgb(r,g,b)" string by factor f. */
function shade(rgbStr, f) {
  const m = rgbStr.match(/\d+/g);
  return `rgb(${Math.round(m[0] * f)},${Math.round(m[1] * f)},${Math.round(m[2] * f)})`;
}

function niceStep(targetPx, spanPerPx) {
  // choose a "nice" world step whose pixel size is near targetPx
  const raw = targetPx * spanPerPx;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const m of [1, 2, 5, 10]) {
    if (m * pow >= raw) return m * pow;
  }
  return 10 * pow;
}

/* ---------- Ford circles ---------- */

export function renderFord(ctx, W, H, state) {
  const { n, view, palette, opts } = state;
  drawBackground(ctx, W, H, palette);

  // view: { x0, y0, span } — (x0,y0) is world point at bottom-left,
  // span is world units per pixel (same for both axes).
  const span = view.span;
  const toSX = (x) => (x - view.x0) / span;
  const toSY = (y) => H - (y - view.y0) / span;

  // axis + ruler
  const yA = toSY(0);
  if (yA > -2 && yA < H + 2) {
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, yA);
    ctx.lineTo(W, yA);
    ctx.stroke();
  }

  // vertical ruler ticks
  const step = niceStep(60, span);
  ctx.font = "11px ui-monospace, monospace";
  ctx.textAlign = "center";
  const xStart = Math.ceil(view.x0 / step) * step;
  for (let x = xStart; x <= view.x0 + span * W; x += step) {
    const sx = toSX(x);
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, H);
    ctx.stroke();
    if (yA >= 0 && yA <= H) {
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      const lbl = String(parseFloat(x.toFixed(6)));
      ctx.fillText(lbl, sx, Math.min(H - 6, yA + 16));
    }
  }

  let drawn = 0;
  const minR = 0.6 * span; // world radius below which circle is < 0.6 px
  const maxQ = Math.min(n, Math.floor(1 / Math.sqrt(2 * minR)) + 1);
  const showLabels = opts.labels;

  for (const [p, q] of fareySequence(maxQ)) {
    const x = p / q;
    const r = 1 / (2 * q * q);
    const sx = toSX(x);
    const sy = toSY(r);
    const rp = r / span;
    if (sx + rp < -4 || sx - rp > W + 4) continue; // horizontal cull
    if (sy + rp < -4 || sy - rp > H + 4) continue; // vertical cull
    if (rp < 0.55) continue;

    // color: gradient across [0,1] of the number line, brightness by size
    const t = x;
    const col = palette.colorAt(t);
    drawn++;

    if (rp > 2.5) {
      // richer treatment for bigger circles: radial gradient fill
      const g = ctx.createRadialGradient(sx - rp * 0.35, sy - rp * 0.35, rp * 0.05, sx, sy, rp);
      g.addColorStop(0, palette.colorAt(Math.min(1, t + 0.14)));
      g.addColorStop(0.65, col);
      g.addColorStop(1, shade(col, 0.45));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, rp, 0, Math.PI * 2);
      ctx.fill();
      if (rp > 6) {
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(sx, sy, rp, 0, Math.PI * 2);
      ctx.fill();
    }

    if (showLabels && rp > 14 && q <= 40) {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = `${Math.min(16, rp * 0.5)}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(fmtFrac(p, q), sx, sy);
      ctx.textBaseline = "alphabetic";
    }
  }

  state.stats.circles = drawn;
}

/* ---------- (p/q, q) pattern plot ---------- */

export function renderPlot(ctx, W, H, state) {
  const { n, view, palette, opts } = state;
  drawBackground(ctx, W, H, palette);

  const pad = { l: 46, r: 14, t: 14, b: 30 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const toSX = (x) => pad.l + x * plotW;
  const toSY = (q) => pad.t + plotH - (q / n) * plotH;

  // frame + grid
  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.strokeRect(pad.l, pad.t, plotW, plotH);
  ctx.font = "11px ui-monospace, monospace";
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.textAlign = "center";
  for (let i = 0; i <= 10; i++) {
    const x = i / 10;
    ctx.fillText(x.toFixed(1), toSX(x), H - 12);
  }
  ctx.textAlign = "right";
  const qStep = niceStep(40, n / plotH);
  for (let q = 0; q <= n; q += qStep) {
    const y = toSY(q);
    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + plotW, y);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillText(String(q), pad.l - 6, y + 4);
  }

  const mode = opts.plotColor || "value";
  const size = Math.max(1.2, Math.min(3, 900 / Math.max(1, n)));

  for (const [p, q] of fareySequence(n)) {
    const x = p / q;
    let col;
    if (mode === "numerator") {
      col = palette.colorAt(q === 1 ? 0 : p / (q - 1 >= 1 ? q - 1 : 1));
    } else if (mode === "denominator") {
      col = palette.colorAt(q / n);
    } else if (mode === "residue") {
      const m = opts.residueMod || 7;
      col = palette.colorAt(((p * 7 + q * m) % (m * m)) / (m * m - 1 || 1));
    } else {
      col = palette.colorAt(x); // by value — shows the hyperbolic families
    }
    ctx.fillStyle = col;
    ctx.fillRect(toSX(x) - size / 2, toSY(q) - size / 2, size, size);
  }

  // optional hyperbola overlays: x = k / y for chosen numerators
  if (opts.curveNums && opts.curveNums.length) {
    ctx.lineWidth = 1.4;
    for (const k of opts.curveNums) {
      ctx.strokeStyle = palette.colorAt(Math.min(1, k / 12));
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      let started = false;
      for (let y = Math.max(1, k); y <= n; y += 0.5) {
        const x = k / y;
        if (x > 1) continue;
        const sx = toSX(x);
        const sy = toSY(y);
        if (!started) {
          ctx.moveTo(sx, sy);
          started = true;
        } else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.textAlign = "left";
      ctx.fillText(`x = ${k}/y`, pad.l + 6, pad.t + 14 + opts.curveNums.indexOf(k) * 14);
    }
  }

  state.stats.points = fareyLength(n);
}

/* ---------- number line ---------- */

export function renderLine(ctx, W, H, state) {
  const { n, view, palette, opts, target } = state;
  drawBackground(ctx, W, H, palette);

  const pad = { l: 30, r: 30 };
  const plotW = W - pad.l - pad.r;
  const cy = H * 0.52;
  const x0 = view.x0 ?? 0;
  const x1 = x0 + (view.span ?? 1) * plotW;
  const toSX = (x) => pad.l + ((x - x0) / (x1 - x0)) * plotW;

  // soft glow band under the line
  const bandH = 90;
  const g = ctx.createLinearGradient(0, cy - bandH, 0, cy + bandH);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.5, "rgba(255,255,255,0.06)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, cy - bandH, W, bandH * 2);

  // the line itself
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(W, cy);
  ctx.stroke();

  // ticks: one per Farey fraction; taller ticks for small denominators
  const pxPerUnit = plotW / (x1 - x0);
  let lastLabelX = -1e9;
  for (const [p, q] of fareySequence(n)) {
    const x = p / q;
    const sx = toSX(x);
    if (sx < -10 || sx > W + 10) continue;
    const h = Math.max(3, Math.min(60, 34 / Math.sqrt(q)));
    ctx.strokeStyle = palette.colorAt(x);
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = q <= 8 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(sx, cy - h);
    ctx.lineTo(sx, cy + h);
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (q <= 12 && sx - lastLabelX > 46) {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "12px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(fmtFrac(p, q), sx, cy - h - 8);
      lastLabelX = sx;
    }
  }

  // target value marker
  if (target != null && isFinite(target)) {
    const sx = toSX(target);
    if (sx >= 0 && sx <= W) {
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, 20);
      ctx.lineTo(sx, H - 20);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = palette.accent;
      ctx.font = "bold 13px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`target ${target.toFixed(6)}`, sx, 34);
    }
  }

  // endpoints
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = "14px ui-monospace, monospace";
  ctx.textAlign = "center";
  for (const [p, q] of [[0, 1], [1, 1]]) {
    const sx = toSX(p / q);
    if (sx > -20 && sx < W + 20) ctx.fillText(fmtFrac(p, q), sx, cy + 66);
  }
}

/* ---------- k-Farey graph in the Poincaré disk ---------- */

/**
 * Cayley transform maps the real line (with infinity) onto the unit circle:
 * x -> (x - i)/(x + i). Rationals become boundary vertices; k-Farey edges
 * become geodesic arcs (circle arcs orthogonal to the boundary).
 */
function cayley(x) {
  if (!isFinite(x)) return [1, 0];
  const d = x * x + 1;
  return [(x * x - 1) / d, (-2 * x) / d];
}

/** Geodesic arc between two unit-circle points a, b, as a polyline. */
function geodesic(ax, ay, bx, by, samples = 22) {
  const det = ax * by - ay * bx;
  const pts = [];
  if (Math.abs(det) < 1e-9) {
    // antipodal (or identical): the geodesic is a diameter
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      pts.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
    }
    return pts;
  }
  // center m of the orthogonal circle: Re(m * conj(a)) = Re(m * conj(b)) = 1
  const mx = (by - ay) / det;
  const my = (ax - bx) / det;
  const r = Math.sqrt(Math.max(1e-9, mx * mx + my * my - 1));
  const t0 = Math.atan2(ay - my, ax - mx);
  let t1 = Math.atan2(by - my, bx - mx);
  let d = t1 - t0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  // pick the arc that lies inside the unit disk
  const mid = t0 + d / 2;
  if (Math.hypot(mx + r * Math.cos(mid), my + r * Math.sin(mid)) > 1) {
    d = d > 0 ? d - 2 * Math.PI : d + 2 * Math.PI;
  }
  for (let i = 0; i <= samples; i++) {
    const t = t0 + (d * i) / samples;
    pts.push([mx + r * Math.cos(t), my + r * Math.sin(t)]);
  }
  return pts;
}

export function renderGraph(ctx, W, H, state) {
  const { graph, palette, opts, view } = state;
  drawBackground(ctx, W, H, palette);
  if (!graph) return;
  const { verts, edges, comps, compCount } = graph;
  state.stats.vertices = verts.length;
  state.stats.edges = edges.length;
  state.stats.components = compCount;

  const s = view.s; // pixels per disk-radius unit
  const dpr = ctx.__dpr || 1;

  // cache polyline buckets (world coords) so pan/zoom only re-strokes
  const cacheKey = `${verts.length}|${edges.length}|${compCount}|${palette.name}`;
  if (graph._cacheKey !== cacheKey) {
    const pts = verts.map(([p, q]) => cayley(q === 0 ? Infinity : p / q));
    const bucketCount = compCount > 1 ? Math.min(compCount, 64) : 14;
    const bucketOf = (i, j) =>
      compCount > 1
        ? Math.floor((((comps[i] * 0.618033988749895) % 1) * bucketCount)) % bucketCount
        : (((i * 2654435761) ^ (j * 40503)) >>> 0) % bucketCount;
    const paths = Array.from({ length: bucketCount }, () => new Path2D());
    for (const [i, j] of edges) {
      const path = paths[bucketOf(i, j)];
      const poly = geodesic(pts[i][0], pts[i][1], pts[j][0], pts[j][1]);
      path.moveTo(poly[0][0], poly[0][1]);
      for (let k = 1; k < poly.length; k++) path.lineTo(poly[k][0], poly[k][1]);
    }
    const boundary = new Path2D();
    boundary.arc(0, 0, 1, 0, 2 * Math.PI);
    graph._cacheKey = cacheKey;
    graph._pts = pts;
    graph._paths = paths;
    graph._boundary = boundary;
  }

  // world -> screen transform for the disk
  ctx.setTransform(
    dpr * s, 0, 0, -dpr * s,
    dpr * (W / 2 - view.cx * s),
    dpr * (H / 2 + view.cy * s)
  );

  ctx.lineCap = "round";
  ctx.lineWidth = 1.35 / s;
  for (let b = 0; b < graph._paths.length; b++) {
    ctx.strokeStyle = palette.colorAt(((b + 0.5) / graph._paths.length + 0.07) % 1);
    ctx.stroke(graph._paths[b]);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1.6 / s;
  ctx.stroke(graph._boundary);

  // screen-space overlay: anchor dots + labels for q <= 2
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (opts.labels) {
    ctx.font = "12px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < verts.length; i++) {
      const [p, q] = verts[i];
      if (q !== 0 && q > 2) continue;
      const [x, y] = graph._pts[i];
      const sx = W / 2 + (x - view.cx) * s;
      const sy = H / 2 - (y - view.cy) * s;
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      ctx.fillStyle = palette.colorAt(q === 0 ? 0.5 : 0.15);
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillText(q === 0 ? "∞" : fmtFrac(p, q), sx + x * 14, sy - y * 14);
    }
  }
}