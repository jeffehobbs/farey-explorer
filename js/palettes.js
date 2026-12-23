/*
 * palettes.js — pleasant color palettes for the Farey Explorer.
 *
 * Each palette defines:
 *   name        display name
 *   stops       array of [r,g,b] anchor colors, interpolated smoothly
 *   bg          [topColor, bottomColor] for the canvas background gradient
 *   accent      a highlight color for UI / annotations
 *
 * colorAt(t) maps t in [0,1] to an "rgb(r,g,b)" string.
 */

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const PALETTES = [
  {
    name: "Aurora",
    stops: ["#0b1e3d", "#14508c", "#1fa2a8", "#7bd389", "#f6fbb0"].map(hexToRgb),
    bg: ["#050a18", "#0d1b33"],
    accent: "#7bd389",
  },
  {
    name: "Sunset Ember",
    stops: ["#2b0a3d", "#7a1e5c", "#d4486b", "#f78e5e", "#ffe8a3"].map(hexToRgb),
    bg: ["#160616", "#2b0f24"],
    accent: "#f78e5e",
  },
  {
    name: "Deep Ocean",
    stops: ["#03071e", "#023e7d", "#0077b6", "#00b4d8", "#caf0f8"].map(hexToRgb),
    bg: ["#010409", "#031226"],
    accent: "#48cae4",
  },
  {
    name: "Orchid Dusk",
    stops: ["#1d1135", "#4b3d8f", "#8b5fbf", "#d678c9", "#ffd9e8"].map(hexToRgb),
    bg: ["#0c0618", "#1c1030"],
    accent: "#d678c9",
  },
  {
    name: "Moss & Gold",
    stops: ["#132a13", "#31572c", "#708d23", "#c2a53c", "#f4e9b0"].map(hexToRgb),
    bg: ["#060d05", "#101c0e"],
    accent: "#c2a53c",
  },
  {
    name: "Ultraviolet",
    stops: ["#10002b", "#3c096c", "#7b2cbf", "#c77dff", "#e0aaff"].map(hexToRgb),
    bg: ["#08001a", "#150033"],
    accent: "#c77dff",
  },
].map((p) => {
  const stops = p.stops;
  p.colorAt = (t) => {
    t = Math.min(1, Math.max(0, t));
    const seg = t * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(seg));
    const f = seg - i;
    const a = stops[i];
    const b = stops[i + 1];
    const r = Math.round(a[0] + (b[0] - a[0]) * f);
    const g = Math.round(a[1] + (b[1] - a[1]) * f);
    const bl = Math.round(a[2] + (b[2] - a[2]) * f);
    return `rgb(${r},${g},${bl})`;
  };
  return p;
});

export function getPalette(name) {
  return PALETTES.find((p) => p.name === name) || PALETTES[0];
}