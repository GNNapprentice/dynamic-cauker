"use strict";
const permutations3 = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
function pathCosts(a, b, start, end) {
  const matrix = a.map((x) =>
    b.map((y) => {
      let total = 0;
      for (let t = start; t <= end; t++) total += (x[t] - y[t]) ** 2;
      return total / (end - start + 1);
    }),
  );
  const costs = permutations3.map((p) =>
    Math.sqrt(average(p.map((j, i) => matrix[i][j]))),
  );
  const best = costs.indexOf(Math.min(...costs));
  return { matrix, costs, best };
}
const ot = {
  mode: "Single switch",
  length: 64,
  end: null,
  match: -1,
  focus: 0,
  shift: 0,
};
let ensemble;
function triplets(cfg, mode) {
  const q = mode === "Policy" ? L.learn(cfg) : null;
  const r = L.simulate(
    { ...cfg, mode: q ? "Policy" : mode === "Markov" ? "Markov" : "Fixed" },
    cfg.seed,
    q,
  );
  const offsets = r.map((row, i) =>
    mode === "Single switch"
      ? Number(i >= Math.floor(cfg.n / 2))
      : mode === "Relabel only"
        ? 1
        : row.g,
  );
  const fixed = N.map((_, k) => r.map((row) => row.options[k]));
  const moving = N.map((_, k) => offsets.map((s, i) => fixed[(k + s) % 3][i]));
  return { fixed, moving, offsets };
}
function transportView() {
  const cfg = { ...c, seed: c.seed + ot.shift };
  ensemble = triplets(cfg, ot.mode);
  ot.length = Math.min(ot.length, c.n);
  ot.end = Math.max(
    ot.length - 1,
    Math.min(c.n - 1, ot.end ?? Math.floor((c.n + ot.length) / 2) - 1),
  );
  $("aside").innerHTML =
    head("Coupling experiment") +
    pad(
      pick(
        "Assignment",
        ot.mode,
        ["Single switch", "Relabel only", "Markov", "Policy"],
        "ot.mode=this.value;ot.match=-1;research()",
      ) +
        '<div class="row">Seed ' +
        cfg.seed +
        btn("New draw", "ot.shift++;research()") +
        "</div>" +
        '<label class="row">Window length <output id="otwidth">' +
        ot.length +
        '</output></label><input aria-label="Window length" type="range" min="1" max="' +
        c.n +
        '" value="' +
        ot.length +
        '" oninput="ot.length=+this.value;redrawOT()">' +
        '<label class="row">End time <output id="otend">' +
        ot.end +
        '</output></label><input aria-label="End time" id="otrange" type="range" min="' +
        (ot.length - 1) +
        '" max="' +
        (c.n - 1) +
        '" value="' +
        ot.end +
        '" oninput="ot.end=+this.value;redrawOT()">' +
        '<div class="flex">' +
        btn("1 step", "ot.length=1;research()") +
        btn("Full path", "ot.length=c.n;research()") +
        "</div>" +
        "<p>All copies share the generator’s GP roots and noise. The lower three paths rotate the assignment of A, B and C. Each time slice contains exactly the same outputs.</p><p>Try Relabel only. A single permutation can explain the entire trace. Then switch halfway through and expand the window across the break.</p><p>Markov uses the generator’s jump probability. Policy uses the controller’s choices as cyclic offsets.</p>",
    );
  return transportBody() + transportBench();
}
function redrawOT() {
  ot.end = Math.max(ot.length - 1, ot.end);
  $("#otrange").min = ot.length - 1;
  $("#otrange").value = ot.end;
  $("#otwidth").textContent = ot.length;
  $("#otend").textContent = ot.end;
  $("#otlab").innerHTML = transportInner();
}
function transportBody() {
  return '<div id="otlab">' + transportInner() + "</div>";
}
function transportInner() {
  const { fixed, moving, offsets } = ensemble;
  const end = ot.end,
    start = end - ot.length + 1,
    n = offsets.length;
  const { matrix, costs, best } = pathCosts(fixed, moving, start, end);
  const chosen = ot.match < 0 ? best : ot.match,
    p = permutations3[chosen],
    i = ot.focus;
  const X = (t) => 62 + (654 * t) / (n - 1);
  const max = Math.max(0.001, ...fixed.flat().map(Math.abs));
  let g = rect(X(start) - 1, 15, X(end) - X(start) + 2, 214, "#00877814");
  for (let t = 1; t < n; t++)
    if (offsets[t] !== offsets[t - 1])
      g += line(X(t), 15, X(t), 229, "#9d9fac", "3 3");
  for (const [row, series] of [fixed, moving].entries()) {
    const mid = 66 + row * 113,
      Y = (v) => mid - (47 * v) / max;
    g += txt(4, mid + 3, row ? "Rotated" : "Fixed") + line(62, mid, 716, mid);
    for (const k of [...[0, 1, 2].filter((j) => j !== i), i])
      g += trace(series[row ? p[k] : k], X, Y, k === i ? C[k] : C[k] + "50");
  }
  for (let j = 0; j <= 5; j++) {
    const v = Math.round((j * (n - 1)) / 5);
    g += txt(X(v), 248, v, "middle");
  }
  const plot = panel(
    "Window · " + start + "–" + end,
    pad(
      '<div class="scroll"><div style="min-width:500px">' +
        svg(740, 260, g) +
        "</div></div><p>Shading marks the scored window. Dashed lines mark assignment changes. The selected pair is shown in full color.</p>",
    ),
    '<div class="flex">' +
      p
        .map((j, k) =>
          btn(
            N[k] + " ↔ " + (j + 1),
            "ot.focus=" + k + ";redrawOT()",
            i === k ? "on" : "",
          ),
        )
        .join("") +
      "</div>",
  );
  const assignment = panel(
    "One mapping for the whole window",
    pad(
      '<div class="ot-choice">' +
        permutations3
          .map((perm, k) =>
            btn(
              perm.map((v) => v + 1).join(" · ") +
                "　" +
                F(costs[k], 3) +
                (k === best ? " ★" : ""),
              "ot.match=" + k + ";redrawOT()",
              chosen === k ? "on" : "",
            ),
          )
          .join("") +
        "</div><p>Each row lists the rotated copy matched to A, B and C, followed by the root mean squared cost. ★ marks one minimum.</p>",
    ),
    btn("Track optimum", "ot.match=-1;redrawOT()", ot.match === -1 ? "on" : ""),
  );
  const mat = panel(
    "Pairwise mean squared error",
    table(
      ["Source", "1", "2", "3"],
      matrix.map((row, k) => [
        N[k],
        ...row.map((v, j) =>
          p[k] === j
            ? '<b style="color:var(--accent)">[' + F(v, 3) + "]</b>"
            : F(v, 3),
        ),
      ]),
      i,
    ) +
      pad(
        "<p>Brackets mark the chosen assignment. Average those three entries and take the square root to get its cost.</p>",
      ),
  );
  return (
    stat([
      ["Snapshot W₂", "0.000"],
      ["Path W₂", F(costs[best], 3)],
      ["Original pairs", F(costs[0], 3)],
      ["Selected pairs", F(costs[chosen], 3)],
    ]) +
    plot +
    '<div class="grid">' +
    mat +
    assignment +
    "</div>"
  );
}
function transportBench() {
  const names = ["Mean", "Location + scale", "W2"];
  const d = DC04.map((r) => r.W2.abrupt.f1 - r.Mean.abrupt.f1);
  const error =
    2.365 * Math.sqrt(average(d.map((v) => (v - average(d)) ** 2)) / 7);
  return panel(
    "Separate test · online detection from Y alone",
    table(
      ["Score", "Abrupt F1", "Gradual", "Noise", "Weights", "Null / 1k"],
      names.map((m) => [
        m === "W2" ? "Rolling W₂" : m,
        ...["abrupt", "gradual", "noisy", "shift", "null"].map((k) =>
          F(
            average(DC04.map((r) => r[m][k][k === "null" ? "false" : "f1"])),
            3,
          ),
        ),
      ]),
    ) +
      pad(
        "<code>W₂ − mean · abrupt F1　" +
          F(average(d), 3) +
          "　95% interval [" +
          F(average(d) - error, 3) +
          ", " +
          F(average(d) + error, 3) +
          ']</code><p>Each detector compares two adjacent eight-step windows. These are saved scores from eight new cohorts. The triplet controls above affect only the live coupling experiment.</p><p>Mean shares of squared transport cost on abrupt traces</p><div class="ot-bar">' +
          ["Location", "Scale", "Shape"]
            .map(
              (m, k) =>
                '<span style="width:' +
                average(DC04.map((r) => r.shares[k])) * 100 +
                "%;background:" +
                C[k] +
                '"></span>',
            )
            .join("") +
          '</div><div class="legend">' +
          ["Location", "Scale", "Shape"]
            .map((m, k) =>
              dot(k, m + " " + pct(average(DC04.map((r) => r.shares[k])))),
            )
            .join("") +
          "</div>",
      ),
  );
}
