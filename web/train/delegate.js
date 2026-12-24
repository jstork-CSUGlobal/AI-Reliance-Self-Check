/* Delegate or Don't: a small rule set for what to hand to an AI agent. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TPDelegate = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const QUESTIONS = [
    { id: "undo", q: "If it goes wrong, can you undo it?", opts: [["easy", "Easily"], ["hard", "With work"], ["no", "No"]] },
    { id: "harm", q: "Who gets hurt if it is wrong?", opts: [["none", "Nobody"], ["me", "Just me"], ["others", "Someone else"]] },
    { id: "check", q: "Could you spot a bad result yourself?", opts: [["yes", "Yes"], ["some", "Partly"], ["no", "No"]] },
    { id: "private", q: "Does it need passwords, money, health, or other people's information?", opts: [["no", "No"], ["yes", "Yes"]] },
    { id: "skill", q: "Is this a skill you want to keep or learn?", opts: [["no", "No"], ["yes", "Yes"]] },
  ];
  const VERDICTS = {
    self: { name: "Do it yourself", text: "Use AI to ask questions about it if you like. Keep the action in your hands." },
    approve: { name: "Let it draft, you approve", text: "It can prepare the work. Nothing gets sent, bought, or deleted until you have looked." },
    hand: { name: "Hand it off", text: "Low risk and easy to check. Look at the first result, then spot-check." },
  };
  // First match wins, so the most serious rules come first.
  const RULES = [
    ["D1", "self", (a) => a.undo === "no" && a.harm === "others", "It cannot be undone and it can hurt someone else."],
    ["D2", "self", (a) => a.check === "no" && a.harm !== "none", "You could not tell a bad result from a good one, and someone would pay for it."],
    ["D3", "self", (a) => a.skill === "yes", "You want this skill, and skills need practice."],
    ["D4", "approve", (a) => a.undo === "no", "It cannot be undone."],
    ["D5", "approve", (a) => a.private === "yes", "It touches private information or accounts. Give it the least access that works."],
    ["D6", "approve", (a) => a.harm === "others", "Someone else is affected."],
    ["D7", "approve", (a) => a.check !== "yes", "You can only partly check the result."],
    ["D8", "approve", (a) => a.undo === "hard", "Undoing it takes work."],
    ["D9", "hand", () => true, "You can undo it, check it, and nobody else is affected."],
  ];
  function decide(a) {
    for (const x of QUESTIONS) if (!x.opts.some((o) => o[0] === a[x.id])) return null;
    const hit = RULES.filter((r) => r[2](a)), first = hit[0];
    return { ...VERDICTS[first[1]], id: first[1], rule: first[0], why: hit.filter((r) => r[0] !== "D9" || hit.length === 1).map((r) => r[3]) };
  }
  return { QUESTIONS, RULES, decide };
});
