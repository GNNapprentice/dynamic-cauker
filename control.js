const L = require("./public/engine");
const records = [];
for (let seed = 0; seed < 20; seed++) {
  const c = { ...L.defaults, mode: "Policy", policySeed: 500000 + seed * 1000 };
  const learned = L.learn(c);
  const immediate = L.learn({ ...c, gamma: 0 });
  const scores = [];
  for (let j = 0; j < 8; j++) {
    const test = c.policySeed + 300 + j;
    scores.push(
      [
        ...[0, 1, 2].map((a) => ({
          q: Array.from({ length: 12 }, () => [0, 1, 2].map((k) => +(a === k))),
        })),
        immediate,
        learned,
      ].map((pol) => L.stats(L.simulate(c, test, pol)).reward),
    );
  }
  records.push(
    scores[0].map(
      (_, k) => scores.reduce((s, a) => s + a[k], 0) / scores.length,
    ),
  );
}
const mean = (a) => a.reduce((x, y) => x + y) / a.length;
const summary = records[0].map((_, k) => {
  const a = records.map((r) => r[k]),
    d = records.map((r) => r[4] - r[k]),
    delta = mean(d);
  return {
    reward: mean(a),
    delta,
    half: 2.093 * Math.sqrt(mean(d.map((v) => (v - delta) ** 2)) / 19),
  };
});
console.table(summary);
require("fs").writeFileSync(
  "public/control.js",
  "const Control=" + JSON.stringify({ records, summary }) + "\n",
);
