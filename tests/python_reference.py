"""Run reliance_planner.py on a list of cases and print the results as JSON.

Used by parity.test.js to check that web/engine.js matches the Python.
Reads cases (hours, like a person types them) as JSON on stdin.
"""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import reliance_planner as rp  # noqa: E402


def solve(case):
    a = {"current": {}, "target": {}, "difficulty": case["difficulty"],
         "unchecked": case["unchecked"], "talks": case["talks"], "agrees": case["agrees"]}
    for h in rp.HABITS:
        a["current"][h] = int(case["current"][h] / rp.BLOCK_HOURS)
        a["target"][h] = min(int(case["target"][h] / rp.BLOCK_HOURS), a["current"][h])
    facts, _ = rp.forward_chain(rp.answers_to_facts(a))
    flags = sorted(f[1] for f in facts if f[0] == "flagged")
    at_risk = sorted(f[1] for f in facts if f[0] == "at_risk")
    needed = sorted(f[1] for f in facts if f[0] == "needs")
    difficulty = [min(a["difficulty"][h] + 1, rp.MAX_DIFFICULTY) if h in at_risk
                  else a["difficulty"][h] for h in rp.HABITS]
    guards = {h: sorted(s for (pred, p, s) in [f for f in facts if f[0] == "fixed_by"]
                        if ("flagged", p) in facts and ("tied_to", h, p) in facts)
              for h in rp.HABITS}
    current = [a["current"][h] for h in rp.HABITS]
    target = [a["target"][h] for h in rp.HABITS]
    out = {"flags": flags, "at_risk": at_risk, "needed": needed, "plan": None}
    if current == target and not needed:
        return out
    p = rp.TaperProblem(current, target, difficulty, needed, guards)
    path, cost = rp.best_first_search(p, True)
    u = rp.TaperProblem(current, target, difficulty, needed, guards)
    _, ucost = rp.best_first_search(u, False)
    out["plan"] = {"actions": [op.name for op, _ in path[1:]], "cost": cost,
                   "expanded": p.expanded, "uniform_cost": ucost,
                   "uniform_expanded": u.expanded}
    return out


print(json.dumps([solve(c) for c in json.load(sys.stdin)]))
