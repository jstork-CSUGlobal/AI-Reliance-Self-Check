// Checks that web/engine.js gives the same answers as reliance_planner.py.
// Run: node tests/parity.test.js
const { execFileSync } = require("child_process");
const path = require("path");
const assert = require("assert");
const E = require("../web/engine.js");

// Defaults plus a seeded spread of random cases.
let seed = 510;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (xs) => xs[Math.floor(rand() * xs.length)];
const hrs = [0, 0.5, 1, 1.5, 2, 2.5, 3];
const cases = [JSON.parse(JSON.stringify(E.DEFAULTS))];
for (let i = 0; i < 40; i++) {
  const c = { current: {}, target: {}, difficulty: {},
    unchecked: Math.floor(rand() * 11), talks: Math.floor(rand() * 6), agrees: rand() < 0.5 };
  for (const h of E.HABITS) {
    c.current[h] = pick(hrs);
    c.target[h] = pick(hrs.filter((x) => x <= c.current[h]));
    c.difficulty[h] = 1 + Math.floor(rand() * 3);
  }
  cases.push(c);
}

const py = JSON.parse(execFileSync("python3", [path.join(__dirname, "python_reference.py")],
  { input: JSON.stringify(cases) }).toString());

cases.forEach((c, i) => {
  const js = E.run(c);
  const want = py[i];
  const tag = `case ${i}`;
  assert.deepStrictEqual(js.flags.map((f) => f.pattern), want.flags, `${tag} flags`);
  assert.deepStrictEqual(js.atRisk.map((r) => r.habit), want.at_risk, `${tag} at risk`);
  assert.deepStrictEqual(js.needed, want.needed, `${tag} needed`);
  if (want.plan === null) { assert.strictEqual(js.plan, null, `${tag} plan`); return; }
  assert.deepStrictEqual(js.plan.weeks.map((w) => w.action), want.plan.actions, `${tag} actions`);
  assert.strictEqual(js.plan.cost, want.plan.cost, `${tag} cost`);
  assert.strictEqual(js.plan.expanded, want.plan.expanded, `${tag} A* expanded`);
  assert.strictEqual(js.uniform.cost, want.plan.uniform_cost, `${tag} UCS cost`);
  assert.strictEqual(js.uniform.expanded, want.plan.uniform_expanded, `${tag} UCS expanded`);
});
const d = E.run(E.DEFAULTS);
console.log(`ok: ${cases.length} cases match. Defaults: ${d.plan.weeks.length} weeks, ` +
  `cost ${d.plan.cost}, A* ${d.plan.expanded} vs UCS ${d.uniform.expanded} expanded.`);
