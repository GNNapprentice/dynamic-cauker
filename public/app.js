"use strict";
const $ = (s) => document.querySelector(s),
  L = Lab,
  C = ["#008778", "#5257cc", "#ce651b"],
  N = L.names,
  F = (v, n = 2) => Number(v).toFixed(n),
  pct = (v) => F(100 * v, 1) + "%",
  clone = (x) => JSON.parse(JSON.stringify(x));
let c = clone(L.defaults),
  tab = 0,
  t = 132,
  node = 4,
  graph = 1,
  rows,
  policy,
  timer,
  speed = 1,
  baseline = true,
  model,
  epochLog = [],
  busy = false,
  results,
  metric = "switches",
  testSeed = 90001,
  selected = 0;
const hp = {
    width: 16,
    epochs: 10,
    lr: 0.012,
    window: 16,
    count: 8,
    seed: 1200,
  },
  config = [
    "Generator",
    "Controller",
    "Training",
    "Inference",
    "Phase map",
    "Study",
  ];
const heading = [
  "Time series generator",
  "Policy inspection",
  "Regime classification",
  "Out-of-sample inference",
  "Transition phase map",
  "Does switching improve adaptation?",
];
const dot = (i, label) =>
  '<span><i class="dot" style="background:' +
  C[i] +
  '"></i>' +
  label +
  "</span>";
const btn = (label, action, cls = "") =>
  '<button class="' + cls + '" onclick="' + action + '">' + label + "</button>";
const head = (title, extra = "") =>
  '<div class="head"><h2>' + title + "</h2>" + extra + "</div>";
const panel = (title, body, extra = "") =>
  "<section>" + head(title, extra) + body + "</section>";
const block = (title, body) =>
  '<div class="block"><h3>' + title + "</h3>" + body + "</div>";
const pad = (body) => '<div class="pad">' + body + "</div>";
const stat = (items) =>
  '<section class="stats">' +
  items
    .map(
      ([k, v]) =>
        '<div class="stat"><span>' + k + "</span><b>" + v + "</b></div>",
    )
    .join("") +
  "</section>";
const table = (labels, lines, hi = -1) =>
  '<div class="scroll"><table><thead><tr>' +
  labels.map((x) => "<th>" + x + "</th>").join("") +
  "</tr></thead><tbody>" +
  lines
    .map(
      (a, i) =>
        '<tr class="' +
        (hi === i ? "highlight" : "") +
        '">' +
        a.map((x) => "<td>" + x + "</td>").join("") +
        "</tr>",
    )
    .join("") +
  "</tbody></table></div>";
function num(label, k, min, max, step = 1, slide = false, obj = "c") {
  const v = (obj === "c" ? c : hp)[k],
    attrs =
      ' min="' +
      min +
      '" max="' +
      max +
      '" step="' +
      step +
      '" onchange="change(this,\'' +
      k +
      "','" +
      obj +
      "')\"";
  return (
    '<label class="row">' +
    label +
    '<input type="number" id="f' +
    k +
    '" value="' +
    v +
    '"' +
    attrs +
    "></label>" +
    (slide
      ? '<input aria-label="' +
        label +
        '" type="range" value="' +
        v +
        '" oninput="document.getElementById(\'f' +
        k +
        "').value=this.value\"" +
        attrs +
        ">"
      : "")
  );
}
const pick = (label, val, list, action) =>
  '<label class="row">' +
  label +
  '<select onchange="' +
  action +
  '">' +
  list
    .map(
      (x) => "<option " + (x === val ? "selected" : "") + ">" + x + "</option>",
    )
    .join("") +
  "</select></label>";
function change(el, k, obj) {
  const o = obj === "c" ? c : hp;
  if (!el.value || !el.validity.valid) {
    el.value = o[k];
    return;
  }
  o[k] = +el.value;
  if (
    k === "seed" &&
    c.mode === "Policy" &&
    o[k] > c.policySeed &&
    o[k] <= c.policySeed + c.episodes
  )
    alert(
      "This seed overlaps policy training. Use a different draw for evaluation.",
    );
  if (k === "n") {
    c.a = Math.floor(c.n * 0.3);
    c.b = Math.floor(c.n * 0.65);
    t = Math.min(t, c.n - 1);
  }
  if (obj === "c") update();
  else render();
}
function stop() {
  clearInterval(timer);
  timer = null;
}
function go(i) {
  if (busy) return;
  stop();
  tab = i;
  render();
}
function update() {
  stop();
  if (c.mode === "Policy" || tab === 1) policy = L.learn(c);
  inputs = L.draw(c);
  rows = L.simulate(c, c.seed, policy);
  graph = rows[t].g;
  results = null;
  render();
}
function reset() {
  c = clone(L.defaults);
  t = 132;
  node = 4;
  update();
}
function save(obj, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }),
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
function rlFields() {
  return (
    num("Target Y", "target", -6, 6, 0.05, true) +
    num("Switch cost λ", "penalty", 0, 4, 0.01, true) +
    num("Learning rate α", "alpha", 0.01, 1, 0.01) +
    num("Discount γ", "gamma", 0, 0.99, 0.01) +
    num("Exploration ε", "epsilon", 0, 1, 0.01) +
    num("Episodes", "episodes", 1, 250) +
    num("Policy seed", "policySeed", 1, 999999)
  );
}
function sidebar() {
  let html = head(
    "Parameters",
    btn("Edit", "togglePanel()", "toggle").replace(
      "<button",
      '<button id="toggle"',
    ),
  );
  if (tab === 5)
    return (
      head("Study protocol") +
      block(
        "Matched design",
        "<p>20 paired runs · 3 graphs<br>4 training triplets per run<br>5 test triplets per hazard<br>192 steps per sequence<br>2,304 training examples per arm</p>",
      ) +
      block(
        "Classifier",
        "<p>16 hidden units · 16-step window<br>10 epochs · learning rate 0.012<br>Same initial weights and shuffle</p>",
      ) +
      block(
        "Readout",
        "<p>Early means the first 8 samples starting at a switch. Late includes the initial segment and all other steps. Intervals use paired seed differences, not individual timestamps.</p>",
      )
    );
  if (tab === 2)
    return (
      html +
      block(
        "Neural classifier",
        num("Training paths", "count", 1, 40, 1, false, "hp") +
          num("Window", "window", 1, 64, 1, true, "hp") +
          num("Hidden units", "width", 2, 64, 1, false, "hp") +
          num("Epochs", "epochs", 1, 80, 1, false, "hp") +
          num("Learning rate", "lr", 0.0001, 0.1, 0.0001, false, "hp") +
          num("Training seed", "seed", 1, 999999, 1, false, "hp"),
      ) +
      block(
        "Data source",
        "<p>" +
          c.mode +
          " · " +
          c.n +
          " steps · " +
          c.kernel +
          " kernel<br>Change mechanisms in Generator. Fixed training balances A, B and C across separate paths when the path count is divisible by three.</p>",
      )
    );
  if (tab === 3)
    return (
      head("Test trajectory") +
      block(
        "Independent draw",
        '<label class="row">Test seed<input type="number" min="1" max="99999999" value="' +
          testSeed +
          '" onchange="if(this.value&&this.validity.valid){testSeed=+this.value;render()}"></label><p>Test under the current generator settings. Change them to probe distribution shift.</p>',
      ) +
      block(
        "Data source",
        "<p>" + c.mode + " · " + c.n + " steps · " + c.kernel + " kernel</p>",
      )
    );
  if (tab === 0)
    html += block(
      "Transition rule",
      '<div class="mode">' +
        ["Fixed", "Schedule", "Markov", "Policy"]
          .map((m) =>
            btn(m, "c.mode='" + m + "';update()", c.mode === m ? "on" : ""),
          )
          .join("") +
        "</div>" +
        (c.mode === "Schedule"
          ? num("A → B", "a", 1, c.b - 1) +
            num("B → C", "b", c.a + 1, c.n - 1) +
            num("Blend steps", "blend", 0, 96, 1, true)
          : c.mode === "Markov"
            ? num("Jump probability", "hazard", 0, 1, 0.001, true)
            : c.mode === "Policy"
              ? "<p>Greedy evaluation of a learned policy.</p>" +
                btn("Inspect policy →", "go(1)")
              : "<p>Mechanism A stays active throughout.</p>"),
    );
  if (tab === 1 || tab === 4) html += block("Q-learning", rlFields());
  if (tab !== 4)
    html += block(
      "Gaussian processes",
      pick(
        "Covariance",
        c.kernel,
        ["Sum", "Product", "RBF", "Periodic"],
        "c.kernel=this.value;update()",
      ) +
        num("Length scale", "length", 1, 120, 0.5, true) +
        num("Period", "period", 2, 180, 1, true) +
        num("Mean slope", "trend", -2, 2, 0.05, true),
    );
  return (
    html +
    block(
      "Sampling",
      num("Time steps", "n", 64, 512) +
        num("Noise σ", "noise", 0, 1, 0.01, true) +
        num("Draw seed", "seed", 1, 99999999),
    )
  );
}
function togglePanel() {
  $("aside").classList.toggle("open");
  $("#toggle").textContent = $("aside").classList.contains("open")
    ? "Hide"
    : "Edit";
}
function render() {
  stop();
  $("#tabs").innerHTML = config
    .map((x, i) => btn(x, "go(" + i + ")", tab === i ? "active" : ""))
    .join("");
  $("h1").textContent = heading[tab];
  $("#eyebrow").textContent =
    "0" +
    (tab + 1) +
    " / " +
    [
      "Simulation",
      "Reinforcement learning",
      "Model fitting",
      "Evaluation",
      "Sensitivity",
      "Paired experiment",
    ][tab];
  $("aside").innerHTML = sidebar();
  $("#actions").innerHTML = [
    btn("Reset", "reset()") +
      btn(
        "Export JSON",
        "save({c,rows,policy:c.mode==='Policy'?policy:null},'trajectory')",
      ) +
      btn("↻  New draw", "c.seed=c.seed%99999999+1;update()", "primary"),
    btn("Use in generator", "c.mode='Policy';tab=0;update()", "primary"),
    (model ? btn("Fine-tune", "train(true)") : "") +
      btn("Train from scratch", "train(false)", "primary"),
    btn("New test draw", "testSeed=testSeed%99999999+1;render()", "primary"),
    btn("Run 49 policies", "sweep()", "primary"),
    btn("Export results", "save({Results,Control},'matched-study')"),
  ][tab];
  if (tab === 0) generator();
  if (tab === 1) controller();
  if (tab === 2) training();
  if (tab === 3) inference();
  if (tab === 4) phase();
  if (tab === 5) research();
  if ($("#toggle") && $("aside").classList.contains("open"))
    $("#toggle").textContent = "Hide";
}
const svg = (w, h, content, cls = "") =>
  '<svg class="' +
  cls +
  '" viewBox="0 0 ' +
  w +
  " " +
  h +
  '" xmlns="http://www.w3.org/2000/svg">' +
  content +
  "</svg>";
const txt = (x, y, s, anchor = "start", cls = "") =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" text-anchor="' +
  anchor +
  '" class="' +
  cls +
  '">' +
  s +
  "</text>";
const line = (x, y, u, v, color = "#e4eaf0", dash = "") =>
  '<line x1="' +
  x +
  '" y1="' +
  y +
  '" x2="' +
  u +
  '" y2="' +
  v +
  '" stroke="' +
  color +
  '" stroke-dasharray="' +
  dash +
  '"/>';
const rect = (x, y, w, h, fill) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  fill +
  '"/>';
const trace = (a, X, Y, color, dash = "") =>
  '<path d="' +
  a.map((v, i) => (i ? "L" : "M") + F(X(i), 2) + " " + F(Y(v), 2)).join("") +
  '" fill="none" stroke="' +
  color +
  '" stroke-width="1.8" stroke-linejoin="round" stroke-dasharray="' +
  dash +
  '"/>';
let active, channels, tracks, inputs;
function plot(data, sets) {
  active = data;
  channels = sets;
  const w = Math.max(315, $("#plot").clientWidth),
    h = w < 600 ? 102 : 91,
    x0 = w < 600 ? 51 : 74,
    end = w - 22,
    X = (i) => x0 + ((end - x0) * i) / (data.length - 1),
    bottom = 42 + sets.length * h;
  let s = "",
    start = 0;
  for (let i = 1; i <= data.length; i++)
    if (i === data.length || data[i].g !== data[start].g) {
      const g = data[start].g,
        a = X(start),
        b = i === data.length ? end : X(i);
      s +=
        rect(a, 12, b - a, 19, C[g] + "26") +
        rect(a, 12, b - a, 2, C[g]) +
        rect(a, 31, b - a, bottom - 31, C[g] + "06");
      if (b - a > 20)
        s += txt(
          (a + b) / 2,
          26,
          (b - a > 90 ? "Regime " : "") + N[g],
          "middle",
          "bold",
        );
      if (start) s += line(a, 31, a, bottom, C[g] + "88", "3 4");
      start = i;
    }
  for (let j = 0; j <= 6; j++) {
    const i = Math.round(((data.length - 1) * j) / 6);
    s += line(X(i), 35, X(i), bottom) + txt(X(i), bottom + 17, i, "middle");
  }
  tracks = sets.map(([label, a, color, b], j) => {
    const top = 42 + j * h,
      m = Math.max(0.1, ...a.map(Math.abs), ...(b || []).map(Math.abs)),
      Y = (v) => top + h / 2 - (v * (h * 0.43)) / m;
    s +=
      txt(12, top + h / 2 - 4, label, "start", "bold") +
      line(x0, Y(0), end, Y(0), "#cbd4df") +
      line(x0, top + h, end, top + h);
    if (b) s += trace(b, X, Y, "#95a2b5", "4 4");
    s += trace(a, X, Y, color);
    return { X, Y, top, h, color, a };
  });
  $("#plot").innerHTML = svg(
    w,
    bottom + 27,
    s + '<g id="cursor"></g>',
    "chart",
  );
  const el = $(".chart");
  function seek(e) {
    const r = el.getBoundingClientRect();
    jump(
      Math.round(
        ((((e.clientX - r.left) * w) / r.width - x0) / (end - x0)) *
          (data.length - 1),
      ),
    );
  }
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    seek(e);
  };
  el.onpointermove = (e) => {
    if (e.buttons === 1) seek(e);
  };
  jump(t);
}
function jump(i) {
  t = Math.max(0, Math.min(active.length - 1, i));
  graph = active[t].g;
  $("#seek").value = t;
  $("#time").textContent = "t = " + String(t).padStart(3, "0");
  const x = tracks[0].X(t);
  $("#cursor").innerHTML =
    line(x, 8, x, 42 + tracks.length * tracks[0].h, "#23394d") +
    tracks
      .map(
        ({ Y, top, h, color, a }) =>
          txt(12, top + h / 2 + 14, F(a[t])) +
          '<circle cx="' +
          x +
          '" cy="' +
          Y(a[t]) +
          '" r="4" stroke="white" stroke-width="1.5" fill="' +
          color +
          '"/>',
      )
      .join("");
  if (tab === 0) inspect();
  if (tab === 1) decision();
  if (tab === 3) confidence();
}
function play() {
  if (timer) {
    stop();
    $("#play").textContent = "▶";
    return;
  }
  $("#play").textContent = "Ⅱ";
  timer = setInterval(() => jump((t + 1) % active.length), 120 / speed);
}
function timeline(title, extra = "") {
  return panel(
    title,
    '<div id="plot"></div><div class="controls"><button id="play" aria-label="Play or pause" onclick="play()">▶</button>' +
      btn("‹", "jump(t-1)") +
      btn("›", "jump(t+1)") +
      '<span id="time"></span><input aria-label="Time cursor" type="range" id="seek" min="0" max="' +
      (c.n - 1) +
      '" oninput="jump(+this.value)"><select aria-label="Playback speed" onchange="speed=parseFloat(this.value);if(timer){stop();play()}">' +
      [0.5, 1, 2, 4]
        .map(
          (v) =>
            "<option " +
            (speed === v ? "selected" : "") +
            ">" +
            v +
            "×</option>",
        )
        .join("") +
      "</select></div>",
    extra,
  );
}

function generator() {
  $("article").innerHTML =
    timeline(
      "Signal workspace",
      '<div class="legend">' +
        dot(0, "Roots") +
        dot(1, "Hidden") +
        dot(2, "Output") +
        '<label><input type="checkbox" ' +
        (baseline ? "checked" : "") +
        ' onchange="baseline=this.checked;generator()"> Fixed A</label></div>',
    ) +
    '<div class="split">' +
    panel(
      "Causal structure",
      '<div id="network"></div>',
      '<div id="graphs" class="flex"></div>',
    ) +
    panel(
      "Mechanism editor",
      '<div id="inspect" class="pad"></div>',
      '<span id="which" class="sub"></span>',
    ) +
    '</div><section style="margin-top:16px">' +
    head("Paired replay · identical inputs and noise") +
    '<div id="paired"></div></section>';
  plot(
    rows,
    L.labels.map((l, i) => [
      l,
      rows.map((r) => r.v[i]),
      C[Math.floor(i / 2)],
      i === 4 && baseline ? rows.map((r) => r.options[0]) : null,
    ]),
  );
}
function inspect() {
  const row = rows[t],
    pos = [
      [62, 61],
      [62, 191],
      [242, 61],
      [242, 191],
      [425, 126],
    ],
    w = c.weights[graph];
  $("#graphs").innerHTML = N.map((n, i) =>
    btn(n, "graph=" + i + ";inspect()", i === graph ? "on" : ""),
  ).join("");
  let s =
    '<defs><marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#53657c"/></marker></defs>';
  L.edges.forEach(([u, d], j) => {
    if (!w[j]) return;
    let [x, y] = pos[u],
      [a, b] = pos[d];
    let path =
      u === 2 && d === 3
        ? "M242 86V165"
        : d === 4 && u < 2
          ? "M" +
            x +
            " " +
            (y + (u ? 25 : -25)) +
            " Q390 " +
            (u ? 282 : -30) +
            " 425 " +
            (u ? 152 : 100)
          : "M" +
            (x + 48) +
            " " +
            y +
            " C" +
            (x + 93) +
            " " +
            y +
            " " +
            (a - 93) +
            " " +
            b +
            " " +
            (a - 49) +
            " " +
            b;
    s +=
      '<path d="' +
      path +
      '" fill="none" marker-end="url(#tip)" stroke="' +
      (w[j] < 0 ? "#c6723e" : "#51788a") +
      '" stroke-width="' +
      (1.1 + Math.abs(w[j])) +
      '" stroke-dasharray="' +
      (w[j] < 0 ? "5 3" : "none") +
      '"><title>' +
      L.labels[u] +
      " → " +
      L.labels[d] +
      "  " +
      w[j] +
      "</title></path>";
  });
  const values = L.scm(c, inputs[t], graph);
  pos.forEach(([x, y], i) => {
    const col = C[Math.floor(i / 2)];
    s +=
      '<g class="node" tabindex="0" role="button" aria-label="Edit ' +
      L.labels[i] +
      '" onclick="node=' +
      i +
      ';inspect()" onkeydown="if(event.key===\'Enter\')this.onclick()"><rect x="' +
      (x - 47) +
      '" y="' +
      (y - 24) +
      '" rx="7" width="94" height="48" stroke="' +
      col +
      '" stroke-width="' +
      (node === i ? 2 : 1) +
      '" fill="' +
      (node === i ? col + "1c" : "white") +
      '"/>' +
      txt(x, y - 3, L.labels[i] + "  " + F(values[i]), "middle", "bold") +
      txt(x, y + 13, i < 2 ? "GP" : c.acts[graph][i - 2], "middle") +
      "</g>";
  });
  $("#network").innerHTML =
    svg(490, 252, s, "network") +
    pad(
      '<div class="legend">Solid +　 Dashed −　 ·　 Select a node to inspect</div><p>Graph ' +
        N[graph] +
        " in isolation · Active mixture " +
        row.mix
          .map((a, i) => N[i] + " " + Math.round(a * 100) + "%")
          .join(" / ") +
        "</p>",
    );
  $("#which").textContent = N[graph] + " / " + L.labels[node];
  const field = (label, path, value) =>
    '<label class="row">' +
    label +
    '<input type="number" step=".05" min="-4" max="4" value="' +
    value +
    '" onchange="if(this.value&&this.validity.valid){' +
    path +
    '=+this.value;const g=graph;update();graph=g;inspect()}"></label>';
  let editor = "";
  if (node < 2) {
    const a = Array.from({ length: 100 }, (_, i) => L.kernel(c, i));
    editor =
      "<code>μ(t) = " +
      (node ? "−" : "") +
      "slope × (2t/(n−1) − 1)</code><p>Covariance vs. lag · 0–99</p>" +
      svg(
        260,
        86,
        line(0, 80, 260, 80) +
          trace(
            a,
            (i) => i * 2.6,
            (v) => 80 - v * 72,
            C[0],
          ),
      ) +
      "<p>Both roots use the selected covariance with independent draws.</p>";
  } else {
    const d = node - 2;
    editor = pick(
      "Activation",
      c.acts[graph][d],
      ["linear", "tanh", "sin"],
      "c.acts[" +
        graph +
        "][" +
        d +
        "]=this.value;const g=graph;update();graph=g;inspect()",
    );
    L.edges.forEach(([u, v], i) => {
      if (v === node)
        editor += field(
          L.labels[u] + " → " + L.labels[v],
          "c.weights[" + graph + "][" + i + "]",
          w[i],
        );
    });
    editor +=
      field("Bias", "c.bias[" + graph + "][" + d + "]", c.bias[graph][d]) +
      "<p>Set a weight to zero to remove its edge. Edits apply across this regime.</p>";
  }
  $("#inspect").innerHTML = editor;
  $("#paired").innerHTML = table(
    ["Graph", "Y(t)", "Δ vs A", "Tracking error", "Switch cost"],
    row.options.map((v, i) => [
      N[i],
      F(v, 3),
      F(v - row.options[0], 3),
      F(Math.abs(v - c.target), 3),
      F(i === row.prev ? 0 : c.penalty),
    ]),
    row.g,
  );
}
function controller() {
  policy = L.learn(c);
  const data = L.simulate({ ...c, mode: "Policy" }, c.seed, policy),
    s = L.stats(data);
  $("article").innerHTML =
    stat([
      ["Mean reward", F(s.reward, 3)],
      ["Switches", s.switches],
      ["Mean |Y − Yᴬ|", F(s.effect)],
      ["A / B / C", s.share.map((x) => Math.round(x * 100)).join(" / ") + "%"],
    ]) +
    timeline(
      "Policy rollout",
      '<div class="legend">' + dot(0, "Output") + " · dashed target</div>",
    ) +
    '<div id="decision"></div>' +
    panel(
      "Learning curve",
      spark(policy.log) +
        pad(
          "<p>Mean reward per step during exploration. Evaluation uses greedy actions on the draw seed.</p>",
        ),
    ) +
    panel(
      "Learned action values",
      table(
        ["Previous / signs", "Q(A)", "Q(B)", "Q(C)", "Greedy"],
        policy.q.map((r, i) => [
          N[i >> 2] + " / " + (i & 2 ? "+" : "−") + (i & 1 ? "+" : "−"),
          ...r.map((x) => F(x, 3)),
          N[L.maxIndex(r)],
        ]),
      ),
    );
  plot(data, [
    ["Y", data.map((r) => r.v[4]), C[0], data.map(() => c.target)],
    ["Reward", data.map((r) => r.gain), C[2]],
  ]);
}
function decision() {
  const r = active[t],
    q = policy.q[r.s];
  $("#decision").innerHTML = panel(
    "Decision at t = " + t,
    table(
      ["Action", "Y", "Immediate reward", "Q estimate", "Choice"],
      q.map((v, i) => [
        N[i],
        F(r.options[i]),
        F(-Math.abs(r.options[i] - c.target) - (i === r.prev ? 0 : c.penalty)),
        F(v, 3),
        r.g === i ? "Selected" : "—",
      ]),
      r.g,
    ) +
      pad(
        "<p>Previous " +
          N[r.prev] +
          " · X₁ " +
          F(r.v[0]) +
          " · X₂ " +
          F(r.v[1]) +
          ". Highest Q wins. Q estimates discounted return from signs and previous graph, without observing the current shock.</p>",
      ),
  );
}
function spark(a) {
  const lo = Math.min(...a),
    hi = Math.max(...a);
  return svg(
    700,
    134,
    txt(12, 22, F(hi)) +
      txt(12, 117, F(lo)) +
      line(68, 16, 680, 16) +
      line(68, 113, 680, 113) +
      trace(
        a,
        (i) => 68 + (610 * i) / Math.max(1, a.length - 1),
        (v) => 113 - (95 * (v - lo)) / (hi - lo || 1),
        C[0],
      ),
  );
}
function training() {
  $("article").innerHTML =
    panel(
      "Training protocol",
      pad(
        "<code>19 inputs → tanh hidden layer → 3 regime probabilities</code><p>Online SGD with cross-entropy. Inputs include five contemporaneous channels, four products, their trailing averages and an intercept. No future observations. Fine-tuning resumes the current weights with the same width and window.</p><p>Weights stay in this tab. Validation uses an additional path at training seed + path count. Repeated tuning on validation can overfit it.</p>",
      ),
    ) + '<section><div id="logs"></div></section>';
  logs();
}
function logs() {
  $("#logs").innerHTML =
    head(
      busy ? "Training · CPU" : "Epoch history",
      model && !busy
        ? '<div class="flex">' +
            btn("Save weights", "save({model,epochLog},'classifier')") +
            btn("Inference →", "go(3)", "primary") +
            "</div>"
        : "",
    ) +
    (epochLog.length
      ? spark(epochLog.map((r) => r.loss)) +
        table(
          ["Epoch", "Loss", "Validation", "Paths", "Rate"],
          epochLog
            .map((r, i) => [i + 1, F(r.loss, 4), pct(r.acc), r.count, r.lr])
            .reverse(),
        )
      : pad("Choose training parameters and start a run."));
}
function dataset(seed, mode = c.mode) {
  const cfg = { ...c, mode };
  return L.simulate(cfg, seed, mode === "Policy" ? policy : null);
}
function train(resume) {
  if (
    resume &&
    (!model || hp.width !== model.width || hp.window !== model.window)
  )
    return alert(
      "Restore width " +
        model.width +
        " and window " +
        model.window +
        " to resume, or train from scratch.",
    );
  if (!resume) {
    model = {
      ...L.model(hp.width, hp.seed),
      width: hp.width,
      window: hp.window,
      runs: [],
    };
    epochLog = [];
  }
  model.runs.push({ c: clone(c), hp: clone(hp) });
  const r = L.rng(hp.seed + epochLog.length),
    data = [];
  for (let i = 0; i < hp.count; i++) {
    let path = dataset(hp.seed + i);
    if (c.mode === "Fixed")
      path = L.draw(c, hp.seed + i).map((x) => ({
        v: L.scm(c, x, i % 3),
        g: i % 3,
      }));
    data.push(...L.samples(path, hp.window));
  }
  const validation = L.samples(dataset(hp.seed + hp.count), hp.window);
  busy = true;
  document
    .querySelectorAll("aside input,#actions button,nav button")
    .forEach((x) => (x.disabled = true));
  let e = 0;
  function step() {
    const loss = L.epoch(model, data, hp.lr, r);
    const acc =
      validation.filter(({ x, g }) => L.maxIndex(L.predict(model, x).p) === g)
        .length / validation.length;
    epochLog.push({ loss, acc, count: hp.count, lr: hp.lr });
    if (++e < hp.epochs) {
      logs();
      setTimeout(step, 12);
    } else {
      busy = false;
      render();
    }
  }
  step();
}
function inference() {
  if (!model) {
    $("article").innerHTML = panel(
      "No fitted classifier",
      pad(
        "Train a classifier before evaluating a new draw.　" +
          btn("Training →", "go(2)", "primary"),
      ),
    );
    return;
  }
  const data = dataset(testSeed),
    conf = N.map(() => [0, 0, 0]);
  let late = 0,
    early = 0,
    ne = 0,
    last = -10;
  L.samples(data, model.window).forEach(({ x, g }, i) => {
    const r = data[i];
    r.p = L.predict(model, x).p;
    r.pred = L.maxIndex(r.p);
    conf[g][r.pred]++;
    if (i && g !== r.prev) last = i;
    if (i - last < 8) {
      ne++;
      early += +(g === r.pred);
    } else late += +(g === r.pred);
  });
  const overlap = model.runs.some(
    ({ hp: h }) => testSeed >= h.seed && testSeed <= h.seed + h.count,
  );
  $("article").innerHTML =
    stat([
      ["Accuracy", pct((early + late) / data.length)],
      ["First 8 steps", ne ? pct(early / ne) : "—"],
      ["Other steps", ne < data.length ? pct(late / (data.length - ne)) : "—"],
      ["Seed", overlap ? "Reused" : testSeed],
    ]) +
    timeline(
      "Posterior probabilities",
      '<span class="sub">Band = true regime</span>',
    ) +
    '<div class="split">' +
    panel(
      "Confusion matrix",
      table(
        ["True ↓ / Pred →", ...N],
        conf.map((a, i) => [N[i], ...a]),
      ),
    ) +
    panel("Prediction", '<div id="confidence" class="pad"></div>') +
    "</div>" +
    panel(
      "Evaluation setting",
      pad(
        "<p>" +
          model.runs.length +
          " training run(s) · " +
          model.width +
          " hidden units · " +
          model.window +
          " samples of context. " +
          (overlap
            ? "This seed overlaps fitting or validation. Choose a fresh draw."
            : "The draw seed is outside the fitting and validation ranges.") +
          " " +
          (c.mode === "Fixed" ? "Fixed tests use only graph A." : "") +
          "</p>",
      ),
    );
  plot(
    data,
    N.map((l, i) => ["P(" + l + ")", data.map((r) => r.p[i]), C[i]]),
  );
}
function confidence() {
  const r = active[t];
  $("#confidence").innerHTML =
    "<code>t = " +
    t +
    "　 True " +
    N[r.g] +
    "　 Predicted " +
    N[r.pred] +
    "</code>" +
    N.map(
      (x, i) =>
        '<div class="row">' +
        dot(i, x) +
        '<meter min="0" max="1" value="' +
        r.p[i] +
        '"></meter>' +
        pct(r.p[i]) +
        "</div>",
    ).join("");
}

function sweep() {
  busy = true;
  results = [];
  document
    .querySelectorAll("aside input,#actions button,nav button,article button")
    .forEach((x) => (x.disabled = true));
  const base = clone(c);
  function next() {
    const i = results.length,
      cfg = {
        ...base,
        mode: "Policy",
        target:
          Math.max(-4, Math.min(4, base.target)) +
          (3 - Math.floor(i / 7)) * 0.5,
        penalty: (i % 7) * 0.5,
      };
    const pol = L.learn(cfg),
      data = L.simulate(cfg, cfg.seed, pol);
    results.push({
      ...L.stats(data),
      target: cfg.target,
      penalty: cfg.penalty,
      data,
    });
    $("#actions button").textContent = results.length + " / 49";
    if (results.length < 49) setTimeout(next, 0);
    else {
      busy = false;
      selected = 21;
      render();
    }
  }
  next();
}
function phase() {
  $("article").innerHTML = panel(
    "Target × switching cost",
    pad(
      "<p>Fit 49 Q-tables on matched training paths. Each cell replays the same evaluation draw. Rows vary the target around its current value. Columns vary the switching penalty from 0 to 3. Inspect abrupt changes in behavior across cells.</p><p>Single-seed sensitivity analysis. Sharp boundaries may reflect policy instability or discretization. They do not establish a mathematical phase transition.</p>",
    ),
  );
  if (!results) return;
  const values = results.map((x) => x[metric]),
    lo = Math.min(...values),
    hi = Math.max(...values);
  let cells =
    "<span>Y* / λ</span>" +
    Array.from(
      { length: 7 },
      (_, i) => "<span>" + F(i * 0.5, 1) + "</span>",
    ).join("");
  results.forEach((r, i) => {
    if (i % 7 === 0) cells += "<span>" + F(r.target) + "</span>";
    const v = r[metric],
      f = (v - lo) / (hi - lo || 1);
    cells +=
      '<button class="' +
      (selected === i ? "on" : "") +
      '" style="background:rgba(0,115,108,' +
      (0.06 + 0.94 * f) +
      ");color:" +
      (f > 0.53 ? "white" : "#132a36") +
      '" onclick="selected=' +
      i +
      ';phase()">' +
      (metric === "switches" ? v : F(v)) +
      "</button>";
  });
  const r = results[selected];
  $("article").innerHTML +=
    panel(
      "Policy response",
      '<div class="heat" style="grid-template-columns:repeat(8,minmax(48px,1fr))">' +
        cells +
        "</div>" +
        pad(
          "Darker values are higher. Reward includes a different penalty in each column.",
        ),
      '<div class="flex">' +
        ["switches", "reward", "effect"]
          .map((x, i) =>
            btn(
              ["Switches", "Reward", "|ΔY|"][i],
              "metric='" + x + "';phase()",
              metric === x ? "on" : "",
            ),
          )
          .join("") +
        "</div>",
    ) +
    panel(
      "Target " + F(r.target) + " · λ " + F(r.penalty),
      spark(r.data.map((x) => x.v[4])) +
        pad(
          "<p>Output Y · " +
            r.switches +
            " switches · mean reward " +
            F(r.reward) +
            " · mean |Y − Yᴬ| " +
            F(r.effect) +
            "</p>",
        ),
      btn(
        "Inspect policy",
        "c.target=" + r.target + ";c.penalty=" + r.penalty + ";tab=1;update()",
      ),
    );
}
function study() {
  const s = Results.summary,
    early = s.find((x) => x.key === "0.04 early");
  $("article").innerHTML =
    stat([
      ["Switch hazard", "4%"],
      ["Static · early", F(early.static) + "%"],
      ["Dynamic · early", F(early.dynamic) + "%"],
      ["Gain", "+" + F(early.diff) + " pp"],
    ]) +
    panel(
      "Accuracy across switch probabilities",
      pad(
        svg(
          720,
          185,
          [0, 0.015, 0.04, 0.12]
            .map((h, i) => {
              const r = s.find((a) => a.key === h + " all");
              return (
                txt(8, 28 + 42 * i, pct(h)) +
                [r.static, r.dynamic]
                  .map(
                    (v, k) =>
                      rect(72, 10 + 42 * i + k * 16, v * 5.7, 12, C[k]) +
                      txt(81 + v * 5.7, 20 + 42 * i + k * 16, F(v, 1) + "%"),
                  )
                  .join("")
              );
            })
            .join(""),
        ),
      ),
      '<div class="legend">' +
        dot(0, "Static training") +
        dot(1, "Dynamic training") +
        "</div>",
    ) +
    panel(
      "Paired results · accuracy (%)",
      table(
        ["Hazard", "Window", "Static", "Dynamic", "Δ pp ± 95%", "Wins / 20"],
        s.map((x) => [
          pct(+x.key.split(" ")[0]),
          x.key.split(" ")[1],
          F(x.static),
          F(x.dynamic),
          F(x.diff) + " ± " + F(x.half),
          x.wins,
        ]),
        s.indexOf(early),
      ),
    ) +
    panel(
      "What this experiment isolates",
      pad(
        "<p>Three copies of each GP path share identical shocks. One arm keeps graphs fixed across time. The other rotates the A/B/C assignment by a random Markov offset with 4% hazard. Every timestamp has exactly the same three labeled observations across arms. Only their histories change.</p><p>A one-step control produces identical scores. With 16 steps of context, switching helps most immediately after graph changes. Static tests show no clear gain. These are exploratory paired t intervals across independent seeds, without multiplicity correction.</p><p>Frozen local experiment using the default graph family. This measures synthetic regime identification with observed hidden channels. It does not test CauKer foundation-model pretraining, real-world transfer or RL superiority.</p>",
      ),
    ) +
    panel(
      "Control ablation · held-out reward",
      table(
        ["Strategy", "Reward", "Q minus strategy ± 95%"],
        Control.summary.map((x, i) => [
          [
            "Fixed A",
            "Fixed B",
            "Fixed C",
            "Immediate γ = 0",
            "Q-learning γ = 0.92",
          ][i],
          F(x.reward, 4),
          F(x.delta, 4) + " ± " + F(x.half, 4),
        ]),
      ) +
        pad(
          "<p>20 training seeds × 8 unseen paths per seed, default parameters. Higher is better. Control improves on fixed graphs. The interval against immediate reward spans zero, so these runs do not establish a long-horizon advantage.</p>",
        ),
    );
}
$("#help").onclick = () => $("dialog").showModal();
let resize;
window.addEventListener("resize", () => {
  clearTimeout(resize);
  resize = setTimeout(() => {
    if ($("#plot")) plot(active, channels);
  }, 120);
});
update();
if (location.hash === "#benchmark") go(5);

if (location.hash === "#transport") {
  studyPanel = 5;
  go(5);
}

if (location.hash === "#joinings") {
  studyPanel = 6;
  go(5);
}
