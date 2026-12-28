// Checks that web/engine.js gives the same answers as reliance_planner.py.
// Run: node tests/parity.test.js
const { execFileSync } = require("child_process");
const path = require("path");
const assert = require("assert");
const E = require("../web/engine.js");

// Defaults, a seeded spread of random cases, and people right at the rule cutoffs.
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
const spread = cases.length;
// [homework, decisions, late night, unchecked, talks, agrees], each cutting only half an hour.
for (const [hw, de, la, unchecked, talks, agrees] of [
  [6, 6, 0.5, 5, 3, true], [6, 0, 0, 0, 5, false], [5.5, 0, 0, 5, 5, false],
  [3.5, 0, 0, 10, 5, false], [0.5, 0, 0, 9, 5, false], [3.5, 0, 0, 8, 5, false], [0, 0, 0, 10, 5, false],
  [0, 0.5, 0, 0, 2, false], [0, 1, 0, 0, 2, false], [0, 0.5, 0, 0, 0, false], [0, 0, 1, 0, 0, false],
]) {
  const current = { homework: hw, decisions: de, late_night: la };
  const target = { homework: Math.max(0, hw - 0.5), decisions: de, late_night: la };
  cases.push({ current, target, difficulty: { homework: 2, decisions: 2, late_night: 2 }, unchecked, talks, agrees });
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

// Reaching the target does not skip required support setup.
const atTargetWithFlag = {
  current: { homework: 0, decisions: 0, late_night: 0 },
  target: { homework: 0, decisions: 0, late_night: 0 },
  difficulty: { homework: 1, decisions: 2, late_night: 3 },
  unchecked: 6, talks: 3, agrees: true,
};
const supportOnly = E.run(atTargetWithFlag);
assert.deepStrictEqual(supportOnly.flags.map((f) => f.pattern), ["sycophancy_acceptance"]);
assert.deepStrictEqual(supportOnly.needed, ["pushback_prompt"]);
assert.deepStrictEqual(supportOnly.plan.weeks.map((w) => w.kind), ["setup"]);
assert.strictEqual(supportOnly.plan.weeks[0].action,
  `set up: ${E.SUPPORT_STEPS.pushback_prompt}`);
assert.deepStrictEqual(supportOnly.plan.weeks[0].hours, [0, 0, 0]);

// With no cuts and no required support, no plan is needed.
const noPlan = E.run({ ...atTargetWithFlag, unchecked: 5, agrees: false });
assert.deepStrictEqual(noPlan.flags, []);
assert.strictEqual(noPlan.plan, null);

// A plan with cuts opens with one, and hard habits still get big cuts.
// Setup-only weeks are fine when every habit is already at its target.
let planned = 0;
for (const now of [0.5, 1, 2, 3]) for (const diff of [1, 2, 3])
  for (const unchecked of [3, 7]) for (const talks of [1, 5]) for (const only of [null, ...E.HABITS]) {
    const c = { current: {}, target: {}, difficulty: {}, unchecked, talks, agrees: true };
    for (const h of E.HABITS) {
      c.current[h] = only && only !== h ? 0 : now;
      c.target[h] = 0;
      c.difficulty[h] = diff;
    }
    const kinds = E.run(c).plan.weeks.map((w) => w.kind);
    assert.notStrictEqual(kinds[0], "setup", `opens with a cut: ${JSON.stringify(c)}`);
    if (now >= 2) assert.ok(kinds.includes("big"), `uses a big cut: ${JSON.stringify(c)}`);
    planned++;
  }

const d = E.run(E.DEFAULTS);
console.log(`ok: ${spread} parity cases, ${cases.length - spread} cutoff cases, support-only edge case, ${planned} plan-shape cases. Defaults: ${d.plan.weeks.length} weeks, ` +
  `cost ${d.plan.cost}, A* ${d.plan.expanded} vs UCS ${d.uniform.expanded} expanded.`);
