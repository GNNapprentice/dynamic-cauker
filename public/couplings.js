"use strict";
const Joint = (() => {
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const row = (k, p, i) =>
    Array.from({ length: k }, (_, j) => (j === i ? 1 - p : p / (k - 1)));
  const tv = (x, y) => sum(x.map((v, i) => Math.abs(v - y[i]))) / 2;
  function maximal(x, y) {
    const m = x.map((v, j) => Math.min(v, y[j])),
      r = tv(x, y);
    return x.map((v, i) =>
      y.map(
        (w, j) =>
          (i === j ? m[i] : 0) +
          (r > 1e-14 ? ((v - m[i]) * (w - m[j])) / r : 0),
      ),
    );
  }
  function chain(k, p, q) {
    const P = (i) => row(k, p, i),
      Q = (j) => row(k, q, j);
    const d = tv(P(0), Q(0)),
      e = tv(P(0), Q(1)),
      cost = d / (1 - e + d);
    const transitions = Array.from({ length: k * k }, (_, z) =>
      maximal(P(Math.floor(z / k)), Q(z % k)).flat(),
    );
    return { d, e, cost, transitions };
  }
  function kernel(k, p, q) {
    const one = chain(k, p, q);
    const jump2 = (r) => 2 * r - (k * r * r) / (k - 1);
    const two = chain(k, jump2(p), jump2(q));
    const bridge = (r, i, a) => {
      const w = row(k, r, i).map((u, j) => u * row(k, r, j)[a]);
      return w.map((v) => v / sum(w));
    };
    const mid = two.transitions.map((probs, z) =>
      probs.map((_, w) =>
        maximal(
          bridge(p, Math.floor(z / k), Math.floor(w / k)),
          bridge(q, z % k, w % k),
        ).flat(),
      ),
    );
    const mismatch = (w) => Math.floor(w / k) !== w % k;
    const midMismatch = (z) =>
      sum(
        two.transitions[z].map(
          (mass, w) => mass * sum(mid[z][w].filter((_, i) => mismatch(i))),
        ),
      );
    const odd = (1 - two.cost) * midMismatch(0) + two.cost * midMismatch(1);
    const upper = (two.cost + odd) / 2;
    const finite = (n) => {
      let r = 0,
        total = 0;
      for (let i = 0; i < n; i++) {
        total += r;
        r = one.d + (one.e - one.d) * r;
      }
      return total / n;
    };
    return { k, p, q, one, two, mid, odd, upper, finite };
  }
  function sample(weights, r) {
    let u = r();
    for (let i = 0; i < weights.length; i++) {
      u -= weights[i];
      if (u < 0) return i;
    }
    return weights.length - 1;
  }
  function draw(model, mode, n, r) {
    const { k, p, q, one, two, mid } = model;
    const blocks = mode === "Bridge";
    const independent = mode === "Independent";
    const tr = blocks ? two : one;
    const i = Math.floor(r() * k);
    const j = independent
      ? Math.floor(r() * k)
      : r() < tr.cost
        ? (i + 1 + Math.floor(r() * (k - 1))) % k
        : i;
    let z = i * k + j;
    const phase = blocks && r() < 0.5 ? 1 : 0;
    const path = [z];
    while (path.length < n + phase) {
      const w = independent
        ? k * sample(row(k, p, Math.floor(z / k)), r) +
          sample(row(k, q, z % k), r)
        : sample(tr.transitions[z], r);
      if (blocks) path.push(sample(mid[z][w], r));
      path.push(w);
      z = w;
    }
    return path.slice(phase, phase + n).map((v) => [Math.floor(v / k), v % k]);
  }
  function replay(lab, cfg, model, mode, seed) {
    const path = draw(
      model,
      mode,
      cfg.n,
      lab.rng(Math.imul(seed, 2654435761) >>> 0),
    );
    const xs = lab.draw(cfg, seed);
    const values = path.map((pair, t) =>
      pair.map((g) => lab.scm(cfg, xs[t], g)[4]),
    );
    return {
      path,
      values,
      mismatch: sum(path.map(([a, b]) => +(a !== b))) / cfg.n,
      mse: sum(values.map(([a, b]) => (a - b) ** 2)) / cfg.n,
    };
  }
  return { kernel, draw, replay, maximal, row };
})();
if (typeof module !== "undefined") module.exports = Joint;
