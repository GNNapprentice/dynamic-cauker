const jc = { k: 2, p: 10, q: 90, mode: "Bridge", offset: 0, cursor: 12 };
const jumpRates = [4, 10, 12, 20, 30, 40, 50, 60, 70, 80, 90];
const jPercent = (v) => F(100 * v, 2) + "%";
const jKey = (k, p, q) => [k, Math.min(p, q), Math.max(p, q)].join("-");
let jointDraw;
function selectRates(k, p, q) {
  Object.assign(jc, { k, p, q });
  research();
}
function joiningsView() {
  const { k, p, q, mode } = jc;
  const b = JointBounds[jKey(k, p, q)],
    m = Joint.kernel(k, p / 100, q / 100);
  const low = b.overlap,
    high = Math.min(m.upper, m.one.cost),
    exact = high - low < 1e-7;
  const rateLabels = jumpRates.map((x) => x + "%");
  const pairs = Joint.replay(L, c, m, mode, c.seed + jc.offset);
  jointDraw = {
    ...pairs,
    cfg: clone(c),
    parameters: { ...jc },
    lower: low,
    upper: high,
    online: m.one.cost,
    bridge: m.upper,
  };
  jc.cursor = Math.min(c.n - 1, jc.cursor);
  jointDraw.parameters.cursor = jc.cursor;
  $("aside").innerHTML =
    head("Switching laws") +
    pad(
      '<div class="mode">' +
        [2, 3]
          .map((v) =>
            btn(
              v + " regimes",
              "selectRates(" + v + ",jc.p,jc.q)",
              k === v ? "on" : "",
            ),
          )
          .join("") +
        "</div>" +
        pick(
          "Chain X · p",
          p + "%",
          rateLabels,
          "selectRates(jc.k,parseInt(this.value),jc.q)",
        ) +
        pick(
          "Chain Y · q",
          q + "%",
          rateLabels,
          "selectRates(jc.k,jc.p,parseInt(this.value))",
        ) +
        "<p>Both chains start uniformly. Each jump selects a different regime uniformly. The two snapshot laws are identical.</p>" +
        '<div class="row">' +
        btn("Exact binary case", "selectRates(2,10,90)") +
        btn("SCM case", "selectRates(3,10,50)") +
        "</div>",
    ) +
    block(
      "Joint simulation",
      pick(
        "Pairing",
        mode,
        ["Independent", "Online", "Bridge"],
        "jc.mode=this.value;research()",
      ) +
        '<div class="row">Seed ' +
        (c.seed + jc.offset) +
        btn("New draw", "jc.offset++;research()") +
        "</div><p>" +
        {
          Independent:
            "Independent regime draws provide a reference. The two outputs still share their GP roots and structural noise.",
          Online:
            "At each step maximize the probability of equal next states while preserving both one-step kernels given the joint past.",
          Bridge:
            "Couple endpoints two steps apart, then pair the intermediate states conditional on both endpoints. Randomizing the starting phase gives a stationary joining. This construction uses lookahead.",
        }[mode] +
        "</p>",
    ) +
    block(
      "Units",
      "<p>All theoretical costs are expected fractions of mismatched labels. Output RMSE is a separate simulation measurement. Binary uses A and B. Three regimes use all current generator mechanisms.</p>",
    );
  return (
    stat([
      ["Snapshot cost", "0%"],
      ["Online · stationary", jPercent(m.one.cost)],
      ["Two-step bridge", jPercent(m.upper)],
      ["Independent", jPercent(1 - 1 / k)],
    ]) +
    panel(
      "All stationary joinings",
      pad(
        jointScale(low, high, m.one.cost) +
          "<p>" +
          (exact
            ? "The lower bound and a feasible construction agree to solver precision."
            : "The optimum lies in the shaded range. The best construction here gives an upper bound.") +
          " The lower bound requires overlapping windows to agree. The upper bound uses a feasible stationary coupling.</p>",
      ),
      '<span class="sub">' +
        (exact
          ? "Optimum · " + jPercent(low)
          : jPercent(low) + " – " + jPercent(high)) +
        "</span>",
    ) +
    panel(
      "Regimes and structural outputs",
      pad(
        '<div class="legend">' +
          N.slice(0, k)
            .map((name, j) => dot(j, name))
            .join("") +
          '<span>Red ticks · unequal labels</span></div><div class="scroll"><div style="min-width:520px">' +
          jointPlot(pairs) +
          '</div></div><code id="jointread">' +
          jointRead(jc.cursor) +
          "</code>",
      ) +
        '<div class="controls">Inspect time<input type="range" aria-label="Inspect time" value="' +
        jc.cursor +
        '" min="0" max="' +
        (c.n - 1) +
        '" oninput="jointSeek(+this.value)"></div>',
      '<span class="sub">' +
        mode +
        " · " +
        pct(pairs.mismatch) +
        " unequal · RMSE " +
        F(Math.sqrt(pairs.mse), 3) +
        "</span>",
    ) +
    '<div class="grid">' +
    panel(
      "Finite path comparison",
      table(
        ["Steps", "Free", "Bicausal"],
        b.free.map((v, i) => [i + 1, jPercent(v), jPercent(m.finite(i + 1))]),
      ) +
        pad(
          "<p>Free matching sees both paths in full. Bicausal matching preserves both transition laws given the joint past. Initial marginals are uniform. Joint stationarity is optional here.</p><code>Best free bound " +
            jPercent(Math.max(...b.free)) +
            "<br>With overlap " +
            jPercent(low) +
            "</code><p>The joint prefix and suffix of length " +
            (b.free.length - 1) +
            " must have the same law in stationarity.</p>",
        ),
    ) +
    panel(
      "One-step kernels",
      table(
        ["Now", ...N.slice(0, k)],
        N.slice(0, k).flatMap((s, i) => [
          ["X · " + s, ...Joint.row(k, m.p, i).map(pct)],
          ["Y · " + s, ...Joint.row(k, m.q, i).map(pct)],
        ]),
      ) +
        pad(
          "<code>TV · same state　" +
            jPercent(m.one.d) +
            "<br>TV · different states　" +
            jPercent(m.one.e) +
            "</code><p>Total variation gives the least next-step mismatch for the two rows. Try identical jump rates.</p>",
        ),
    ) +
    "</div>" +
    panel(
      "Online cost minus bridge cost",
      pad(
        jointHeat(k) +
          "<p>Each cell selects a rate pair. Darker teal means a larger advantage for the two-step construction. A positive gap measures the value of relaxing the online constraint for this pairing.</p>",
      ),
    ) +
    panel(
      "Three-regime replay · 256 paths per setting",
      table(
        ["p / q", "Coupling", "Theory", "Observed", "Output RMSE"],
        JointReplay.map((r) => [
          Math.round(100 * r.p) + " / " + Math.round(100 * r.q) + "%",
          r.mode,
          jPercent(r.theory),
          jPercent(r.mismatch),
          F(r.rmse, 3),
        ]),
      ) +
        pad(
          "<p>Saved experiment with default structural equations, 192 steps, and shared inputs. A smaller RMSE can result from pairing alone. Neither marginal process was improved.</p>",
        ),
    )
  );
}
function jointRead(i) {
  const [a, b] = jointDraw.path[i],
    [x, y] = jointDraw.values[i];
  return (
    "t = " +
    i +
    "　 X · " +
    N[a] +
    "　 " +
    F(x, 3) +
    "　　 Y · " +
    N[b] +
    "　 " +
    F(y, 3) +
    "　　 |Δ| " +
    F(Math.abs(x - y), 3)
  );
}
function jointSeek(i) {
  jc.cursor = i;
  jointDraw.parameters.cursor = i;
  $("#jointread").textContent = jointRead(i);
  $("#jointcursor").setAttribute(
    "transform",
    "translate(" + (60 + (650 * i) / (jointDraw.path.length - 1)) + " 0)",
  );
}
function jointPlot({ path, values }) {
  const n = path.length,
    X = (i) => 60 + (650 * i) / (n - 1),
    ymax = Math.max(0.01, ...values.flat().map(Math.abs));
  let g =
    txt(12, 29, "X") +
    txt(12, 57, "Y") +
    txt(10, 133, "Output") +
    line(60, 130, 710, 130);
  path.forEach(([a, b], i) => {
    const w = 650 / (n - 1),
      x = X(i) - w / 2;
    g += rect(x, 15, w + 0.1, 18, C[a]) + rect(x, 43, w + 0.1, 18, C[b]);
    if (a !== b) g += rect(x, 35, w + 0.1, 6, "#c24d46");
  });
  for (let j = 0; j < 2; j++)
    g += trace(
      values.map((v) => v[j]),
      X,
      (v) => 130 - (58 * v) / ymax,
      j ? "#7c57cc" : "#008778",
      j ? "4 2" : "",
    );
  for (let i = 0; i <= 5; i++) {
    const t = Math.round((i * (n - 1)) / 5);
    g += txt(X(t), 207, t, "middle");
  }
  g +=
    '<g id="jointcursor" transform="translate(' +
    X(jc.cursor) +
    ' 0)">' +
    line(0, 7, 0, 190, "#657480") +
    "</g>";
  return (
    svg(730, 214, g) +
    '<div class="legend"><span>Solid · X output</span><span>Dashed · Y output</span></div>'
  );
}
function jointScale(low, high, cost) {
  const X = (v) => 22 + (660 * v) / Math.max(0.1, cost * 1.08);
  let g =
    rect(22, 26, 660, 9, "#e9edf2") +
    rect(X(low), 26, Math.max(2, X(high) - X(low)), 9, C[0]);
  g +=
    line(X(cost), 15, X(cost), 41, C[2]) +
    txt(
      X(cost),
      11,
      "Online " + jPercent(cost),
      X(cost) > 155 ? "end" : "start",
    );
  g += txt(
    X(low),
    54,
    "Lower " + jPercent(low),
    X(low) > 155 ? "end" : "start",
  );
  if (high - low > 1e-7)
    g += txt(
      X(high),
      70,
      "Upper " + jPercent(high),
      X(high) > 155 ? "end" : "start",
    );
  return svg(710, 78, g);
}
function jointHeat(k) {
  const cells = jumpRates.flatMap((p) =>
    jumpRates.map((q) => {
      const m = Joint.kernel(k, p / 100, q / 100);
      return { p, q, gap: m.one.cost - m.upper };
    }),
  );
  const max = Math.max(...cells.map((x) => x.gap));
  const label = (x) => "<span>" + x + "</span>";
  return (
    '<div class="scroll"><div class="joint-grid">' +
    label("p/q") +
    jumpRates.map(label).join("") +
    cells
      .map(({ p, q, gap }) => {
        const v = Math.max(0, gap / max);
        return (
          (q === 4 ? label(p) : "") +
          '<button aria-label="p ' +
          p +
          "%, q " +
          q +
          "%, gap " +
          F(100 * gap, 2) +
          ' points" style="background:rgba(0,118,108,' +
          (0.04 + 0.96 * v) +
          ");color:" +
          (v > 0.53 ? "white" : "var(--ink)") +
          '" class="' +
          (p === jc.p && q === jc.q ? "picked" : "") +
          '" onclick="selectRates(' +
          k +
          "," +
          p +
          "," +
          q +
          ')">' +
          F(100 * gap, 1) +
          "</button>"
        );
      })
      .join("") +
    "</div></div><p>Rows p (%) · columns q (%) · values in percentage points</p>"
  );
}
