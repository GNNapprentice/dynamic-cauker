const J = require("../public/couplings"),
  L = require("../public/engine"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const bounds = vm.runInNewContext(
  fs.readFileSync(__dirname + "/../public/bounds.js", "utf8") + "JointBounds",
);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + " vs " + b);
let strict = 0,
  exact = 0;
for (const [id, v] of Object.entries(bounds)) {
  const [k, a, b] = id.split("-").map(Number),
    m = J.kernel(k, a / 100, b / 100);
  near(v.stationary, m.one.cost);
  near(v.adapted, m.finite(v.free.length));
  const upper = Math.min(m.one.cost, m.upper);
  const lower = v.overlap;
  assert.ok(lower >= Math.max(...v.free) - 1e-7);
  assert.ok(upper >= lower - 1e-7);
  if (m.upper < m.one.cost - 1e-7) strict++;
  if (Math.abs(lower - upper) < 1e-7) exact++;
  if (a === b) near(upper, 0);
  if (k === 2 && a + b === 100) {
    near(m.upper, (b - a) / 200);
    near(lower, m.upper);
  }
  for (let z = 0; z < k * k; z++) {
    const i = Math.floor(z / k),
      j = z % k;
    for (let x = 0; x < k; x++) {
      let px = 0,
        qx = 0;
      for (let y = 0; y < k; y++) {
        px += m.one.transitions[z][x * k + y];
        qx += m.one.transitions[z][y * k + x];
      }
      near(px, J.row(k, m.p, i)[x]);
      near(qx, J.row(k, m.q, j)[x]);
      for (let w = 0; w < k; w++) {
        let left = 0,
          right = 0;
        for (let end = 0; end < k * k; end++)
          for (let y = 0; y < k; y++) {
            const prob = m.two.transitions[z][end];
            if (Math.floor(end / k) === w)
              left += prob * m.mid[z][end][x * k + y];
            if (end % k === w) right += prob * m.mid[z][end][y * k + x];
          }
        near(left, J.row(k, m.p, i)[x] * J.row(k, m.p, x)[w]);
        near(right, J.row(k, m.q, j)[x] * J.row(k, m.q, x)[w]);
      }
    }
  }
}
console.log(
  Object.keys(bounds).length,
  "settings verified;",
  strict,
  "strict improvements;",
  exact,
  "tight bounds",
);
const runs = [];
for (const [p, q] of [
  [0.04, 0.12],
  [0.1, 0.5],
  [0.2, 0.8],
]) {
  const m = J.kernel(3, p, q);
  for (const mode of ["Independent", "Online", "Bridge"]) {
    let mismatch = 0,
      mse = 0;
    for (let seed = 970000; seed < 970256; seed++) {
      const r = J.replay(L, { ...L.defaults, n: 192 }, m, mode, seed);
      mismatch += r.mismatch / 256;
      mse += r.mse / 256;
    }
    const theory =
      mode === "Online" ? m.one.cost : mode === "Bridge" ? m.upper : 2 / 3;
    assert.ok(Math.abs(mismatch - theory) < 0.04);
    runs.push({ p, q, mode, theory, mismatch, rmse: Math.sqrt(mse) });
  }
}
console.table(runs);
fs.writeFileSync(
  __dirname + "/../public/joint-replay.js",
  "const JointReplay=" + JSON.stringify(runs) + ";\n",
);
