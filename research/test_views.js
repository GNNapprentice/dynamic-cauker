const vm = require("node:vm"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const els = {};
const ui = {
  querySelector: (k) =>
    (els[k] ??= {
      classList: { contains: () => false },
      insertAdjacentHTML(_, v) {
        this.innerHTML = v + this.innerHTML;
      },
    }),
};
const ctx = vm.createContext({
  document: ui,
  window: { addEventListener() {} },
  location: { hash: "#benchmark" },
  clearInterval() {},
});
for (const file of [
  "engine",
  "results",
  "control",
  "dc02",
  "transfer",
  "dc03",
  "scale",
  "anticipation",
  "benchmark",
  "app",
]) {
  let src = fs.readFileSync(__dirname + "/../public/" + file + ".js", "utf8");
  if (file === "app") src = src.replace(/\nupdate\(\);\n/, "\n");
  vm.runInContext(src, ctx);
}
for (const name of vm.runInContext("Object.keys(dcLabels)", ctx)) {
  vm.runInContext("warningCase=" + JSON.stringify(name) + ";research()", ctx);
  assert.match(els.article.innerHTML, /First alarm/);
  assert.doesNotMatch(els.article.innerHTML, /NaN|undefined|Infinity/);
}
vm.runInContext("studyPanel=4;research()", ctx);
assert.match(els.article.innerHTML, /Paired sensors/);
assert.ok(
  vm.runInContext(
    "sensorDraw(.5,1,42).every(x=>(x.p>.5)===(x.instant===1))",
    ctx,
  ),
);
vm.runInContext("studyPanel=1", ctx);
for (const name of vm.runInContext("Object.keys(cases)", ctx)) {
  vm.runInContext("condition=" + JSON.stringify(name) + ";research()", ctx);
  assert.match(els.article.innerHTML, /Test replay/);
  assert.doesNotMatch(els.article.innerHTML, /NaN|undefined|Infinity/);
}
vm.runInContext("studyPanel=2;research()", ctx);
assert.match(els.article.innerHTML, /ECG200/);
vm.runInContext("studyPanel=0;research()", ctx);
assert.match(els.article.innerHTML, /Paired results/);
console.log("All research views rendered");
