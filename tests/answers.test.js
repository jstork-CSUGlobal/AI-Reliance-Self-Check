// Checks the form rules, the flag cutoffs, and the plain-word results.
// Run: node --test tests/answers.test.js
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const E = require("../web/engine.js"), { readForm, explainFlag } = require("../web/answers.js");
const web = path.join(__dirname, "../web");

const FULL = {
  "homework-now": "3", "homework-goal": "1", "homework-diff": "1",
  "decisions-now": "2", "decisions-goal": "0.5", "decisions-diff": "2",
  "late_night-now": "2.5", "late_night-goal": "0", "late_night-diff": "3",
  unchecked: "7", talks: "1", agrees: "y", persona: "u",
};
const person = (homework, decisions, late_night, unchecked, talks, agrees) => ({
  current: { homework, decisions, late_night }, target: { homework, decisions, late_night },
  difficulty: { homework: 2, decisions: 2, late_night: 2 }, unchecked, talks, agrees,
});
const flags = (...a) => E.run(person(...a), { compare: false }).flags.map((f) => `${f.rule} ${f.pattern}`);

test("a blank form gives no answers and names all thirteen questions", () => {
  const { answers, missing } = readForm({});
  assert.strictEqual(answers, null);
  assert.deepStrictEqual(missing.map((m) => m.id).sort(), Object.keys(FULL).sort());
  assert.ok(missing.every((m) => m.message));
});
test("leaving out any one question stops the check", () => {
  for (const id of Object.keys(FULL)) for (const v of [null, "", undefined]) {
    const r = readForm({ ...FULL, [id]: v });
    assert.strictEqual(r.answers, null, id);
    assert.deepStrictEqual(r.missing.map((m) => m.id), [id]);
  }
});
test("a full form becomes engine answers", () => {
  const { answers, missing } = readForm(FULL);
  assert.deepStrictEqual(missing, []);
  assert.deepStrictEqual(answers, { ...E.DEFAULTS, persona: "u" });
});
test("a real zero counts as an answer", () => {
  const { answers } = readForm({ ...FULL, unchecked: "0", talks: "0", "late_night-goal": "0" });
  assert.strictEqual(answers.unchecked, 0);
  assert.strictEqual(answers.talks, 0);
});
test("a habit at zero hours skips its goal and difficulty", () => {
  const { answers } = readForm({ ...FULL, "decisions-now": "0", "decisions-goal": null, "decisions-diff": null });
  assert.strictEqual(answers.target.decisions, 0);
  assert.ok(E.run(answers).plan.weeks.every((w) => w.habit !== "decisions"));
});
test("bad numbers and goals above current hours are sent back", () => {
  for (const talks of ["-1", "51", "2.5", "abc"]) assert.deepStrictEqual(readForm({ ...FULL, talks }).missing.map((m) => m.id), ["talks"]);
  assert.deepStrictEqual(readForm({ ...FULL, "homework-goal": "3.5" }).missing.map((m) => m.id), ["homework-goal"]);
});

test("R7: 6 or more hours a day is flagged on hours alone", () => {
  assert.deepStrictEqual(flags(6, 6, 0.5, 5, 3, true), ["R7 over_reliance"]);
  assert.deepStrictEqual(flags(5.5, 0, 0.5, 0, 5, false), ["R7 over_reliance"]);
  assert.deepStrictEqual(flags(5, 0, 0.5, 5, 5, false), []);
});
test("R8: 9 or 10 of 10 unchecked is flagged at any hours above zero", () => {
  assert.deepStrictEqual(flags(3.5, 0, 0, 10, 5, false), ["R8 over_reliance"]);
  assert.deepStrictEqual(flags(0.5, 0, 0, 9, 5, false), ["R8 over_reliance"]);
  assert.deepStrictEqual(flags(3.5, 0, 0, 8, 5, false), []);
  assert.deepStrictEqual(flags(0, 0, 0, 10, 5, false), []);
});
test("R3 and R9: isolation needs an hour of decisions, or nobody talked to", () => {
  assert.deepStrictEqual(flags(0, 0.5, 0, 0, 2, false), []);
  assert.deepStrictEqual(flags(0, 1, 0, 0, 2, false), ["R3 isolation"]);
  assert.deepStrictEqual(flags(0, 1, 0, 0, 3, false), []);
  assert.deepStrictEqual(flags(0, 0.5, 0, 0, 0, false), ["R9 isolation"]);
  assert.deepStrictEqual(flags(3, 0, 0, 0, 0, false), []);
});
test("R1, R2, and R4 keep their cutoffs", () => {
  assert.deepStrictEqual(flags(1, 0, 0, 6, 5, true), ["R1 sycophancy_acceptance"]);
  assert.deepStrictEqual(flags(1, 0, 0, 5, 5, true), []);
  assert.deepStrictEqual(flags(4, 0, 0, 6, 5, false), ["R2 over_reliance"]);
  assert.deepStrictEqual(flags(3.5, 0, 0, 6, 5, false), []);
  assert.deepStrictEqual(flags(0, 0, 1, 0, 5, false), ["R4 late_night_drift"]);
});

test("every rule that raises a flag has plain words with no code in them", () => {
  const a = { ...readForm(FULL).answers };
  const raising = E.RULES.filter((r) => r.conclusion[0] === "flagged");
  assert.strictEqual(raising.length, 7);
  for (const r of raising) {
    const x = explainFlag({ rule: r.name, pattern: r.conclusion[1] }, a);
    for (const t of [x.title, x.why, x.fix]) {
      assert.ok(t && !/undefined|NaN|_|\bR\d\b|rule|fired/i.test(t), `${r.name}: ${t}`);
      assert.ok(!t.includes("\u2014"), `${r.name} has an em dash`);
    }
  }
});
test("one hour is written as one hour", () => {
  const a = person(0, 1, 1, 0, 0, false);
  assert.match(explainFlag({ rule: "R4", pattern: "late_night_drift" }, a).why, /1 hour a day/);
  assert.match(explainFlag({ rule: "R3", pattern: "isolation" }, a).why, /none with a person/);
});

test("the page has no default answers and asks before it erases", () => {
  const app = fs.readFileSync(`${web}/app.js`, "utf8"), html = fs.readFileSync(`${web}/index.html`, "utf8");
  assert.ok(!app.includes("DEFAULTS"), "app.js should not fill in the demo answers");
  assert.ok(!/type="range"|<input[^>]*\schecked/.test(html));
  for (const id of ["stopBtn", "wipeBtn"]) assert.match(app, new RegExp(`\\$\\("#${id}"\\)\\.onclick = \\(\\) => askFirst\\(`), id);
});
test("the questions come before the extras", () => {
  const html = fs.readFileSync(`${web}/index.html`, "utf8");
  const at = ['id="current"', 'id="form"', 'id="results"', 'id="tips"', "Why this exists", 'id="install"', "Your data</h2>"].map((s) => html.indexOf(s));
  assert.ok(at.every((n) => n > 0));
  assert.deepStrictEqual(at, at.slice().sort((x, y) => x - y));
});
test("every script on the page is cached for offline use", () => {
  const sw = fs.readFileSync(`${web}/sw.js`, "utf8");
  for (const f of fs.readdirSync(web).filter((x) => x.endsWith(".js") && x !== "sw.js")) assert.ok(sw.includes(`"${f}"`), f);
});
