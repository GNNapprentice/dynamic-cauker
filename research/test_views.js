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
  "dc04",
  "transport",
  "bounds",
  "couplings",
  "joint-replay",
  "joinings",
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
for (const mode of ["Relabel only", "Single switch", "Policy", "Markov"]) {
  const values = vm.runInContext(
    `(()=>{
 studyPanel=5;ot.mode='${mode}';research()
 const {fixed,moving}=ensemble,n=c.n
 for(let j=0;j<n;j++){
   if(pathCosts(fixed,moving,j,j).costs.some(x=>!Number.isFinite(x))||Math.min(...pathCosts(fixed,moving,j,j).costs)!==0)throw Error('Marginal change')
 }
 const paths=pathCosts(fixed,moving,0,n-1)
 return [paths.costs[paths.best],paths.costs[0]]
 })()`,
    ctx,
  );
  assert.match(els.article.innerHTML, /Path W₂/);
  assert.doesNotMatch(els.article.innerHTML, /NaN|undefined|Infinity/);
  assert.ok(values[0] <= values[1]);
  if (mode === "Relabel only") assert.equal(values[0], 0);
  if (mode === "Single switch") assert.ok(values[0] > 0);
}
console.log("Path coupling checks passed");
for (const [k, p, q, mode] of [
  [2, 10, 90, "Bridge"],
  [3, 4, 12, "Online"],
  [3, 50, 50, "Independent"],
]) {
  vm.runInContext(
    `studyPanel=6;jc.mode="${mode}";selectRates(${k},${p},${q})`,
    ctx,
  );
  assert.match(els.article.innerHTML, /All stationary joinings/);
  assert.doesNotMatch(els.article.innerHTML, /NaN|undefined|Infinity/);
  if (k === 2) assert.match(els.article.innerHTML, /Optimum · 40.00%/);
}
console.log("Joinings views passed");
