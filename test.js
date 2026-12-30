const L = require("./public/engine"),
  assert = require("node:assert/strict");
const c = { ...L.defaults, n: 128, a: 30, b: 90, episodes: 4 };
for (const kernel of ["Sum", "RBF", "Periodic", "Product"]) {
  const x = L.draw({ ...c, kernel });
  assert.deepEqual(x, L.draw({ ...c, kernel }));
  assert.ok(x.flat().every(Number.isFinite));
}
const policy = L.learn(c);
assert.deepEqual(policy, L.learn(c));
for (const mode of ["Schedule", "Fixed", "Policy", "Markov"]) {
  const data = L.simulate({ ...c, mode }, 42, policy);
  const xs = L.draw(c);
  data.forEach((row, i) => {
    assert.ok(Math.abs(row.mix.reduce((a, b) => a + b) - 1) < 1e-10);
    assert.equal(row.options[0], L.scm(c, xs[i], 0)[4]);
    if (row.mix[row.g] === 1) assert.deepEqual(row.v, L.scm(c, xs[i], row.g));
    if (mode === "Policy") assert.equal(row.g, L.maxIndex(policy.q[row.s]));
    if (mode === "Fixed") assert.equal(row.g, 0);
  });
  const d = L.samples(data, 16);
  assert.deepEqual(d.slice(0, 50), L.samples(data.slice(0, 50), 16));
  const m = L.model(12, 1);
  assert.ok(Number.isFinite(L.epoch(m, d, 0.01, L.rng(5))));
  assert.ok(
    Math.abs(L.predict(m, d[0].x).p.reduce((a, b) => a + b) - 1) < 1e-10,
  );
}
console.log("Engine checks passed");
