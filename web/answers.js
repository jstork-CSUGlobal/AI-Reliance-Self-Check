/*
 * Two small jobs between the form and the engine:
 *   readForm     turns what the form holds into answers, and lists what is still blank.
 *   explainFlag  says what a flag means in plain words, using the person's own numbers.
 * No DOM here, so tests/answers.test.js can run it in Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./engine.js"));
  else root.ARSCAnswers = factory(root.RelianceEngine);
})(typeof self !== "undefined" ? self : this, function (E) {
  "use strict";

  const blank = (v) => v === null || v === undefined || String(v).trim() === "";

  /**
   * raw holds strings as the form has them, or null when nothing is picked.
   * A blank is never turned into a number. Returns {answers, missing}, and
   * answers is null until nothing is missing.
   * A habit at 0 hours has nothing to cut, so its goal and difficulty are not asked.
   */
  function readForm(raw) {
    const a = { current: {}, target: {}, difficulty: {} };
    const missing = [];
    const need = (id, message) => missing.push({ id, message });
    for (const h of E.HABITS) {
      const now = raw[`${h}-now`], goal = raw[`${h}-goal`], diff = raw[`${h}-diff`];
      if (blank(now)) need(`${h}-now`, "Pick a number of hours. 0 counts.");
      else a.current[h] = Number(now);
      if (!blank(now) && Number(now) === 0) { a.target[h] = 0; a.difficulty[h] = 2; continue; }
      if (blank(goal)) need(`${h}-goal`, "Pick the hours you want.");
      else if (!blank(now) && Number(goal) > Number(now)) need(`${h}-goal`, "Pick a goal that is not more than your hours now.");
      else a.target[h] = Number(goal);
      if (blank(diff)) need(`${h}-diff`, "Pick one.");
      else a.difficulty[h] = Number(diff);
    }
    if (blank(raw.unchecked)) need("unchecked", "Pick a number from 0 to 10.");
    else a.unchecked = Number(raw.unchecked);
    const talks = blank(raw.talks) ? NaN : Number(raw.talks);
    if (!Number.isInteger(talks) || talks < 0 || talks > 50) need("talks", "Type a whole number from 0 to 50.");
    else a.talks = talks;
    if (blank(raw.agrees)) need("agrees", "Pick yes or no.");
    else a.agrees = raw.agrees === "y";
    if (blank(raw.persona)) need("persona", "Pick one. Not sure is a fine answer.");
    else a.persona = raw.persona;
    return { answers: missing.length ? null : a, missing };
  }

  const hours = (h) => (h === 1 ? "1 hour" : `${h} hours`);
  const sum = (o) => E.HABITS.reduce((s, h) => s + o[h], 0);

  const TITLES = {
    sycophancy_acceptance: "It agrees, so you stop checking",
    over_reliance: "You lean on it a lot",
    isolation: "Your decisions go to a chatbot first",
    late_night_drift: "Late nights with a chatbot",
  };
  const TRY = {
    sycophancy_acceptance: "Ask the chatbot to argue the other side before you decide.",
    over_reliance: "Check one answer a day somewhere else.",
    isolation: "Pick one person to talk your decisions over with.",
    late_night_drift: "Charge your phone outside the bedroom.",
  };
  // One entry per rule that raises a flag.
  const WHY = {
    R1: (a) => `You take ${a.unchecked} of 10 answers without checking, and your chatbot usually agrees with you. That makes it easy to miss when you are both wrong.`,
    R2: (a) => `You use chatbots ${hours(sum(a.current))} a day and take ${a.unchecked} of 10 answers without checking. Wrong answers can slip through.`,
    R3: (a) => `You spend ${hours(a.current.decisions)} a day on decisions with a chatbot. Last week you talked over ${a.talks === 0 ? "none" : `only ${a.talks}`} with a person.`,
    R4: (a) => `You spend ${hours(a.current.late_night)} a day chatting with AI late at night. It's late, you're tired, and you're still typing.`,
    R7: (a) => `You use chatbots ${hours(sum(a.current))} a day. That is a lot of time with one source, even when you check what it says.`,
    R8: (a) => `You take ${a.unchecked} of 10 answers without checking. When one is wrong, you are not likely to catch it.`,
    R9: () => "You bring decisions to a chatbot, and last week you talked none of them over with a person.",
  };

  /** flag is one item of RelianceEngine.run().flags. */
  function explainFlag(flag, a) {
    return { title: TITLES[flag.pattern], why: WHY[flag.rule](a), fix: TRY[flag.pattern] };
  }

  return { readForm, explainFlag };
});
