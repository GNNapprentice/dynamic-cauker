"use strict";
const Lab = (() => {
  const names = ["A", "B", "C"],
    labels = ["X₁", "X₂", "H₁", "H₂", "Y"];
  const edges = [
    [0, 2],
    [1, 2],
    [0, 3],
    [1, 3],
    [2, 3],
    [2, 4],
    [3, 4],
    [0, 4],
    [1, 4],
  ];
  const defaults = {
    seed: 42,
    n: 320,
    length: 21,
    period: 52,
    kernel: "Sum",
    trend: 0.4,
    noise: 0.08,
    mode: "Schedule",
    a: 96,
    b: 208,
    blend: 10,
    hazard: 0.04,
    penalty: 0.3,
    target: 0.8,
    alpha: 0.13,
    gamma: 0.92,
    epsilon: 0.15,
    episodes: 60,
    policySeed: 701,
    weights: [
      [1.2, 0, 0, 0.85, 0, 1, 0.55, 0, 0],
      [0, 1.3, -0.8, 0, 0.65, -1, 0.8, 0, 0],
      [-1, 0.6, 0, -1, 0.8, 0.4, -1.2, 0.45, 0],
    ],
    acts: [
      ["tanh", "tanh", "linear"],
      ["sin", "tanh", "linear"],
      ["tanh", "sin", "linear"],
    ],
    bias: [
      [0, 0, 0],
      [0.2, 0, 0],
      [0, -0.1, 0],
    ],
  };
  function rng(seed) {
    let x = seed >>> 0;
    return () => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return (x + 0.5) / 4294967296;
    };
  }
  const normal = (r) =>
    Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
  const maxIndex = (x) => x.indexOf(Math.max(...x));
  function kernel(c, d) {
    const s = Math.exp(-0.5 * (d / c.length) ** 2),
      p = Math.exp(-2 * Math.sin((Math.PI * d) / c.period) ** 2);
    return { Sum: 0.65 * s + 0.35 * p, Product: s * p, RBF: s, Periodic: p }[
      c.kernel
    ];
  }
  let cache = {};
  function draw(c, seed = c.seed) {
    const n = c.n,
      key = [n, c.length, c.period, c.kernel].join();
    if (cache.key !== key) {
      const cov = Array.from({ length: n }, (_, i) => kernel(c, i));
      const L = [];
      for (let i = 0; i < n; i++) {
        const row = new Float64Array(i + 1);
        L.push(row);
        for (let j = 0; j <= i; j++) {
          let v = cov[i - j] + (i === j ? 1e-6 : 0);
          for (let k = 0; k < j; k++) v -= row[k] * L[j][k];
          row[j] = i === j ? Math.sqrt(Math.max(v, 1e-12)) : v / L[j][j];
        }
      }
      cache = { key, L };
    }
    const r = rng(seed);
    const roots = [1, -1].map((sign) => {
      const z = Array.from({ length: n }, () => normal(r));
      return cache.L.map((row, i) =>
        row.reduce(
          (s, w, k) => s + w * z[k],
          sign * c.trend * ((2 * i) / (n - 1) - 1),
        ),
      );
    });
    return Array.from({ length: n }, (_, t) => [
      roots[0][t],
      roots[1][t],
      normal(r),
      normal(r),
      normal(r),
    ]);
  }
  function scm(c, x, g) {
    const v = x.slice(0, 2);
    for (let i = 2; i < 5; i++) {
      let s = c.bias[g][i - 2];
      edges.forEach(([u, d], j) => {
        if (d === i) s += v[u] * c.weights[g][j];
      });
      const a = c.acts[g][i - 2];
      v.push((a === "linear" ? s : Math[a](s)) + x[i] * c.noise);
    }
    return v;
  }
  const state = (x, g) => g * 4 + 2 * Number(x[0] > 0) + Number(x[1] > 0);
  const reward = (c, y, g, k) =>
    -Math.abs(y - c.target) - (g !== k ? c.penalty : 0);
  function learn(c) {
    const q = Array.from({ length: 12 }, () => [0, 0, 0]),
      log = [],
      r = rng(c.policySeed);
    for (let e = 0; e < c.episodes; e++) {
      const xs = draw(c, c.policySeed + e + 1);
      let g = 0,
        total = 0;
      xs.forEach((x, t) => {
        const row = q[state(x, g)],
          k = r() < c.epsilon ? Math.floor(r() * 3) : maxIndex(row);
        const gain = reward(c, scm(c, x, k)[4], g, k);
        const future =
          t + 1 < xs.length ? Math.max(...q[state(xs[t + 1], k)]) : 0;
        row[k] += c.alpha * (gain + c.gamma * future - row[k]);
        total += gain;
        g = k;
      });
      log.push(total / xs.length);
    }
    return { q, log };
  }
  function simulate(c, seed = c.seed, policy = null) {
    const xs = draw(c, seed),
      r = rng(seed + 991),
      rows = [];
    let g = 0,
      mix = [1, 0, 0];
    for (const [t, x] of xs.entries()) {
      const prev = g,
        s = state(x, g);
      if (c.mode === "Schedule") g = Number(t >= c.a) + Number(t >= c.b);
      else if (c.mode === "Markov" && t && r() < c.hazard)
        g = (g + 1 + Math.floor(r() * 2)) % 3;
      else if (c.mode === "Policy") g = maxIndex(policy.q[s]);
      else if (c.mode === "Fixed") g = 0;
      const paths = names.map((_, i) => scm(c, x, i));
      if (c.mode === "Schedule" && c.blend) {
        const f = Math.max(0, Math.min(1, (t - c.a + 1) / c.blend)),
          h = Math.max(0, Math.min(1, (t - c.b + 1) / c.blend));
        mix = [1 - f, f - h, h];
      } else mix = names.map((_, i) => +(i === g));
      const v = x.slice(0, 2);
      for (let i = 2; i < 5; i++) {
        let z = 0;
        mix.forEach((w, j) => {
          if (!w) return;
          let a = c.bias[j][i - 2];
          edges.forEach(([u, d], k) => {
            if (d === i) a += v[u] * c.weights[j][k];
          });
          const fn = c.acts[j][i - 2];
          z += w * (fn === "linear" ? a : Math[fn](a));
        });
        v.push(z + x[i] * c.noise);
      }
      rows.push({
        v,
        g,
        s,
        prev,
        mix,
        options: paths.map((p) => p[4]),
        gain: reward(c, v[4], prev, g),
      });
    }
    return rows;
  }
  function stats(rows) {
    const avg = (f) => rows.reduce((a, x) => a + f(x), 0) / rows.length;
    return {
      switches: rows.filter((x) => x.g !== x.prev).length,
      reward: avg((x) => x.gain),
      effect: avg((x) => Math.abs(x.v[4] - x.options[0])),
      share: names.map((_, i) => avg((x) => +(x.g === i))),
    };
  }
  function samples(rows, window) {
    return rows.map(({ v, g }, i) => {
      const x = [...v, v[0] * v[2], v[1] * v[2], v[2] * v[4], v[3] * v[4]];
      const avg = x.map(() => 0);
      for (let j = Math.max(0, i - window + 1); j <= i; j++) {
        const [a, b, h, k, y] = rows[j].v;
        [a, b, h, k, y, a * h, b * h, h * y, k * y].forEach(
          (u, l) => (avg[l] += u / Math.min(window, i + 1)),
        );
      }
      return { x: [...x, ...avg, 1], g };
    });
  }
  function predict(m, x) {
    const h = m.W.map((w) => Math.tanh(w.reduce((a, u, j) => a + u * x[j], 0)));
    h.push(1);
    const z = m.V.map((w) => w.reduce((a, u, j) => a + u * h[j], 0)),
      p = z.map((a) => Math.exp(a - Math.max(...z)));
    return { h, p: p.map((a) => a / (p[0] + p[1] + p[2])) };
  }
  function model(width, seed) {
    const r = rng(seed),
      mat = (n, d) =>
        Array.from({ length: n }, () =>
          Array.from({ length: d }, () => normal(r) / Math.sqrt(d)),
        );
    return { W: mat(width, 19), V: mat(3, width + 1) };
  }
  function epoch(m, data, lr, r) {
    for (let i = data.length - 1; i > 0; i--) {
      let j = Math.floor(r() * (i + 1));
      [data[i], data[j]] = [data[j], data[i]];
    }
    let loss = 0;
    for (const { x, g } of data) {
      const { h, p } = predict(m, x);
      loss -= Math.log(Math.max(p[g], 1e-15));
      p[g]--;
      m.W.forEach((w, i) => {
        const d =
          lr * (1 - h[i] ** 2) * p.reduce((a, u, k) => a + u * m.V[k][i], 0);
        for (let j = 0; j < w.length; j++) w[j] -= d * x[j];
      });
      m.V.forEach((w, i) => {
        for (let j = 0; j < w.length; j++) w[j] -= lr * p[i] * h[j];
      });
    }
    return loss / data.length;
  }
  return {
    defaults,
    names,
    labels,
    edges,
    draw,
    kernel,
    scm,
    learn,
    simulate,
    stats,
    samples,
    predict,
    model,
    epoch,
    rng,
    maxIndex,
  };
})();
if (typeof module !== "undefined") module.exports = Lab;
