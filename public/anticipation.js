let warningCase = "Base",
  warningMethod = "Markov",
  budget = 1,
  example = 0;
let hazard = 0.1,
  sensorNoise = 1,
  sensorSeed = 125;
const budgetLabels = ["5%", "10%", "20%"];
const dcLabels = {
  Base: "Pitchfork",
  Slow: "Slow ramp",
  Noisy: "Double noise",
  Hopf: "Hopf · held out",
  Stable: "Stable null",
  "Noisy null": "Double noise null",
  "Hopf null": "Hopf null",
};
const dcX = (i) => 76 + (646 * i) / 191;
const dcPlot = (body) =>
  '<div class="scroll"><div style="min-width:530px">' +
  svg(
    750,
    258,
    body +
      Array.from({ length: 7 }, (_, i) => {
        const j = Math.round((i * 191) / 6);
        return txt(dcX(j), 248, j, "middle");
      }).join(""),
  ) +
  "</div></div>";
function warningView() {
  const methods = Object.keys(DC03.runs[0]),
    path = DC03.examples[warningCase][example];
  const scores = path.scores[warningMethod],
    th = DC03.runs[0][warningMethod][budget].th;
  const alarm = scores.findIndex((v, i) => i >= 32 && v > th),
    T = path.t;
  const nullCase = T === 999;
  const status =
    alarm < 0
      ? nullCase
        ? "Quiet"
        : "Missed"
      : nullCase
        ? "False alarm"
        : alarm < T - 24
          ? "Premature"
          : alarm < T
            ? "Timely"
            : "Late";
  const paired = {
    Base: "Stable",
    Slow: "Stable",
    Noisy: "Noisy null",
    Hopf: "Hopf null",
  };
  const event = paired[warningCase]
    ? warningCase
    : warningCase === "Stable"
      ? "Base"
      : warningCase === "Hopf null"
        ? "Hopf"
        : "Noisy";
  $("aside").innerHTML =
    head("Warning protocol") +
    pad(
      pick(
        "Dynamics",
        dcLabels[warningCase],
        Object.values(dcLabels),
        "warningCase=Object.keys(dcLabels).find(x=>dcLabels[x]===this.value);research()",
      ) +
        pick(
          "Probe",
          warningMethod,
          methods,
          "warningMethod=this.value;research()",
        ) +
        pick(
          "Null budget",
          budgetLabels[budget],
          budgetLabels,
          "budget=budgetLabels.indexOf(this.value);research()",
        ) +
        pick(
          "Replay",
          String(example + 1),
          ["1", "2", "3", "4"],
          "example=Number(this.value)-1;research()",
        ) +
        "<p>One alarm per path. Only the first threshold crossing counts. The 24 steps before μ reaches zero form the warning window.</p><p>Calibration uses ordinary stable paths. The budget is a target for the fraction of paths with any alarm. Under distribution shift the actual rate can differ.</p><p>Replay shows seed 1 of 8. Tables aggregate all 2,048 paths per condition. These experiments use frozen CPU results.</p>",
    );
  let g =
    rect(76, 14, 646, 212, "#809aad0a") +
    rect(76, 14, dcX(32) - 76, 212, "#94a3b82b");
  if (!nullCase)
    g +=
      rect(dcX(T - 24), 14, dcX(T) - dcX(T - 24), 212, C[0] + "23") +
      line(dcX(T), 12, dcX(T), 226, C[0], "3 2");
  const ramp = path.x.map((_, j) =>
    nullCase
      ? -0.35
      : Math.min(
          0.65,
          Math.max(-0.65, (j - T) * (warningCase === "Slow" ? 0.004 : 0.012)),
        ),
  );
  [ramp, path.x, scores].forEach((a, i) => {
    const skip = i === 2 ? 32 : 0,
      ref = i === 2 ? th : 0,
      low = Math.min(ref, ...a.slice(skip)),
      high = Math.max(ref, ...a.slice(skip));
    const Y = (v) => 76 + i * 72 - (54 * (v - low)) / (high - low || 1);
    g +=
      txt(9, 49 + i * 72, ["μ", "Signal", "Score"][i]) +
      line(
        dcX(skip),
        Y(ref),
        722,
        Y(ref),
        i === 2 ? "#8495a8" : "#bac7d4",
        "4 3",
      ) +
      trace(
        a.slice(skip),
        (j) => dcX(j + skip),
        Y,
        i === 2 ? C[1] : i === 1 ? C[0] : "#6b7c91",
      );
  });
  if (alarm >= 0)
    g +=
      line(dcX(alarm), 12, dcX(alarm), 226, C[2]) +
      '<circle cx="' +
      dcX(alarm) +
      '" cy="12" r="4" fill="' +
      C[2] +
      '"/>';
  const summaries = methods.map((m) => {
    const a = DC03.runs.map((r) => r[m][budget]);
    const n = a.reduce((v, r) => v + r[event].hits, 0);
    return [
      m,
      pct(n / 2048),
      pct(average(a.map((r) => r[event].early))),
      n ? F(a.reduce((v, r) => v + r[event].leadSum, 0) / n, 1) : "—",
      pct(average(a.map((r) => r[paired[event]].false))),
    ];
  });
  return (
    panel(
      dcLabels[warningCase] + " · " + warningMethod,
      pad(
        dcPlot(g) +
          "<code>" +
          status +
          "　 /　First alarm " +
          (alarm < 0 ? "—" : alarm) +
          "　 /　Boundary " +
          (nullCase ? "—" : T) +
          "　 /　Threshold " +
          F(th, 5) +
          "</code><p>Gray marks the 32-step warm-up. The detector sees only the signal. μ is shown for interpretation. A warning must occur strictly before the boundary.</p>",
      ),
      '<div class="legend">' +
        dot(0, "Warning window") +
        dot(1, "Score") +
        dot(2, "Alarm") +
        "</div>",
    ) +
    panel(
      dcLabels[event] + " vs " + dcLabels[paired[event]],
      table(
        ["Method", "Timely", "Premature", "Lead · hits", "Null alarms"],
        summaries,
        methods.indexOf(warningMethod),
      ) +
        pad(
          "<p>Lead is the mean number of steps before crossing among timely warnings. Lag 1 is trailing autocorrelation. Slow ramps share the base stable control.</p>",
        ),
      '<span class="sub">' + budgetLabels[budget] + " target</span>",
    ) +
    panel(
      "Noise sensitivity · independent follow-up",
      table(
        ["Markov input", "Base hits", "Base null", "Noisy hits", "Noisy null"],
        ["Raw", "Scaled"].map((m) => [
          m,
          ...["Base", "Stable", "Noisy", "Noisy null"].map((k) =>
            pct(average(ScaleRuns.map((r) => r[m][k].hit ?? r[m][k].false))),
          ),
        ]),
      ) +
        pad(
          "<p>Fixed 10% budget on fresh paths. Scaling by the initial 31 increments suppresses false alarms and loses most high-noise warnings. The scaled probe was fit separately.</p>",
        ),
    )
  );
}
function sensorDraw(h, tau, seed) {
  const rand = L.rng(seed),
    noise = () =>
      Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand());
  let sign = rand() < 0.5 ? 1 : -1,
    p = 0.5;
  return Array.from({ length: 192 }, () => {
    if (rand() < h) sign *= -1;
    const x = noise(),
      y = sign * x + 0.5 * noise(),
      z = x + tau * noise();
    const prior = h + (1 - 2 * h) * p;
    const evidence = (2 * y * z) / (1.25 * (1 + tau * tau) - 1);
    p = 1 / (1 + Math.exp(Math.log((1 - prior) / prior) - evidence));
    return { sign, x, y, z, p, instant: y * z > 0 ? 1 : -1 };
  });
}
function sensorsView() {
  const h = hazard,
    tau = sensorNoise,
    data = sensorDraw(h, tau, sensorSeed);
  const accuracy = (fn) => pct(average(data.map((r) => +(fn(r) === r.sign))));
  const theory = (v) =>
    0.5 + Math.asin(1 / Math.sqrt(1.25 * (1 + v * v))) / Math.PI;
  $("aside").innerHTML =
    head("Observation model") +
    pad(
      "<code>Y = S X + 0.5 ε<br>Z = X + τ η</code>" +
        pick(
          "Switch rate",
          String(h),
          ["0.01", "0.1", "0.5"],
          "hazard=+this.value;research()",
        ) +
        pick(
          "Sensor noise τ",
          String(tau),
          ["0", "0.5", "1", "2", "4"],
          "sensorNoise=+this.value;research()",
        ) +
        '<div class="row"><span>Seed ' +
        sensorSeed +
        "</span>" +
        btn("New draw", "sensorSeed++;research()") +
        "</div><p>S is a binary regime. X, ε and η are independent standard normal draws. S flips with the selected probability.</p><p>Changing only sensor noise reuses the same latent trajectory. The filter knows the true noise levels and switch rate.</p>",
    );
  let g = "";
  const max = Math.max(...data.flatMap((r) => [Math.abs(r.y), Math.abs(r.z)]));
  data.forEach(({ sign }, j) => {
    if (sign > 0) g += rect(dcX(j), 15, 646 / 191 + 0.15, 210, C[0] + "16");
  });
  const Y = (v) => 62 - (v * 40) / max;
  g +=
    txt(10, 65, "Sensors") +
    line(76, 62, 722, 62) +
    trace(
      data.map((r) => r.y),
      dcX,
      Y,
      C[0],
    ) +
    trace(
      data.map((r) => r.z),
      dcX,
      Y,
      C[1],
      "4 2",
    );
  g +=
    txt(10, 132, "Sign YZ") +
    trace(
      data.map((r) => r.instant),
      dcX,
      (v) => 130 - v * 14,
      "#708398",
    );
  g +=
    txt(10, 201, "P(S=+)") +
    line(76, 199, 722, 199, "#98a6b4", "3 4") +
    trace(
      data.map((r) => r.p),
      dcX,
      (v) => 224 - v * 50,
      C[2],
    );
  const sweep = DC03.sensors.filter((r) => r.h === h);
  return (
    stat([
      ["Y alone · limit", "50%"],
      ["Y + Z · exact", pct(theory(tau))],
      ["Sign YZ · draw", accuracy((r) => r.instant)],
      ["Filter · draw", accuracy((r) => (r.p > 0.5 ? 1 : -1))],
    ]) +
    panel(
      "Paired sensors · live draw",
      pad(
        dcPlot(g) +
          "<p>Shaded periods have positive S. The middle trace classifies one sample at a time. The bottom trace updates the regime probability using the past. Dashed horizontal line marks 50%.</p>",
      ),
      '<div class="legend">' +
        dot(0, "Y") +
        dot(1, "Z") +
        dot(2, "Filter") +
        "</div>",
    ) +
    panel(
      "Accuracy · 512 paths × 192 steps",
      table(
        ["τ", "Y only¹", "Exact Y + Z", "Sign YZ", "Filter"],
        sweep.map((r) => [
          r.tau,
          ...[r.only, r.theory, r.instant, r.filtered].map(pct),
        ]),
        sweep.findIndex((r) => r.tau === tau),
      ) +
        pad(
          "<p>¹ Always predict positive. Sampling variation shifts this empirical accuracy around 50%. The table uses independent simulation draws from the live preview.</p>",
        ),
    ) +
    panel(
      "Why the second sensor matters",
      pad(
        "<code>ρ = 1 / √(1.25 (1 + τ²))<br>Accuracy = ½ + arcsin(ρ) / π</code><p>Either sign produces the same distribution of Y, even across an entire path. Z reveals the sign through the correlation of Y and Z. Set the switch rate to 0.5 to remove the advantage of memory.</p>",
      ),
    )
  );
}
