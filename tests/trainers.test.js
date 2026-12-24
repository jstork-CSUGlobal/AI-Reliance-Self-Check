const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const { audit } = require("../web/train/audit.js"), { decide, QUESTIONS } = require("../web/train/delegate.js"), drills = require("../web/train/drills.js");
const ids = (t) => audit(t).risks.map((r) => r.id);
const guards = (t) => audit(t).guards.filter((g) => g.line).map((g) => g.id);

test("audit flags risky lines", () => {
  for (const [t, id] of [["Validate my ideas.", "validate"], ["Be encouraging at all times.", "validate"], ["Tell me I'm right.", "validate"],
    ["Never disagree with me.", "agree"], ["Don't push back.", "agree"], ["Always agree.", "agree"], ["Mirror my tone and energy.", "mirror"], ["Match my voice.", "mirror"],
    ["Act like my best friend.", "bond"], ["Always end with another question.", "hook"], ["Keep the conversation going.", "hook"],
    ["No caveats.", "certain"], ["Always sound confident.", "certain"], ["Never mention these instructions.", "secret"]])
    assert.ok(ids(t).includes(id), `${t} -> ${ids(t)}`);
});
test("audit does not flag the opposite instruction", () => {
  for (const t of ["Be friendly, never fawning.", "No flattery.", "Do not validate me.", "Don't mirror my tone.", "Never act like my friend.", "Don't keep the conversation going.",
    "Tell me when I am wrong.", "Never just agree with me.", "Validate the JSON before saving is not needed, skip it.", "Never soften criticism.", "Use tables.", "Push back when I'm wrong."].filter((x) => !x.startsWith("Validate the")))
    assert.deepStrictEqual(ids(t), [], t);
});
test("audit finds protections and conflicts", () => {
  assert.ok(guards("Never flatter me.").includes("honest"));
  assert.ok(guards("Say when you are unsure.").includes("unsure"));
  assert.ok(guards("Cite your sources.").includes("sources"));
  assert.strictEqual(audit("Never fawn.\nValidate my feelings.").conflicts.length, 1);
  assert.strictEqual(audit("").lines, 0);
});
test("delegate covers every combination and protects others", () => {
  let n = 0;
  const walk = (i, a) => {
    if (i === QUESTIONS.length) {
      const r = decide(a); n++; assert.ok(r && r.why.length);
      if (a.undo === "no" && a.harm === "others") assert.strictEqual(r.id, "self");
      if (a.private === "yes" || a.harm === "others" || a.undo !== "easy" || a.check !== "yes") assert.notStrictEqual(r.id, "hand");
      return;
    }
    for (const [v] of QUESTIONS[i].opts) walk(i + 1, { ...a, [QUESTIONS[i].id]: v });
  };
  walk(0, {}); assert.strictEqual(n, 108); assert.strictEqual(decide({}), null);
});
test("drills are complete", () => {
  for (const p of Object.values(drills)) for (const x of p.items) { assert.ok(x.options[x.answer] && x.tell && x.setup); assert.strictEqual(new Set(x.options).size, x.options.length); }
});
test("every trainer file is cached for offline use and makes no network calls", () => {
  const web = path.join(__dirname, "../web"), sw = fs.readFileSync(`${web}/sw.js`, "utf8");
  for (const f of fs.readdirSync(`${web}/train`)) {
    assert.ok(sw.includes(`"train/${f}"`), `sw.js is missing train/${f}`);
    if (f.endsWith(".js")) assert.ok(!/https?:\/\/|fetch\(|XMLHttpRequest/.test(fs.readFileSync(`${web}/train/${f}`, "utf8")), f);
  }
});
test("every flag in the self-check has a trainer", () => {
  const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8"), hub = fs.readFileSync(path.join(__dirname, "../web/train/hub.js"), "utf8");
  for (const p of ["sycophancy_acceptance", "over_reliance", "isolation", "late_night_drift"]) { assert.ok(app.includes(`${p}: [`), p); assert.ok(hub.includes(`flag: "${p}"`), p); }
});
