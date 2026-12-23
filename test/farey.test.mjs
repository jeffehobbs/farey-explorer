/*
 * Sanity tests for the Farey math core. Run with: node test/farey.test.mjs
 */

import {
  gcd, totient, fareyLength, fareySequence, mediant,
  fareyBisection, closestFarey, fareyGraph,
} from "../js/farey.js";

let failures = 0;
function check(name, cond, extra = "") {
  if (cond) {
    console.log(`  ok  ${name}`);
  } else {
    failures++;
    console.error(`  FAIL ${name} ${extra}`);
  }
}

console.log("gcd / totient");
check("gcd(12,18)=6", gcd(12, 18) === 6);
check("gcd(0,5)=5", gcd(0, 5) === 5);
check("phi(9)=6", totient(9) === 6);
check("phi(100)=40", totient(100) === 40);

console.log("Farey lengths");
check("|F(1)|=2", fareyLength(1) === 2);
check("|F(5)|=11", fareyLength(5) === 11);
check("|F(10)|=33", fareyLength(10) === 33);
// The Ladies' Diary (1747) asked for |F(99)|: 3003 fractions between
// 0 and 1, plus 0/1 and 1/1 gives 3005 (Scientific American).
check("|F(99)|=3005 (Ladies' Diary 1747)", fareyLength(99) === 3005);
check("|F(100)|=3045", fareyLength(100) === 3045);

console.log("F(5) contents");
const f5 = [...fareySequence(5)].map(([p, q]) => `${p}/${q}`).join(" ");
check(
  "F5 = 0/1 1/5 1/4 1/3 2/5 1/2 3/5 2/3 3/4 4/5 1/1",
  f5 === "0/1 1/5 1/4 1/3 2/5 1/2 3/5 2/3 3/4 4/5 1/1",
  `got: ${f5}`
);

console.log("Farey properties for n = 60");
{
  const seq = [...fareySequence(60)];
  check("count matches |F(60)|", seq.length === fareyLength(60));
  let unimodular = true;
  let sorted = true;
  let reduced = true;
  for (let i = 0; i + 1 < seq.length; i++) {
    const [a, b] = seq[i];
    const [c, d] = seq[i + 1];
    if (c * b - a * d !== 1) unimodular = false;
    if (!(a / b < c / d)) sorted = false;
    if (gcd(a, b) !== 1) reduced = false;
  }
  check("neighbors satisfy bc - ad = 1", unimodular);
  check("strictly increasing", sorted);
  check("all fractions reduced", reduced);
  check("endpoints 0/1 and 1/1", seq[0][0] === 0 && seq.at(-1)[0] === 1 && seq.at(-1)[1] === 1);
}

console.log("mediants");
{
  const [p, q] = mediant(1, 5, 1, 3);
  check("1/5 ⊕ 1/3 = 1/4", p === 1 && q === 4, `got ${p}/${q}`);
  const [p2, q2] = mediant(0, 1, 1, 1);
  check("0/1 ⊕ 1/1 = 1/2", p2 === 1 && q2 === 2);
}

console.log("bisection toward 1/pi");
{
  const x = 1 / Math.PI;
  const { steps, lo, hi } = fareyBisection(x, 12);
  check("steps recorded", steps.length === 12);
  check("bracket contains 1/pi", lo[0] / lo[1] < x && x < hi[0] / hi[1]);
  // SciAm: at denominators < 100 the bracket is 7/22 .. 29/91
  const deep = fareyBisection(x, 20);
  const denomOk =
    (deep.lo[0] === 7 && deep.lo[1] === 22) || (deep.hi[0] === 29 && deep.hi[1] === 91);
  check("deep bracket touches 7/22 or 29/91 (SciAm)", denomOk,
    `lo=${deep.lo} hi=${deep.hi}`);
}

console.log("closest Farey fraction");
{
  const [p, q, err] = closestFarey(1 / Math.PI, 100);
  check("closest to 1/pi with q<=100 is 7/22", p === 7 && q === 22, `got ${p}/${q}`);
  check("error < 0.0002", err < 0.0002, `err=${err}`);
  const [p2, q2] = closestFarey(0.5, 8);
  check("closest to 0.5 with q<=8 is 1/2", p2 === 1 && q2 === 2);
}

console.log("k-Farey graph (Lopez et al., Poincare disk)");
{
  const H = 12;
  // vertices: the point at infinity [1,0] plus every reduced p/q,
  // 1 <= q <= H, -H <= p <= H
  let brute = 1;
  for (let q = 1; q <= H; q++) {
    for (let p = -H; p <= H; p++) {
      if (gcd(p, q) === 1) brute++;
    }
  }
  const g1 = fareyGraph(H, 1);
  check("|V| matches brute-force coprime count + infinity", g1.verts.length === brute,
    `got ${g1.verts.length}, want ${brute}`);
  check("vertex 0 is the point at infinity", g1.verts[0][0] === 1 && g1.verts[0][1] === 0);

  // k=1: every edge is a Farey-neighbor pair, |pt - qs| = 1
  let det1 = true;
  for (const [i, j] of g1.edges) {
    const [p, q] = g1.verts[i];
    const [s, t] = g1.verts[j];
    if (Math.abs(p * t - q * s) !== 1) det1 = false;
  }
  check("k=1: all edges have |pt - qs| = 1", det1);

  // consecutive pairs of F(12) must appear as graph edges
  const index = new Map(g1.verts.map((v, i) => [v[0] + "/" + v[1], i]));
  const edgeSet = new Set(g1.edges.map(([i, j]) => Math.min(i, j) + ":" + Math.max(i, j)));
  const seq = [...fareySequence(H)];
  let consecutive = true;
  for (let i = 0; i + 1 < seq.length; i++) {
    const a = index.get(seq[i][0] + "/" + seq[i][1]);
    const b = index.get(seq[i + 1][0] + "/" + seq[i + 1][1]);
    if (a == null || b == null || !edgeSet.has(Math.min(a, b) + ":" + Math.max(a, b))) {
      consecutive = false;
    }
  }
  check("consecutive F(12) pairs are all edges", consecutive);

  // k=3: determinant condition holds on every edge
  const g3 = fareyGraph(H, 3);
  let det3 = true;
  for (const [i, j] of g3.edges) {
    const [p, q] = g3.verts[i];
    const [s, t] = g3.verts[j];
    if (Math.abs(p * t - q * s) !== 3) det3 = false;
  }
  check("k=3: all edges have |pt - qs| = 3", det3);

  // connected components (prime-power formula p^(l-1)(p+1) for k = p^l)
  check("F_1 is connected", g1.compCount === 1, `got ${g1.compCount}`);
  check("F_2 has 3 components", fareyGraph(H, 2).compCount === 3);
  check("F_3 has 4 components", fareyGraph(H, 3).compCount === 4);
  check("F_7 has 8 components (paper's picture)", fareyGraph(H, 7).compCount === 8,
    `got ${fareyGraph(H, 7).compCount}`);
  check("F_7 stays 8 components at H=30", fareyGraph(30, 7).compCount === 8);
}

if (failures) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
}
console.log("\nAll tests passed.");