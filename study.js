const L = require("./public/engine"),
  fs = require("node:fs");
const c = { ...L.defaults, n: 192, mode: "Markov", hazard: 0.04 };
function triplet(seed, hazard) {
  const rows = L.simulate({ ...c, hazard }, seed),
    x = L.draw(c, seed);
  return [0, 1, 2].map((k) =>
    rows.map(({ g }, t) => {
      const j = (g + k) % 3;
      return { g: j, v: L.scm(c, x[t], j) };
    }),
  );
}
function trial(i, window) {
  const seed = 20000 + 100 * i;
  const train = [0, 0.04].map((h) =>
    Array.from({ length: 4 }, (_, j) => triplet(seed + j, h))
      .flat()
      .flatMap((rows) => L.samples(rows, window)),
  );
  // Canonical ordering of matched instantaneous examples before the same shuffle.
  train.forEach((d) =>
    d.sort((a, b) => a.g - b.g || a.x[0] - b.x[0] || a.x[1] - b.x[1]),
  );
  const models = train.map((d) => {
    const m = L.model(16, seed),
      r = L.rng(seed + 9);
    for (let e = 0; e < 10; e++) L.epoch(m, d, 0.012, r);
    return m;
  });
  const result = {};
  for (const h of [0, 0.015, 0.04, 0.12]) {
    const bins = { all: [0, 0, 0], early: [0, 0, 0], late: [0, 0, 0] };
    for (let j = 0; j < 5; j++)
      for (const rows of triplet(seed + 50 + j, h)) {
        let last = -1;
        L.samples(rows, window).forEach(({ x, g }, t) => {
          if (t && rows[t - 1].g !== g) last = t;
          const scores = models.map(
            (m) => +(L.maxIndex(L.predict(m, x).p) === g),
          );
          for (const b of [
            bins.all,
            last >= 0 && t - last < 8 ? bins.early : bins.late,
          ]) {
            b[0] += scores[0];
            b[1] += scores[1];
            b[2]++;
          }
        });
      }
    for (const [k, [a, b, n]] of Object.entries(bins))
      if (n) result[h + " " + k] = [(100 * a) / n, (100 * b) / n, n];
  }
  return result;
}
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
const trials = Array.from({ length: 20 }, (_, i) => trial(i, 16));
const control = trial(0, 1);
if (Object.values(control).some(([a, b]) => a !== b))
  throw Error("Pointwise control failed");
const summary = Object.keys(trials[0]).map((key) => {
  const r = trials.map((t) => t[key]),
    d = r.map(([a, b]) => b - a),
    diff = mean(d);
  return {
    key,
    static: mean(r.map((x) => x[0])),
    dynamic: mean(r.map((x) => x[1])),
    diff,
    half: 2.093 * Math.sqrt(mean(d.map((x) => (x - diff) ** 2)) / 19),
    wins: d.filter((x) => x > 0).length,
  };
});
fs.writeFileSync(
  "public/results.js",
  "const Results=" + JSON.stringify({ summary, trials, control }) + "\n",
);
console.table(
  summary.map((x) =>
    Object.values(x).map((n) => (typeof n === "number" ? +n.toFixed(2) : n)),
  ),
);
