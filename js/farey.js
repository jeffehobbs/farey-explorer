/*
 * farey.js — core math for the Farey Explorer.
 *
 * A Farey sequence F(n) is the sorted list of all reduced fractions
 * between 0/1 and 1/1 whose denominators are <= n. Consecutive terms
 * a/b < c/d satisfy the "unimodular" property bc - ad = 1, and the
 * fraction between any two neighbors is their mediant (Farey sum):
 *
 *     (a + c) / (b + d)
 *
 * Sources:
 *  - Manon Bischoff, "How incorrectly added fractions can become
 *    beautiful fractal images", Scientific American Proof Positive.
 *  - Debra Borkovitz, "Farey Fraction Visual Patterns".
 */

/** Greatest common divisor. */
export function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

/** Euler's totient: how many integers in [1, n] are coprime to n. */
export function totient(n) {
  let result = n;
  for (let p = 2; p * p <= n; p++) {
    if (n % p === 0) {
      while (n % p === 0) n /= p;
      result -= result / p;
    }
  }
  if (n > 1) result -= result / n;
  return result;
}

/**
 * Number of terms in F(n), including 0/1 and 1/1:
 *   |F(n)| = 1 + sum_{k=1..n} phi(k)
 * F(100) = 3005, as posed by The Ladies' Diary in 1747.
 */
export function fareyLength(n) {
  let total = 1;
  for (let k = 1; k <= n; k++) total += totient(k);
  return total;
}

/**
 * Generates F(n) as [numerator, denominator] pairs in increasing order
 * via recursive mediant insertion (the Stern–Brocot view):
 *
 *   - start from the neighbors 0/1 and 1/1;
 *   - if the mediant of a bracketing pair has denominator <= n, it
 *     belongs to F(n): emit everything to its left, then the mediant,
 *     then everything to its right;
 *   - if the mediant's denominator exceeds n, the pair is already
 *     consecutive in F(n) — nothing goes between them.
 *
 * Total work is O(|F(n)|).
 */
export function* fareySequence(n) {
  if (n < 1) return;
  yield [0, 1];
  yield* between(0, 1, 1, 1, n);
  yield [1, 1];
}

function* between(la, lb, ra, rd, n) {
  const ma = la + ra;
  const mb = lb + rd;
  if (mb > n) return; // no Farey fraction with q <= n between them
  yield* between(la, lb, ma, mb, n);
  yield [ma, mb];
  yield* between(ma, mb, ra, rd, n);
}

/** The mediant (Farey sum) of two fractions, reduced. */
export function mediant(a, b, c, d) {
  const p = a + c;
  const q = b + d;
  const g = gcd(p, q) || 1;
  return [p / g, q / g];
}

/**
 * Stern–Brocot bisection toward a target value x.
 *
 * Walks down the Stern–Brocot tree, always comparing x against the
 * mediant of the current bracketing interval. Returns the ordered list
 * of brackets visited plus the final neighbors that tightly bound x.
 *
 * steps: [{ lo, hi, med, went }] — lo/hi are [num, den] fractions,
 * med is the mediant tested at that step, went is "L" or "R".
 * result: the final bracket [lo, hi] with hi - lo minimal.
 */
export function fareyBisection(x, maxSteps = 40) {
  let la = 0, lb = 1; // lo = 0/1
  let ra = 1, rd = 1; // hi = 1/1
  const steps = [];
  for (let i = 0; i < maxSteps; i++) {
    const ma = la + ra;
    const mb = lb + rd;
    const m = ma / mb;
    const went = x < m ? "L" : "R";
    steps.push({
      lo: [la, lb],
      hi: [ra, rd],
      med: [ma, mb],
      went,
    });
    if (x < m) {
      ra = ma; rd = mb;
    } else {
      la = ma; lb = mb;
    }
    if (steps.length > 0 && ra * lb - la * rd === 1 && i > maxSteps - 1) break;
  }
  return { steps, lo: [la, lb], hi: [ra, rd] };
}

/**
 * The fraction p/q with q <= maxDen closest to x.
 * Brute force over denominators is exact and fast for q <= a few thousand.
 * Returns [p, q, error].
 */
export function closestFarey(x, maxDen) {
  let best = null;
  for (let q = 1; q <= maxDen; q++) {
    let p = Math.round(x * q);
    for (const cand of [p - 1, p, p + 1]) {
      if (cand < 0 || cand > q) continue;
      if (gcd(cand, q) !== 1) continue;
      const err = Math.abs(x - cand / q);
      if (!best || err < best[2] - 1e-12) best = [cand, q, err];
    }
  }
  return best;
}

/** Formatting helpers. */
export function fmtFrac(p, q) {
  return q === 1 ? `${p}` : `${p}/${q}`;
}

/* ---------- k-Farey graph on the Poincaré disk ---------- */

/**
 * Finite truncation of the k-Farey graph (Lopez, Gaster, Rexer, Riell, Xiao
 * 2018 — the circular pictures on their UPenn post). Vertices: the point at
 * infinity (stored as [1,0], index 0) plus every reduced fraction p/q with
 * 1 <= q <= H and |p| <= H. Two vertices p/q, s/t are joined when
 * |p*t - q*s| = k (the determinant condition); k = 1 is the classical Farey
 * graph whose edges are exactly the Farey-neighbor pairs.
 *
 * Returns { verts, edges, comps, compCount }: comps[i] is the connected-
 * component id of vertex i (components are colored in the renderer, mirroring
 * the paper's F_7 picture with its eight colored components).
 */
export function fareyGraph(H, k) {
  const verts = [[1, 0]];
  const index = new Map(); // key (p+H)*(2*H+1)+q -> vertex index
  const byDen = [];
  for (let q = 1; q <= H; q++) {
    byDen[q] = [];
    for (let p = -H; p <= H; p++) {
      if (gcd(p, q) === 1) {
        index.set((p + H) * (2 * H + 1) + q, verts.length);
        byDen[q].push(verts.length);
        verts.push([p, q]);
      }
    }
  }

  const edges = [];
  for (let i = 0; i < verts.length; i++) {
    const [p, q] = verts[i];
    if (q === 0) {
      // infinity = 1/0 joins s/t whenever |1*t - 0*s| = |t| = k
      for (const j of byDen[k] || []) if (j > i) edges.push([i, j]);
      continue;
    }
    for (let t = 1; t <= H; t++) {
      // p*t - q*s = ±k  =>  s = (p*t ∓ k)/q, must be an integer
      const a = p * t - k;
      if (a % q === 0) {
        const s = a / q;
        const j = index.get((s + H) * (2 * H + 1) + t);
        if (j !== undefined && j > i) edges.push([i, j]);
      }
      const b = p * t + k;
      if (b % q === 0) {
        const s = b / q;
        const j = index.get((s + H) * (2 * H + 1) + t);
        if (j !== undefined && j > i) edges.push([i, j]);
      }
    }
  }

  // connected components via union-find
  const parent = verts.map((_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (const [i, j] of edges) {
    const a = find(i);
    const b = find(j);
    if (a !== b) parent[a] = b;
  }
  const comps = new Array(verts.length);
  const remap = new Map();
  let compCount = 0;
  for (let i = 0; i < verts.length; i++) {
    const r = find(i);
    let id = remap.get(r);
    if (id === undefined) {
      id = compCount++;
      remap.set(r, id);
    }
    comps[i] = id;
  }

  return { verts, edges, comps, compCount };
}

export function fmtNum(x, digits = 6) {
  return Number(x).toFixed(digits).replace(/0+$/, "").replace(/\.$/, ".0").replace(/\.0$/, "");
}