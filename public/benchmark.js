let studyPanel = 3,
  condition = "abrupt",
  detector = "Markov";
const cases = {
  abrupt: "Abrupt switches",
  gradual: "Gradual · 16 steps",
  noisy: "Triple noise",
  shift: "Weight shift",
  null: "Fixed graph",
  pitchfork: "Pitchfork crossing",
  slow: "Slow sweep",
  diffusion: "High diffusion",
  quiet: "Subcritical null",
  nile: "Nile · 1871–1970",
};
const average = (a) => a.reduce((s, v) => s + v, 0) / a.length;
function research() {
  const pages = [
    "Identification",
    "Event detection",
    "UCR transfer",
    "Early warning",
    "Observability",
    "Transport",
    "Joinings",
  ];
  $("#actions").innerHTML = btn(
    "Export results",
    "save({Results,Control,DC02,Transfer,DC03,ScaleRuns,DC04,JointBounds,JointReplay,jointDraw},'dynamic-cauker-study')",
  );
  $("h1").textContent = pages[studyPanel];
  $("#eyebrow").textContent = "06 / Research benchmark";
  if (studyPanel >= 3) {
    $("article").innerHTML =
      studyPanel === 3
        ? warningView()
        : studyPanel === 4
          ? sensorsView()
          : studyPanel === 5
            ? transportView()
            : joiningsView();
  } else if (!studyPanel) {
    $("aside").innerHTML = sidebar();
    study();
  } else {
    $("aside").innerHTML =
      head("Evaluation protocol") +
      pad(
        studyPanel === 1
          ? "<h3>Online · output only</h3><p>8 paired seeds, 64 test paths per condition and seed. Only the observed Y history reaches the detector.</p><p>Static, Markov and Policy indicate the source of pretraining paths. Random freezes an untrained encoder. Contrast compares two adjacent eight-step means.</p><p>Each encoder gets a ridge probe per task. Thresholds are selected on validation traces, then frozen for all shifts.</p><p>F1 counts one-to-one detections. Delay averages hits only. False alarms are per 1,000 monitored steps.</p>"
          : "<h3>Frozen representation</h3><p>Four causal convolution layers. Next-step loss. Six passes over 288 synthetic sequences per seed. Random receives no pretraining.</p><p>Official train and test splits. Each normalized example is summarized in eight temporal bins. The Raw baseline uses samples directly.</p><p>200 trees per random forest. Scores average eight runs on the same held-out records. Each dataset counts equally.</p>",
      );
    $("article").innerHTML = studyPanel === 1 ? eventsView() : transferView();
  }
  $("article").insertAdjacentHTML(
    "afterbegin",
    '<section class="pad flex research-nav">' +
      pages
        .map((x, i) =>
          btn(
            x,
            "studyPanel=" + i + ";research()",
            i === studyPanel ? "on" : "",
          ),
        )
        .join("") +
      "</section>",
  );
}
function eventsView() {
  const { runs, examples } = DC02,
    ex = examples[condition],
    names = Object.keys(ex.methods),
    sample = ex.methods[detector],
    isNile = condition === "nile";
  const chart = () => {
    const X = (i) => 60 + (670 * i) / (ex.x.length - 1);
    let s =
      rect(60, 16, 670, 198, "#f5f7fa") +
      rect(60, 16, X(24) - 60, 198, "#cad2dd66");
    ex.events.forEach((i) => {
      s +=
        rect(X(i), 16, X(ex.span) - 60, 198, "#00877822") +
        line(X(i), 16, X(i), 214, C[0], "4 3");
    });
    for (const [i, a] of [ex.x, sample.scores].entries()) {
      const low = Math.min(...a, ...(i ? [sample.threshold] : [])),
        high = Math.max(...a, ...(i ? [sample.threshold] : [])),
        Y = (v) => 103 + 102 * i - (78 * (v - low)) / (high - low || 1);
      s += txt(8, 60 + i * 102, i ? "Score" : "Y") + trace(a, X, Y, C[i]);
      if (i)
        s += line(
          X(24),
          Y(sample.threshold),
          730,
          Y(sample.threshold),
          "#737c91",
          "4 3",
        );
    }
    for (const i of sample.alarms)
      s +=
        line(X(i), 16, X(i), 214, C[2]) +
        '<circle cx="' +
        X(i) +
        '" cy="16" r="3" fill="' +
        C[2] +
        '"/>';
    for (let j = 0; j <= 5; j++) {
      const i = Math.round((j * (ex.x.length - 1)) / 5);
      s += txt(X(i), 234, i + (isNile ? 1871 : 0), "middle");
    }
    return svg(760, 244, s);
  };
  let content = panel(
    "Test replay · first seed, first path",
    pad(
      '<div class="legend">' +
        dot(0, isNile ? "Historical reference" : "Detection window") +
        dot(1, "Probe score") +
        dot(2, "Alarm") +
        'Dashed line · threshold</div><div class="scroll"><div style="min-width:540px">' +
        chart() +
        "</div></div><code>Events　" +
        (ex.events.map((i) => i + (isNile ? 1871 : 0)).join(", ") || "None") +
        "　 /　Alarms　" +
        (sample.alarms.map((i) => i + (isNile ? 1871 : 0)).join(", ") ||
          "None") +
        "</code><p>" +
        (isNile
          ? "First 24 years calibrate the scale. The 1898 marker is approximate. These are alarm dates on one historical record."
          : ex.span === 24
            ? "The control parameter crosses zero at the reference line on sweep paths. The noisy state can respond later. The subcritical null has no crossing."
            : "The first 24 samples are warm-up. A hit must occur in the eight steps starting at a mechanism change, including the onset of a blend.") +
        "</p>",
    ),
    '<div class="flex">' +
      pick(
        "Case",
        cases[condition],
        Object.values(cases),
        "condition=Object.keys(cases).find(k=>cases[k]===this.value);research()",
      ) +
      pick("Method", detector, names, "detector=this.value;research()") +
      "</div>",
  );
  if (isNile)
    return (
      content +
      panel(
        "All alarm years · " + detector,
        table(
          ["Seed index", "Years"],
          runs.map((r, i) => [i, r[detector].nile.join(" · ") || "None"]),
        ),
      )
    );
  const key = ex.events.length ? "f1" : "false";
  const values = (name, k) =>
    runs.map((r) => r[name][condition][k]).filter((x) => x != null);
  const d = runs.map(
    (r) => r.Markov[condition][key] - r.Static[condition][key],
  );
  const half =
    2.365 * Math.sqrt(average(d.map((x) => (x - average(d)) ** 2)) / 7);
  return (
    content +
    panel(
      "Eight-seed means · " + cases[condition],
      table(
        ["Method", "F1", "Precision", "Recall", "Delay", "False / 1k"],
        names.map((m) => [
          m,
          ...["f1", "precision", "recall", "delay", "false"].map((k, i) => {
            const a = values(m, k);
            return a.length && !(key === "false" && i < 4)
              ? F(average(a), i < 3 ? 3 : 2)
              : "—";
          }),
        ]),
        names.indexOf(detector),
      ) +
        pad(
          "<code>Markov − Static · " +
            (key === "f1" ? "F1" : "false alarms / 1k") +
            "　" +
            F(average(d), 3) +
            "　95% paired interval [" +
            F(average(d) - half, 3) +
            ", " +
            F(average(d) + half, 3) +
            "]</code><p>Abrupt F1 is the primary endpoint. Other intervals are exploratory. Intervals resample no timestamps and use a paired t statistic across eight seeds.</p>",
        ),
    ) +
    panel(
      "Response across conditions · F1",
      table(
        ["Test", ...names],
        Object.keys(cases)
          .filter((k) => !["nile", "null", "quiet"].includes(k))
          .map((k) => [
            cases[k],
            ...names.map((m) => F(average(runs.map((r) => r[m][k].f1)), 3)),
          ]),
      ),
    )
  );
}
function transferView() {
  const methods = Object.keys(Transfer.Coffee.scores);
  const means = methods.map((m) =>
    average(Object.values(Transfer).map((v) => average(v.scores[m]))),
  );
  const bars = methods
    .map(
      (m, i) =>
        txt(12, 31 + 36 * i, m) +
        rect(90, 17 + 36 * i, 500, 17, "#e7edf2") +
        rect(
          90,
          17 + 36 * i,
          500 * means[i],
          17,
          m === "Markov" ? C[0] : "#647996",
        ) +
        txt(605, 31 + 36 * i, F(100 * means[i]) + "%"),
    )
    .join("");
  return (
    panel(
      "Classification accuracy · 3 of 128 datasets",
      pad(svg(680, 198, bars)) +
        table(
          ["Dataset", "Train / test", ...methods],
          Object.entries(Transfer).map(([k, v]) => [
            k,
            v.train + " / " + v.test,
            ...methods.map((m) => F(100 * average(v.scores[m])) + "%"),
          ]),
        ) +
        pad(
          "<p>Markov and random features differ by less than 0.03 percentage points. The dataset mix is small and the comparison provides no clear evidence of a transfer advantage.</p>",
        ),
    ) +
    panel(
      "What a paper comparison requires",
      pad(
        '<p>The <a href="https://proceedings.iclr.cc/paper_files/paper/2026/file/702b67152ec4435795f681865b67999c-Paper-Conference.pdf" target="_blank" rel="noopener">ICLR paper</a> reports 78.55% for Mantis with 100,000 CauKer sequences over 128 UCR datasets. This pilot changes both the encoder and test collection. Subtracting these accuracies would give a misleading comparison.</p>',
      ),
    )
  );
}
