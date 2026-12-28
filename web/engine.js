/*
 * AI-Reliance Self-Check and Taper Planner: browser engine.
 * A line-for-line port of reliance_planner.py (expert system + STRIPS-style
 * planner + A* / uniform cost search). tests/parity.test.js checks that this
 * file gives the same flags, plan, cost, and expansion counts as the Python.
 *
 * Works in the browser (window.RelianceEngine) and in Node (module.exports).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.RelianceEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ------------------------------------------------------------------ settings
  const HABITS = ["homework", "decisions", "late_night"];
  const HABIT_NAMES = {
    homework: "Homework and writing help",
    decisions: "Everyday decisions",
    late_night: "Late-night chatting",
  };
  const BLOCK_HOURS = 0.5;
  const MAX_BLOCKS = 12;
  const WEEK_COST = 4;
  const SMALL_CUT = 1;
  const BIG_CUT = 2;
  const SETUP_COST = 1;
  const MAX_DIFFICULTY = 4;

  const DEFAULTS = {
    current: { homework: 3.0, decisions: 2.0, late_night: 2.5 },
    target: { homework: 1.0, decisions: 0.5, late_night: 0.0 },
    difficulty: { homework: 1, decisions: 2, late_night: 3 },
    unchecked: 7,
    talks: 1,
    agrees: true,
  };

  const SUPPORT_STEPS = {
    check_step: "Check one chatbot answer a day against a second source",
    pushback_prompt: "Ask the chatbot to argue the other side before deciding",
    decision_buddy: "Pick one person to talk daily decisions over with",
    phone_curfew: "Charge the phone outside the bedroom at night",
  };

  // ------------------------------------------------------------ knowledge base
  const STATIC_FACTS = [
    ["tied_to", "homework", "over_reliance"],
    ["tied_to", "homework", "sycophancy_acceptance"],
    ["tied_to", "decisions", "sycophancy_acceptance"],
    ["tied_to", "decisions", "isolation"],
    ["tied_to", "late_night", "isolation"],
    ["tied_to", "late_night", "late_night_drift"],
    ["fixed_by", "over_reliance", "check_step"],
    ["fixed_by", "sycophancy_acceptance", "pushback_prompt"],
    ["fixed_by", "isolation", "decision_buddy"],
    ["fixed_by", "late_night_drift", "phone_curfew"],
  ];

  const rule = (name, conditions, conclusion, reason) => ({ name, conditions, conclusion, reason });
  const RULES = [
    rule("R1", [["accepts_unchecked", "high"], ["bot_agrees", "often"]],
      ["flagged", "sycophancy_acceptance"],
      "you accept most answers unchecked and the chatbot usually agrees with you"),
    rule("R2", [["accepts_unchecked", "high"], ["daily_hours", "high"]],
      ["flagged", "over_reliance"],
      "you accept most answers unchecked and use chatbots 4 or more hours a day"),
    rule("R3", [["talks_to_people", "low"], ["decision_hours", "high"]],
      ["flagged", "isolation"],
      "you bring daily decisions to a chatbot and rarely to a person"),
    rule("R4", [["uses_late", "yes"]],
      ["flagged", "late_night_drift"],
      "you chat with AI for an hour or more late at night"),
    rule("R5", [["tied_to", "?h", "?p"], ["flagged", "?p"]],
      ["at_risk", "?h"],
      "this habit feeds a flagged pattern"),
    rule("R6", [["flagged", "?p"], ["fixed_by", "?p", "?s"]],
      ["needs", "?s"],
      "the plan must include the support step for each flagged pattern"),
    // These catch strong signals that R2 and R3 miss when they need two answers.
    rule("R7", [["daily_hours", "very_high"]],
      ["flagged", "over_reliance"],
      "you use chatbots 6 or more hours a day"),
    rule("R8", [["accepts_unchecked", "nearly_all"]],
      ["flagged", "over_reliance"],
      "you accept 9 or more of 10 answers unchecked"),
    rule("R9", [["talks_to_people", "none"], ["uses", "decisions"]],
      ["flagged", "isolation"],
      "you bring decisions to a chatbot and talked none over with a person"),
  ];

  const key = (fact) => fact.join("\u0001");

  function match(pattern, fact, bindings) {
    if (pattern.length !== fact.length) return null;
    const out = Object.assign({}, bindings);
    for (let i = 0; i < pattern.length; i++) {
      const p = pattern[i], f = fact[i];
      if (p[0] === "?") {
        if (p in out && out[p] !== f) return null;
        out[p] = f;
      } else if (p !== f) return null;
    }
    return out;
  }

  const substitute = (pattern, b) => pattern.map((p) => (p in b ? b[p] : p));

  function* allMatches(conditions, facts, bindings) {
    if (conditions.length === 0) { yield bindings; return; }
    const [first, ...rest] = conditions;
    for (const fact of facts) {
      const b = match(first, fact, bindings);
      if (b !== null) yield* allMatches(rest, facts, b);
    }
  }

  /** Fire rules until no new facts appear. Returns {facts: Map, trace: Map}. */
  function forwardChain(startFacts) {
    const facts = new Map(startFacts.map((f) => [key(f), f]));
    const trace = new Map();
    let changed = true;
    while (changed) {
      changed = false;
      for (const r of RULES) {
        const snapshot = Array.from(facts.values());
        for (const b of Array.from(allMatches(r.conditions, snapshot, {}))) {
          const nf = substitute(r.conclusion, b);
          const k = key(nf);
          if (!facts.has(k)) {
            facts.set(k, nf);
            trace.set(k, { rule: r, used: r.conditions.map((c) => substitute(c, b)) });
            changed = true;
          }
        }
      }
    }
    return { facts, trace };
  }

  /** answers.current / target are in BLOCKS (half hours), like the Python. */
  function answersToFacts(a) {
    const facts = STATIC_FACTS.map((f) => f.slice());
    const total = HABITS.reduce((s, h) => s + a.current[h], 0) * BLOCK_HOURS;
    if (a.unchecked >= 6) facts.push(["accepts_unchecked", "high"]);
    if (a.unchecked >= 9 && total > 0) facts.push(["accepts_unchecked", "nearly_all"]);
    if (a.talks <= 2) facts.push(["talks_to_people", "low"]);
    if (a.talks === 0) facts.push(["talks_to_people", "none"]);
    if (a.agrees) facts.push(["bot_agrees", "often"]);
    if (total >= 4) facts.push(["daily_hours", "high"]);
    if (total >= 6) facts.push(["daily_hours", "very_high"]);
    if (a.current.decisions * BLOCK_HOURS >= 1) facts.push(["decision_hours", "high"]);
    if (a.current.late_night * BLOCK_HOURS >= 1) facts.push(["uses_late", "yes"]);
    for (const h of HABITS) if (a.current[h] > 0) facts.push(["uses", h]);
    return facts;
  }

  // ------------------------------------------------------- planning and search
  function Action(name, habit, size, pre, add) {
    return { name, habit, size, pre: new Set(pre), add: new Set(add) };
  }
  const subset = (a, b) => { for (const x of a) if (!b.has(x)) return false; return true; };
  const stateKey = (s) => s[0].join(",") + "|" + s[1] + "|" + Array.from(s[2]).sort().join(",");

  class TaperProblem {
    constructor(current, target, difficulty, needed, guards) {
      this.initialState = [current.slice(), -1, new Set()];
      this.target = target.slice();
      this.difficulty = difficulty.slice();
      this.needed = new Set(needed);
      this.guards = HABITS.map((h) => new Set(guards[h]));
      this.expanded = 0;
      this.operators = [];
      HABITS.forEach((h, i) => {
        this.operators.push(Action(`small cut on ${HABIT_NAMES[h]}`, i, SMALL_CUT, [], []));
        this.operators.push(Action(`big cut on ${HABIT_NAMES[h]}`, i, BIG_CUT, guards[h], []));
        for (const step of guards[h])
          this.operators.push(Action(`set up: ${SUPPORT_STEPS[step]} + small cut on ${HABIT_NAMES[h]}`, i, SMALL_CUT, [], [step]));
      });
      for (const step of Array.from(this.needed).sort())
        this.operators.push(Action(`set up: ${SUPPORT_STEPS[step]}`, -1, 0, [], [step]));
    }
    currentDifficulty(i, inPlace) {
      let d = this.difficulty[i];
      if (this.guards[i].size && subset(this.guards[i], inPlace)) d = Math.max(d - 1, 1);
      return d;
    }
    lowestDifficulty(i) {
      return this.guards[i].size ? Math.max(this.difficulty[i] - 1, 1) : this.difficulty[i];
    }
    actions(state) {
      this.expanded++;
      const [levels, lastBig, inPlace] = state;
      const legal = [];
      for (const op of this.operators) {
        if (!subset(op.pre, inPlace)) continue;
        if (op.add.size && subset(op.add, inPlace)) continue;
        if (op.size > 0) {
          const room = levels[op.habit] - this.target[op.habit];
          if (room < op.size) continue;
          if (op.size === BIG_CUT && op.habit === lastBig) continue;
        }
        legal.push(op);
      }
      return legal;
    }
    result(state, op) {
      const [levels, , inPlace] = state;
      const nl = levels.slice();
      let nb = -1;
      if (op.size > 0) {
        nl[op.habit] -= op.size;
        if (op.size === BIG_CUT) nb = op.habit;
      }
      const ip = new Set(inPlace);
      for (const s of op.add) ip.add(s);
      return [nl, nb, ip];
    }
    isGoal(state) {
      const [levels, , inPlace] = state;
      return levels.every((v, i) => v === this.target[i]) && subset(this.needed, inPlace);
    }
    cost(state, op) {
      const extra = op.add.size ? SETUP_COST : 0;
      if (op.size === 0) return WEEK_COST + extra;
      const d = this.currentDifficulty(op.habit, state[2]);
      return op.size === SMALL_CUT ? WEEK_COST + extra + d : WEEK_COST + 3 * d;
    }
    heuristic(state) {
      const [levels, , inPlace] = state;
      let est = 0;
      for (let i = 0; i < levels.length; i++) {
        const d = this.lowestDifficulty(i);
        const perBlock = Math.min((WEEK_COST + d) / SMALL_CUT, (WEEK_COST + 3 * d) / BIG_CUT);
        est += (levels[i] - this.target[i]) * perBlock;
      }
      let missing = 0;
      for (const s of this.needed) if (!inPlace.has(s)) missing++;
      return est + missing * SETUP_COST;
    }
  }

  // Min-heap ordered by (f, tie). tie is unique, so pop order matches heapq.
  class Heap {
    constructor() { this.a = []; }
    get size() { return this.a.length; }
    less(x, y) { return x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]); }
    push(v) {
      const a = this.a; a.push(v);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (!this.less(a[i], a[p])) break;
        [a[i], a[p]] = [a[p], a[i]]; i = p;
      }
    }
    pop() {
      const a = this.a, top = a[0], last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < a.length && this.less(a[l], a[m])) m = l;
          if (r < a.length && this.less(a[r], a[m])) m = r;
          if (m === i) break;
          [a[i], a[m]] = [a[m], a[i]]; i = m;
        }
      }
      return top;
    }
  }

  /** A* when useHeuristic, uniform cost search otherwise. */
  function bestFirstSearch(problem, useHeuristic = true) {
    let tie = 0;
    const start = problem.initialState;
    const frontier = new Heap();
    frontier.push([useHeuristic ? problem.heuristic(start) : 0, tie++, 0, start, [[null, start]]]);
    const bestG = new Map([[stateKey(start), 0]]);
    const closed = new Set();
    while (frontier.size) {
      const [, , g, state, path] = frontier.pop();
      const sk = stateKey(state);
      if (closed.has(sk)) continue;
      if (problem.isGoal(state)) return { path, cost: g };
      closed.add(sk);
      for (const op of problem.actions(state)) {
        const nxt = problem.result(state, op);
        const nk = stateKey(nxt);
        const g2 = g + problem.cost(state, op);
        if (closed.has(nk) || g2 >= (bestG.has(nk) ? bestG.get(nk) : Infinity)) continue;
        bestG.set(nk, g2);
        const h = useHeuristic ? problem.heuristic(nxt) : 0;
        frontier.push([g2 + h, tie++, g2, nxt, path.concat([[op, nxt]])]);
      }
    }
    return { path: null, cost: null };
  }

  // ---------------------------------------------------------------- top level
  const nice = (s) => s.replace(/_/g, " ");

  /**
   * Run the whole pipeline. answers use HOURS for current/target (what a
   * person types); they are converted to half-hour blocks here.
   */
  function run(answersHours, opts = {}) {
    const a = {
      current: {}, target: {}, difficulty: answersHours.difficulty,
      unchecked: answersHours.unchecked, talks: answersHours.talks, agrees: answersHours.agrees,
    };
    for (const h of HABITS) {
      a.current[h] = Math.round(answersHours.current[h] / BLOCK_HOURS);
      a.target[h] = Math.min(Math.round(answersHours.target[h] / BLOCK_HOURS), a.current[h]);
    }

    const { facts, trace } = forwardChain(answersToFacts(a));
    const all = Array.from(facts.values());
    const has = (f) => facts.has(key(f));

    const flags = all.filter((f) => f[0] === "flagged").map((f) => f[1]).sort().map((p) => {
      const t = trace.get(key(["flagged", p]));
      return { pattern: p, label: nice(p), rule: t.rule.name, reason: t.rule.reason, used: t.used };
    });
    const atRisk = all.filter((f) => f[0] === "at_risk").map((f) => f[1]).sort().map((h) => ({
      habit: h, name: HABIT_NAMES[h],
      patterns: all.filter((f) => f[0] === "tied_to" && f[1] === h && has(["flagged", f[2]]))
        .map((f) => f[2]).sort(),
    }));
    const atRiskSet = new Set(atRisk.map((x) => x.habit));
    const needed = all.filter((f) => f[0] === "needs").map((f) => f[1]);

    const difficulty = HABITS.map((h) => {
      const d = a.difficulty[h];
      return atRiskSet.has(h) ? Math.min(d + 1, MAX_DIFFICULTY) : d;
    });
    const guards = {};
    for (const h of HABITS) {
      guards[h] = all.filter((f) => f[0] === "fixed_by" && has(["flagged", f[1]]) && has(["tied_to", h, f[1]]))
        .map((f) => f[2]).sort();
    }
    const current = HABITS.map((h) => a.current[h]);
    const target = HABITS.map((h) => a.target[h]);

    const out = { flags, atRisk, needed: needed.slice().sort(), current, target, plan: null };
    if (current.every((v, i) => v === target[i]) && needed.length === 0) return out;

    const problem = new TaperProblem(current, target, difficulty, needed, guards);
    const { path, cost } = bestFirstSearch(problem, true);
    const weeks = [];
    for (let i = 1; i < path.length; i++) {
      const [op, st] = path[i];
      weeks.push({
        week: i, action: op.name, kind: op.size === 0 ? "setup" : op.size === BIG_CUT ? "big" : op.add.size ? "pair" : "small",
        habit: op.habit < 0 ? null : HABITS[op.habit], step: Array.from(op.add)[0] || null,
        levels: st[0].slice(), hours: st[0].map((b) => b * BLOCK_HOURS),
        cost: problem.cost(path[i - 1][1], op),
      });
    }
    out.plan = { weeks, cost, expanded: problem.expanded };
    if (opts.compare !== false) {
      const blind = new TaperProblem(current, target, difficulty, needed, guards);
      const r = bestFirstSearch(blind, false);
      out.uniform = { cost: r.cost, expanded: blind.expanded };
    }
    return out;
  }

  return {
    HABITS, HABIT_NAMES, SUPPORT_STEPS, DEFAULTS, BLOCK_HOURS, MAX_BLOCKS,
    RULES, forwardChain, answersToFacts, TaperProblem, bestFirstSearch, run,
  };
});
