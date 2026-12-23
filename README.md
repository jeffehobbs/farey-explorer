# Farey Explorer

An interactive, dependency-free web explorer for **Farey sequences** — the ordered
lists of all reduced fractions between 0 and 1 with denominator at most *n* — and the
fractal-like beauty hiding inside them. Manipulate the inputs, watch the graphics
change live, and export PNGs.

**Live site:** https://jeffehobbs.github.io/farey-explorer/

![Ford circles](docs/screenshot-ford.png)

## The five visualizations

| Mode | What you see | The math |
|---|---|---|
| **Ford circles** | A tangent-circle gasket: every fraction `p/q` gets a circle of radius `1/(2q²)` centered at `(p/q, 1/(2q²))`. Circles never overlap; two touch exactly when their fractions are Farey neighbors. | An Apollonian-style fractal gasket built from the Farey sequence (Scientific American). |
| **Pattern plot** | Each reduced fraction drawn as a point `(p/q, q)` — value on x, denominator on height. Same-numerator fractions trace hyperbolas; toggle overlays `x = k/y`. | Borkovitz's visual-pattern applet, rebuilt in canvas. |
| **Number line** | The whole sequence `F(n)` as colored ticks on `[0,1]`, with your target value marked and the closest approximation reported. | Farey sequences on a line; Euler's φ counts the terms. |
| **Mediant bisection** | Stern–Brocot search toward a target: each row keeps the sub-interval containing the target, split at the mediant (Farey sum) `⊕`. | "Freshman sums" approximating irrationals — e.g. 1/π lands between 7/22 and 29/91 for denominators < 100. |
| **Farey graph** | The **k-Farey graph** drawn in the **Poincaré disk**: rationals plus a point at infinity sit on the boundary circle, joined by geodesic arcs when `|pt − qs| = k`. Arcs are colored per connected component. | k=1 triangulates hyperbolic space; for `k = p^ℓ` the graph has `p^(ℓ−1)(p+1)` components — 𝓕₇ splits into eight (López–Gaster–Rexer–Riell–Xiao). |

Controls: max-denominator slider (2–500, capped at 200 as the graph's vertex height),
animate sweep, six color palettes with gradient fills, fraction labels, hyperbola
overlays, residue-modulus coloring, the k index for the Farey graph, scroll-zoom /
drag-pan (touch supported), PNG export, and deep links like
`index.html#ford/n=64/palette=Sunset%20Ember`.

## The math in one paragraph

`F(n)` starts as `{0/1, 1/1}`; each new sequence inserts the **mediant**
(a+c)/(b+d) between consecutive terms whenever its denominator stays ≤ n. Neighbors
always satisfy `bc − ad = 1`, and `|F(n)| = 1 + Σ φ(k)` — for `F(99)` that is 3005
terms, the question posed by *The Ladies' Diary* in 1747.

## Run locally

No build step, no dependencies — any static server works:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

Run the math tests (node ≥ 18):

```sh
node test/farey.test.mjs
```

## Deploy

The site is plain HTML/CSS/JS on the repo root; GitHub Pages serves it from `main`:

```sh
gh api repos/jeffehobbs/farey-explorer/pages --method POST \
  -f 'source[branch]=main' -f 'source[path]=/'
```

## Sources

- Manon Bischoff, *How incorrectly added fractions can become beautiful fractal images*,
  Scientific American Proof Positive — Farey sums, the Ladies' Diary problem, Ford
  circles and Apollonian gaskets.
  <https://www.scientificamerican.com/article/farey-fractions-create-beautiful-fractal-images/>
- Debra Borkovitz, *Farey Fraction Visual Patterns* — the `(p/q, q)` plot and
  hyperbola families. <https://debraborkovitz.com/2012/06/farey-fraction-visual-patterns/>
- M. López Rondon (with M. Gaster, J. Rexer, M. Riell, F. Xiao), *Farey graphs* —
  Poincaré-disk pictures of the k-Farey graphs and their connected components.
  <https://web.sas.upenn.edu/miguellopez/2021/07/11/farey/> (arXiv:1810.09011).

## License

MIT