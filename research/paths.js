const L = require("../public/engine");
function generate(i) {
  const c = { ...L.defaults, n: 192, policySeed: 4000000 + i * 1000 };
  const policy = L.learn(c);
  const seed = 100000 + i * 10000;
  const pre = [[], [], []];
  for (let j = 0; j < 96; j++) {
    const xs = L.draw(c, seed + j);
    const m = L.simulate({ ...c, mode: "Markov" }, seed + j);
    const p = L.simulate({ ...c, mode: "Policy" }, seed + j, policy);
    for (let k = 0; k < 3; k++)
      for (const [arm, offset] of [null, m, p].entries()) {
        pre[arm].push(
          xs.map(
            (x, t) => L.scm(c, x, (k + (offset ? offset[t].g : 0)) % 3)[4],
          ),
        );
      }
  }
  function cohort(start, count, condition) {
    const paths = [],
      truth = [];
    for (let j = 0; j < count; j++) {
      const key = seed + start + j;
      const r = L.rng(Math.imul(key, 2654435761));
      const events =
        condition === "null" || (condition === "validation" && j % 4 === 0)
          ? []
          : [40 + Math.floor(44 * r()), 111 + Math.floor(46 * r())];
      const order = [0, 1, 2];
      for (let k = 2; k > 0; k--) {
        let a = Math.floor(r() * (k + 1));
        [order[k], order[a]] = [order[a], order[k]];
      }
      const cfg = {
        ...c,
        mode: "Schedule",
        a: events[0] ?? 999,
        b: events[1] ?? 999,
        blend: condition === "gradual" ? 16 : 0,
        noise: condition === "noisy" ? 0.24 : 0.08,
      };
      for (const k of ["weights", "acts", "bias"])
        cfg[k] = order.map((g) => c[k][g]);
      if (condition === "shift")
        cfg.weights = cfg.weights.map((w) =>
          w.map((a) => a * (0.4 + 1.2 * r())),
        );
      paths.push(L.simulate(cfg, key).map((x) => x.v[4]));
      truth.push(events);
    }
    return [paths, truth];
  }
  const data = {
    fit: cohort(200, 64, "fit"),
    validation: cohort(300, 24, "validation"),
  };
  ["abrupt", "gradual", "noisy", "shift", "null"].forEach(
    (k, j) => (data[k] = cohort(400 + j * 100, 64, k)),
  );
  return { pre, data };
}
if (require.main === module)
  process.stdout.write(JSON.stringify(generate(+process.argv[2])));
module.exports = generate;
