/*
 * app.js — UI wiring for the Farey Explorer.
 */

import { fareySequence, fareyLength, fareyBisection, closestFarey, fmtFrac } from "./farey.js";
import { PALETTES, getPalette } from "./palettes.js";
import { renderFord, renderPlot, renderLine, renderBisection } from "./renderers.js";

const $ = (id) => document.getElementById(id);

const state = {
  mode: "ford",
  n: 24,
  paletteName: "Aurora",
  target: 0.3183,
  targetText: "0.3183",
  view: { x0: -0.05, y0: -0.02, span: 1.1 / 900 }, // ford view
  plotView: null,
  lineView: { x0: 0, span: 1 },
  opts: {
    labels: true,
    plotColor: "value",
    residueMod: 7,
    curveNums: [],
    animate: false,
  },
  stats: {},
  steps: [],
};

let canvas, ctx;
let animId = null;
let animDir = 1;

/* ---------- mode-specific setup ---------- */

function resetView() {
  if (state.mode === "ford") {
    const W = canvas.clientWidth;
    state.view = { x0: -0.06, y0: -0.03, span: 1.12 / W };
  } else if (state.mode === "line") {
    state.lineView = { x0: -0.02, span: 1.08 / Math.max(200, canvas.clientWidth - 60) };
  }
}

function computeBisection() {
  const t = parseFloat(state.targetText);
  state.target = isFinite(t) ? t : null;
  state.steps = state.target == null ? [] : fareyBisection(state.target, 14).steps;
}

/* ---------- render loop ---------- */

function render() {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const palette = getPalette(state.paletteName);
  state.stats = {};

  const common = {
    n: state.n,
    palette,
    opts: state.opts,
    target: state.target,
    stats: state.stats,
    view: state.mode === "line" ? state.lineView : state.view,
  };

  const t0 = performance.now();
  if (state.mode === "ford") renderFord(ctx, W, H, common);
  else if (state.mode === "plot") renderPlot(ctx, W, H, common);
  else if (state.mode === "line") renderLine(ctx, W, H, common);
  else if (state.mode === "bisection") renderBisection(ctx, W, H, { ...common, steps: state.steps });
  const ms = performance.now() - t0;

  // status bar
  const len = fareyLength(state.n);
  const bits = [];
  bits.push(`|F(${state.n})| = ${len.toLocaleString()}`);
  if (state.stats.circles != null) bits.push(`${state.stats.circles.toLocaleString()} circles drawn`);
  if (state.stats.points != null) bits.push(`${state.stats.points.toLocaleString()} points`);
  if (state.mode === "bisection") {
    const last = state.steps[state.steps.length - 1];
    if (last) bits.push(`bracket [${fmtFrac(...last.lo)}, ${fmtFrac(...last.hi)}]`);
  }
  if (state.target != null && (state.mode === "line" || state.mode === "bisection")) {
    const best = closestFarey(state.target, state.n);
    if (best) bits.push(`closest ≤ F(${state.n}): ${fmtFrac(best[0], best[1])}`);
  }
  bits.push(`${ms.toFixed(0)} ms`);
  $("status").textContent = bits.join("   ·   ");
}

function scheduleRender() {
  if (animId) return;
  animId = requestAnimationFrame(() => {
    animId = null;
    render();
  });
}

/* ---------- animation: sweep n ---------- */

function toggleAnimate(on) {
  state.opts.animate = on;
  if (animId && on) return;
  if (!on) {
    if (state._sweep) cancelAnimationFrame(state._sweep);
    state._sweep = null;
    return;
  }
  const stepSweep = () => {
    state.n += animDir;
    if (state.n >= 500) { animDir = -1; state.n = 499; }
    if (state.n <= 2) { animDir = 1; state.n = 3; }
    $("nSlider").value = state.n;
    $("nLabel").textContent = state.n;
    if (state.mode === "bisection") computeBisection();
    render();
    state._sweep = requestAnimationFrame(() => setTimeout(stepSweep, 30));
  };
  stepSweep();
}

/* ---------- pan & zoom (ford + line modes) ---------- */

function attachPanZoom() {
  let dragging = false;
  let lx = 0, ly = 0;

  canvas.addEventListener("mousedown", (e) => {
    if (state.mode !== "ford" && state.mode !== "line") return;
    dragging = true;
    lx = e.clientX; ly = e.clientY;
    canvas.classList.add("grabbing");
  });
  window.addEventListener("mouseup", () => {
    dragging = false;
    canvas.classList.remove("grabbing");
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lx;
    const dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    if (state.mode === "ford") {
      state.view.x0 -= dx * state.view.span;
      state.view.y0 += dy * state.view.span;
    } else if (state.mode === "line") {
      state.lineView.x0 -= dx * state.lineView.span;
    }
    scheduleRender();
  });

  canvas.addEventListener("wheel", (e) => {
    if (state.mode !== "ford" && state.mode !== "line") return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const view = state.mode === "ford" ? state.view : state.lineView;
    const factor = e.deltaY > 0 ? 1.18 : 1 / 1.18;
    const newSpan = Math.min(4, Math.max(1e-7, view.span * factor));
    // zoom around cursor
    if (state.mode === "ford") {
      const wx = view.x0 + mx * view.span;
      const wy = view.y0 + (canvas.clientHeight - my) * view.span;
      view.x0 = wx - mx * newSpan;
      view.y0 = wy - (canvas.clientHeight - my) * newSpan;
    } else {
      const wx = view.x0 + mx * view.span;
      view.x0 = wx - mx * newSpan;
    }
    view.span = newSpan;
    scheduleRender();
  }, { passive: false });

  // touch: single-finger pan, pinch zoom
  let touchState = null;
  canvas.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) {
      touchState = { type: "pan", x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length === 2) {
      const [a, b] = e.touches;
      touchState = {
        type: "pinch",
        dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        cx: (a.clientX + b.clientX) / 2,
      };
    }
  }, { passive: true });
  canvas.addEventListener("touchmove", (e) => {
    if (!touchState) return;
    e.preventDefault();
    if (touchState.type === "pan" && e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - touchState.x;
      const dy = t.clientY - touchState.y;
      touchState.x = t.clientX; touchState.y = t.clientY;
      if (state.mode === "ford") {
        state.view.x0 -= dx * state.view.span;
        state.view.y0 += dy * state.view.span;
      } else if (state.mode === "line") {
        state.lineView.x0 -= dx * state.lineView.span;
      }
      scheduleRender();
    } else if (touchState.type === "pinch" && e.touches.length === 2) {
      const [a, b] = e.touches;
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const factor = touchState.dist / Math.max(1, dist);
      const view = state.mode === "ford" ? state.view : state.lineView;
      view.span = Math.min(4, Math.max(1e-7, view.span * factor));
      touchState.dist = dist;
      scheduleRender();
    }
  }, { passive: false });
  canvas.addEventListener("touchend", () => { touchState = null; });
}

/* ---------- controls ---------- */

function buildControls() {
  // palette select
  const palSel = $("palette");
  for (const p of PALETTES) {
    const o = document.createElement("option");
    o.value = p.name;
    o.textContent = p.name;
    palSel.appendChild(o);
  }
  palSel.value = state.paletteName;

  // mode buttons
  document.querySelectorAll(".modeBtn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      document.querySelectorAll(".modeBtn").forEach((b) => b.classList.toggle("active", b === btn));
      const isBis = state.mode === "bisection";
      $("targetGroup").style.display = isBis || state.mode === "line" ? "" : "none";
      $("plotOpts").style.display = state.mode === "plot" ? "" : "none";
      if (isBis || state.mode === "line") computeBisection();
      resetView();
      scheduleRender();
    });
  });

  // n slider
  const slider = $("nSlider");
  slider.addEventListener("input", () => {
    state.n = parseInt(slider.value, 10);
    $("nLabel").textContent = state.n;
    scheduleRender();
  });

  // palette
  palSel.addEventListener("change", () => {
    state.paletteName = palSel.value;
    applyAccent();
    scheduleRender();
  });

  // target value
  const targetInput = $("targetInput");
  const PRESETS = {
    "1/π": 1 / Math.PI,
    "φ (golden)": (Math.sqrt(5) - 1) / 2,
    "e − 2": Math.E - 2,
    "√2 − 1": Math.SQRT2 - 1,
    "0.3183…": 0.3183098861,
  };
  const presetSel = $("targetPreset");
  for (const [k, v] of Object.entries(PRESETS)) {
    const o = document.createElement("option");
    o.value = String(v);
    o.textContent = k;
    presetSel.appendChild(o);
  }
  const parseTarget = () => {
    const t = parseFloat(targetInput.value);
    if (isFinite(t) && t >= 0 && t <= 1) {
      state.target = t;
      computeBisection();
      scheduleRender();
    }
  };
  targetInput.addEventListener("change", parseTarget);
  presetSel.addEventListener("change", () => {
    targetInput.value = presetSel.value;
    parseTarget();
  });

  // plot options
  $("plotColor").addEventListener("change", (e) => {
    state.opts.plotColor = e.target.value;
    scheduleRender();
  });
  $("residueMod").addEventListener("change", (e) => {
    state.opts.residueMod = parseInt(e.target.value, 10);
    scheduleRender();
  });
  document.querySelectorAll(".curveChip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const k = parseInt(chip.dataset.k, 10);
      const i = state.opts.curveNums.indexOf(k);
      if (i >= 0) {
        state.opts.curveNums.splice(i, 1);
        chip.classList.remove("on");
      } else {
        state.opts.curveNums.push(k);
        chip.classList.add("on");
      }
      scheduleRender();
    });
  });

  // labels toggle
  $("labelsToggle").addEventListener("change", (e) => {
    state.opts.labels = e.target.checked;
    scheduleRender();
  });

  // animate
  $("animateToggle").addEventListener("change", (e) => toggleAnimate(e.target.checked));

  // reset view
  $("resetBtn").addEventListener("click", () => {
    resetView();
    scheduleRender();
  });

  // export PNG
  $("exportBtn").addEventListener("click", () => {
    const a = document.createElement("a");
    a.download = `farey-${state.mode}-n${state.n}.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
  });

  // about panel toggle
  $("aboutBtn").addEventListener("click", () => {
    $("about").hidden = !$("about").hidden;
  });
}

function applyAccent() {
  const p = getPalette(state.paletteName);
  document.documentElement.style.setProperty("--accent", p.accent);
}

/* ---------- init ---------- */

function init() {
  canvas = $("stage");
  ctx = canvas.getContext("2d");
  buildControls();
  applyAccent();
  attachPanZoom();
  resetView();
  computeBisection();
  $("nLabel").textContent = state.n;

  // deep-link via hash: #ford/n=64/palette=Sunset Ember/target=0.318
  const m = location.hash.match(/#(\w+)\/n=(\d+)/);
  if (m) {
    state.mode = m[1];
    state.n = Math.min(500, parseInt(m[2], 10));
    $("nSlider").value = state.n;
    document.querySelectorAll(".modeBtn").forEach((b) =>
      b.classList.toggle("active", b.dataset.mode === state.mode));
  }
  const pm = location.hash.match(/palette=([^&]+)/);
  if (pm) {
    state.paletteName = decodeURIComponent(pm[1]);
    $("palette").value = state.paletteName;
    applyAccent();
  }

  window.addEventListener("resize", scheduleRender);
  render();
}

document.addEventListener("DOMContentLoaded", init);