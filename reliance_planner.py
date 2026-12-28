"""
AI-Reliance Self-Check and Taper Planner
CSC510 Portfolio Project
Jordan M. L. Stork

What it does:
    The user answers a short questionnaire about how they use AI chatbots.
    1. An expert system (a fact base, if-then rules, and a forward-chaining
       inference engine) turns the answers into reliance flags and explains
       why each flag was raised.
    2. A symbolic planner builds a week-by-week plan. Each action has
       preconditions and effects, like a STRIPS operator.
    3. A* search finds the cheapest plan that reaches the goal. Uniform cost
       search runs on the same problem so the user can see how much work the
       heuristic saves.

    The questions, rules, and costs are made up for the assignment. This is
    not a clinical screening tool and it is not medical advice.

Tools:
    Python 3 standard library only (heapq, itertools, sys).
    The search classes follow the same layout as the SimpleAI SearchProblem
    used in the Module 4 Critical Thinking assignment (actions, result,
    is_goal, cost, heuristic), but A* is written here so the program needs
    no extra install.

How to run:
    python reliance_planner.py          answer the questions
    python reliance_planner.py --demo   run once with the default answers
    Press Enter at any question to accept the default shown in [brackets].
"""

import heapq
import itertools
import sys


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------

# Hours are tracked in half-hour blocks, so a level of 4 means 2.0 hours a day.
HABITS = ["homework", "decisions", "late_night"]
HABIT_NAMES = {"homework": "Homework and writing help",
               "decisions": "Everyday decisions",
               "late_night": "Late-night chatting"}

BLOCK_HOURS = 0.5      # one block is half an hour a day
MAX_BLOCKS = 12        # 6 hours a day is the most the program accepts
WEEK_COST = 4          # every week on the plan costs this much
SMALL_CUT = 1          # blocks removed by a small cut
BIG_CUT = 2            # blocks removed by a big cut
SETUP_COST = 1         # extra effort of starting a support step that week
MAX_DIFFICULTY = 4     # difficulty after the rule base raises it

# Defaults used when the user just presses Enter.
DEFAULT_CURRENT = {"homework": 3.0, "decisions": 2.0, "late_night": 2.5}
DEFAULT_TARGET = {"homework": 1.0, "decisions": 0.5, "late_night": 0.0}
DEFAULT_DIFFICULTY = {"homework": 1, "decisions": 2, "late_night": 3}
DEFAULT_UNCHECKED = 7      # answers out of 10 accepted without checking
DEFAULT_TALKS = 1          # decisions talked over with a person last week
DEFAULT_AGREES = "y"       # the chatbot usually agrees with the user

# Support steps the planner can set up, one per reliance pattern.
SUPPORT_STEPS = {
    "check_step": "Check one chatbot answer a day against a second source",
    "pushback_prompt": "Ask the chatbot to argue the other side before deciding",
    "decision_buddy": "Pick one person to talk daily decisions over with",
    "phone_curfew": "Charge the phone outside the bedroom at night",
}


# ---------------------------------------------------------------------------
# Knowledge base
# ---------------------------------------------------------------------------

# Facts are tuples. The first item is the predicate, the rest are arguments.
# Words that start with "?" in a rule are variables.

# Facts that are always true: which habit feeds which reliance pattern.
STATIC_FACTS = [
    ("tied_to", "homework", "over_reliance"),
    ("tied_to", "homework", "sycophancy_acceptance"),
    ("tied_to", "decisions", "sycophancy_acceptance"),
    ("tied_to", "decisions", "isolation"),
    ("tied_to", "late_night", "isolation"),
    ("tied_to", "late_night", "late_night_drift"),
    ("fixed_by", "over_reliance", "check_step"),
    ("fixed_by", "sycophancy_acceptance", "pushback_prompt"),
    ("fixed_by", "isolation", "decision_buddy"),
    ("fixed_by", "late_night_drift", "phone_curfew"),
]


class Rule:
    """An if-then rule: if every condition matches, add the conclusion."""

    def __init__(self, name, conditions, conclusion, reason):
        self.name = name
        self.conditions = conditions
        self.conclusion = conclusion
        self.reason = reason


RULES = [
    Rule("R1", [("accepts_unchecked", "high"), ("bot_agrees", "often")],
         ("flagged", "sycophancy_acceptance"),
         "you accept most answers unchecked and the chatbot usually agrees with you"),
    Rule("R2", [("accepts_unchecked", "high"), ("daily_hours", "high")],
         ("flagged", "over_reliance"),
         "you accept most answers unchecked and use chatbots 4 or more hours a day"),
    Rule("R3", [("talks_to_people", "low"), ("decision_hours", "high")],
         ("flagged", "isolation"),
         "you bring daily decisions to a chatbot and rarely to a person"),
    Rule("R4", [("uses_late", "yes")],
         ("flagged", "late_night_drift"),
         "you chat with AI for an hour or more late at night"),
    # First-order rules: they hold for every habit ?h and pattern ?p.
    Rule("R5", [("tied_to", "?h", "?p"), ("flagged", "?p")],
         ("at_risk", "?h"),
         "this habit feeds a flagged pattern"),
    Rule("R6", [("flagged", "?p"), ("fixed_by", "?p", "?s")],
         ("needs", "?s"),
         "the plan must include the support step for each flagged pattern"),
    # These catch strong signals that R2 and R3 miss when they need two answers.
    Rule("R7", [("daily_hours", "very_high")],
         ("flagged", "over_reliance"),
         "you use chatbots 6 or more hours a day"),
    Rule("R8", [("accepts_unchecked", "nearly_all")],
         ("flagged", "over_reliance"),
         "you accept 9 or more of 10 answers unchecked"),
    Rule("R9", [("talks_to_people", "none"), ("uses", "decisions")],
         ("flagged", "isolation"),
         "you bring decisions to a chatbot and talked none over with a person"),
]


def match(pattern, fact, bindings):
    """Try to match one pattern to one fact.

    Return the updated variable bindings, or None if they do not match.
    """
    if len(pattern) != len(fact):
        return None
    new = dict(bindings)
    for p, f in zip(pattern, fact):
        if p.startswith("?"):
            if p in new and new[p] != f:
                return None
            new[p] = f
        elif p != f:
            return None
    return new


def substitute(pattern, bindings):
    """Replace variables in a pattern with their bound values."""
    return tuple(bindings.get(p, p) for p in pattern)


def all_matches(conditions, facts, bindings):
    """Yield every set of bindings that satisfies all conditions."""
    if not conditions:
        yield bindings
        return
    first, rest = conditions[0], conditions[1:]
    for fact in facts:
        new = match(first, fact, bindings)
        if new is not None:
            yield from all_matches(rest, facts, new)


def forward_chain(facts):
    """Fire rules until no new facts appear.

    Returns the full fact set and a trace that records, for each new fact,
    the rule that produced it and the facts the rule matched.
    """
    facts = set(facts)
    trace = {}
    changed = True
    while changed:
        changed = False
        for rule in RULES:
            for bindings in list(all_matches(rule.conditions, list(facts), {})):
                new_fact = substitute(rule.conclusion, bindings)
                if new_fact not in facts:
                    facts.add(new_fact)
                    used = [substitute(c, bindings) for c in rule.conditions]
                    trace[new_fact] = (rule, used)
                    changed = True
    return facts, trace


def answers_to_facts(answers):
    """Turn questionnaire answers into starting facts."""
    facts = set(STATIC_FACTS)
    total_hours = sum(answers["current"][h] for h in HABITS) * BLOCK_HOURS
    if answers["unchecked"] >= 6:
        facts.add(("accepts_unchecked", "high"))
    if answers["unchecked"] >= 9 and total_hours > 0:
        facts.add(("accepts_unchecked", "nearly_all"))
    if answers["talks"] <= 2:
        facts.add(("talks_to_people", "low"))
    if answers["talks"] == 0:
        facts.add(("talks_to_people", "none"))
    if answers["agrees"]:
        facts.add(("bot_agrees", "often"))
    if total_hours >= 4:
        facts.add(("daily_hours", "high"))
    if total_hours >= 6:
        facts.add(("daily_hours", "very_high"))
    if answers["current"]["decisions"] * BLOCK_HOURS >= 1:
        facts.add(("decision_hours", "high"))
    if answers["current"]["late_night"] * BLOCK_HOURS >= 1:
        facts.add(("uses_late", "yes"))
    for h in HABITS:
        if answers["current"][h] > 0:
            facts.add(("uses", h))
    return facts


# ---------------------------------------------------------------------------
# Symbolic planning and search
# ---------------------------------------------------------------------------

class Action:
    """One week of the plan, written like a STRIPS operator.

    pre_facts: support steps that must already be in place
    add_facts: support steps this action puts in place
    habit/size: which habit gets cut and by how many blocks (0 for setup only)

    A small cut can share its week with a support step for the same habit.
    That week has both a size and an add_fact.
    """

    def __init__(self, name, habit, size, pre_facts, add_facts):
        self.name = name
        self.habit = habit
        self.size = size
        self.pre_facts = frozenset(pre_facts)
        self.add_facts = frozenset(add_facts)

    def __lt__(self, other):          # lets heapq break ties
        return self.name < other.name


class TaperProblem:
    """Plan the cheapest sequence of weeks from current use to target.

    State:  (levels, last_big, in_place)
            levels   = tuple of blocks per day, in HABITS order
            last_big = index of the habit that got a big cut last week, or -1
            in_place = frozenset of support steps already set up
    Goal:   every habit at its target and every needed support step in place.

    Preconditions:
        1. A cut cannot take a habit below its target.
        2. The same habit cannot get a big cut two weeks in a row.
        3. A big cut on an at-risk habit needs the support steps for that
           habit's flagged patterns to be in place first.

    Effects:
        A cut lowers one habit. A setup week adds a support step, and can
        carry a small cut on a habit that step supports. Once all support
        steps for an at-risk habit are in place, that habit is one point
        easier to cut, so setting supports up early can pay off.

    Costs (d is the habit's current difficulty):
        small cut          WEEK_COST + d
        big cut            WEEK_COST + 3d
        setup only         WEEK_COST + SETUP_COST
        setup + small cut  WEEK_COST + SETUP_COST + d
        With WEEK_COST = 4, one big cut beats two small cuts when d < 4 and
        ties at d = 4. A big cut is therefore worth taking on a hard habit,
        but only after its support steps are in place.
    """

    def __init__(self, current, target, difficulty, needed, guards):
        self.initial_state = (tuple(current), -1, frozenset())
        self.target = tuple(target)
        self.difficulty = tuple(difficulty)
        self.needed = frozenset(needed)
        self.guards = [frozenset(guards[h]) for h in HABITS]
        self.expanded = 0

        # Build the operator list once. Every operator is one week.
        self.operators = []
        for i, h in enumerate(HABITS):
            self.operators.append(Action(f"small cut on {HABIT_NAMES[h]}",
                                         i, SMALL_CUT, [], []))
            self.operators.append(Action(f"big cut on {HABIT_NAMES[h]}",
                                         i, BIG_CUT, guards[h], []))
            for step in guards[h]:
                self.operators.append(Action(
                    f"set up: {SUPPORT_STEPS[step]} + small cut on {HABIT_NAMES[h]}",
                    i, SMALL_CUT, [], [step]))
        for step in sorted(self.needed):
            self.operators.append(Action(f"set up: {SUPPORT_STEPS[step]}",
                                         -1, 0, [], [step]))

    def current_difficulty(self, i, in_place):
        """Difficulty of habit i, one lower once its supports are in place."""
        d = self.difficulty[i]
        if self.guards[i] and self.guards[i] <= in_place:
            d = max(d - 1, 1)
        return d

    def lowest_difficulty(self, i):
        """The easiest habit i can ever get. Used by the heuristic."""
        if self.guards[i]:
            return max(self.difficulty[i] - 1, 1)
        return self.difficulty[i]

    def actions(self, state):
        """Return every operator whose preconditions hold in this state."""
        self.expanded += 1
        levels, last_big, in_place = state
        legal = []
        for op in self.operators:
            if not op.pre_facts <= in_place:
                continue
            if op.add_facts and op.add_facts <= in_place:
                continue               # already set up
            if op.size > 0:
                room = levels[op.habit] - self.target[op.habit]
                if room < op.size:
                    continue
                if op.size == BIG_CUT and op.habit == last_big:
                    continue
            legal.append(op)
        return legal

    def result(self, state, op):
        """Apply an operator's effects and return the new state."""
        levels, last_big, in_place = state
        new_levels = list(levels)
        new_last_big = -1
        if op.size > 0:
            new_levels[op.habit] -= op.size
            if op.size == BIG_CUT:
                new_last_big = op.habit
        return (tuple(new_levels), new_last_big, in_place | op.add_facts)

    def is_goal(self, state):
        levels, last_big, in_place = state
        return levels == self.target and self.needed <= in_place

    def cost(self, state, op, state2):
        extra = SETUP_COST if op.add_facts else 0
        if op.size == 0:
            return WEEK_COST + extra
        d = self.current_difficulty(op.habit, state[2])
        if op.size == SMALL_CUT:
            return WEEK_COST + extra + d
        return WEEK_COST + 3 * d

    def heuristic(self, state):
        """Estimate the cost still left.

        Each block still to cut costs at least the cheapest per-block price
        for that habit, and each missing support step adds SETUP_COST.
        The price uses the lowest difficulty the habit can ever reach.
        No real plan can do better, so the estimate never overestimates.
        """
        levels, last_big, in_place = state
        estimate = 0
        for i in range(len(levels)):
            d = self.lowest_difficulty(i)
            per_block = min((WEEK_COST + d) / SMALL_CUT,
                            (WEEK_COST + 3 * d) / BIG_CUT)
            estimate += (levels[i] - self.target[i]) * per_block
        estimate += len(self.needed - in_place) * SETUP_COST
        return estimate


def best_first_search(problem, use_heuristic=True):
    """Graph search that always opens the cheapest node first.

    With the heuristic this is A* (order by g + h).
    Without it this is uniform cost search (order by g only).
    Returns (path, total cost) where path is a list of (action, state).
    """
    tie = itertools.count()
    start = problem.initial_state
    h0 = problem.heuristic(start) if use_heuristic else 0
    frontier = [(h0, next(tie), 0, start, [(None, start)])]
    best_g = {start: 0}
    closed = set()
    while frontier:
        f, _, g, state, path = heapq.heappop(frontier)
        if state in closed:
            continue
        if problem.is_goal(state):
            return path, g
        closed.add(state)
        for op in problem.actions(state):
            nxt = problem.result(state, op)
            g2 = g + problem.cost(state, op, nxt)
            if nxt in closed or g2 >= best_g.get(nxt, float("inf")):
                continue
            best_g[nxt] = g2
            h = problem.heuristic(nxt) if use_heuristic else 0
            heapq.heappush(frontier, (g2 + h, next(tie), g2, nxt, path + [(op, nxt)]))
    return None, None


# ---------------------------------------------------------------------------
# Input
# ---------------------------------------------------------------------------

def ask(prompt, default, demo):
    """Ask one question. In demo mode, use the default and show it."""
    if demo:
        print(f"  {prompt} [{default}]: {default}")
        return ""
    return input(f"  {prompt} [{default}]: ").strip()


def ask_hours(prompt, default, highest, demo):
    """Ask for hours a day in half-hour steps. Return the answer in blocks."""
    while True:
        text = ask(prompt, default, demo)
        try:
            hours = default if text == "" else float(text)
        except ValueError:
            print("    Please type a number, like 2 or 1.5.")
            continue
        if hours / BLOCK_HOURS != int(hours / BLOCK_HOURS):
            print("    Please use half-hour steps, like 2 or 1.5.")
            continue
        if hours < 0 or hours > highest:
            print(f"    Please enter a value from 0 to {highest}.")
            continue
        return int(hours / BLOCK_HOURS)


def ask_int(prompt, default, lowest, highest, demo):
    """Ask for a whole number in a range."""
    while True:
        text = ask(prompt, default, demo)
        if text == "":
            return default
        if text.isdigit() and lowest <= int(text) <= highest:
            return int(text)
        print(f"    Please type a whole number from {lowest} to {highest}.")


def ask_yes_no(prompt, default, demo):
    while True:
        text = ask(prompt, default, demo).lower()
        if text == "":
            text = default
        if text in ("y", "n"):
            return text == "y"
        print("    Please type y or n.")


def get_answers(demo):
    """Collect the questionnaire answers."""
    answers = {"current": {}, "target": {}, "difficulty": {}}
    max_hours = MAX_BLOCKS * BLOCK_HOURS
    for h in HABITS:
        print(f"\n{HABIT_NAMES[h]}")
        now = ask_hours("Hours a day now", DEFAULT_CURRENT[h], max_hours, demo)
        goal_default = min(DEFAULT_TARGET[h], now * BLOCK_HOURS)
        goal = ask_hours("Hours a day you want", goal_default, now * BLOCK_HOURS, demo)
        hard = ask_int("How hard is it to cut? 1 easy, 2 medium, 3 hard",
                       DEFAULT_DIFFICULTY[h], 1, 3, demo)
        answers["current"][h] = now
        answers["target"][h] = goal
        answers["difficulty"][h] = hard

    print("\nHow you use chatbots")
    answers["unchecked"] = ask_int("Out of 10 answers, how many do you accept without checking?",
                                   DEFAULT_UNCHECKED, 0, 10, demo)
    answers["talks"] = ask_int("Last week, how many decisions did you talk over with a person?",
                               DEFAULT_TALKS, 0, 50, demo)
    answers["agrees"] = ask_yes_no("Does the chatbot usually agree with you? (y/n)",
                                   DEFAULT_AGREES, demo)
    return answers


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------

def hours_text(levels):
    return " / ".join(f"{b * BLOCK_HOURS:.1f}" for b in levels)


def explain(facts, trace):
    """Print each flag and the rule and facts that produced it."""
    print("\n" + "=" * 70)
    print("RELIANCE CHECK (expert system)")
    print("=" * 70)
    flags = sorted(f for f in facts if f[0] == "flagged")
    if not flags:
        print("No reliance patterns were flagged.")
    for fact in flags:
        rule, used = trace[fact]
        print(f"FLAG: {fact[1].replace('_', ' ')}")
        print(f"  Why: rule {rule.name} fired because {rule.reason}.")
        print(f"  Facts used: {', '.join(str(u) for u in used)}")
    for fact in sorted(f for f in facts if f[0] == "at_risk"):
        h = fact[1]
        patterns = sorted(p for (pred, hh, p) in [f for f in facts if f[0] == "tied_to"]
                          if hh == h and ("flagged", p) in facts)
        print(f"AT RISK: {HABIT_NAMES[h]} (rule R5: tied to "
              f"{', '.join(p.replace('_', ' ') for p in patterns)}). Difficulty goes up by 1.")


def print_plan(problem, path, cost, label):
    print("\n" + "=" * 70)
    print(f"TAPER PLAN ({label})")
    print("=" * 70)
    print("Hours a day, in this order: " + ", ".join(HABIT_NAMES[h] for h in HABITS))
    print(f"Start:   {hours_text(problem.initial_state[0])}")
    print(f"Target:  {hours_text(problem.target)}\n")
    previous = path[0][1]
    for week, (op, state) in enumerate(path[1:], start=1):
        step_cost = problem.cost(previous, op, state)
        print(f"Week {week:>2}: {op.name:<63} -> {hours_text(state[0])}  (cost {step_cost})")
        previous = state
    print(f"\nWeeks in plan: {len(path) - 1}")
    print(f"Total plan cost: {cost}")


def run(answers):
    # 1. Expert system: answers become facts, rules add flags.
    facts, trace = forward_chain(answers_to_facts(answers))
    explain(facts, trace)

    # 2. The flags change the planning problem.
    at_risk = {f[1] for f in facts if f[0] == "at_risk"}
    needed = {f[1] for f in facts if f[0] == "needs"}
    difficulty = []
    for h in HABITS:
        d = answers["difficulty"][h]
        if h in at_risk:
            d = min(d + 1, MAX_DIFFICULTY)
        difficulty.append(d)
    guards = {}
    for h in HABITS:
        guards[h] = sorted(s for (pred, p, s) in [f for f in facts if f[0] == "fixed_by"]
                           if ("flagged", p) in facts and ("tied_to", h, p) in facts)

    current = [answers["current"][h] for h in HABITS]
    target = [answers["target"][h] for h in HABITS]
    if current == target and not needed:
        print("\nYou are already at your target and nothing was flagged. No plan needed.")
        return

    # 3. A* search builds the plan; uniform cost search runs for comparison.
    problem = TaperProblem(current, target, difficulty, needed, guards)
    path, cost = best_first_search(problem, use_heuristic=True)
    print_plan(problem, path, cost, "A* search")

    blind = TaperProblem(current, target, difficulty, needed, guards)
    blind_path, blind_cost = best_first_search(blind, use_heuristic=False)
    print("\nSearch comparison on this problem:")
    print(f"  A* (with heuristic):     {problem.expanded:>6} states expanded, plan cost {cost}")
    print(f"  Uniform cost (no hint):  {blind.expanded:>6} states expanded, plan cost {blind_cost}")
    print("\nReminder: the rules are illustrative. This is not a clinical screening.")


def main():
    demo = "--demo" in sys.argv
    print("=" * 70)
    print("AI-RELIANCE SELF-CHECK AND TAPER PLANNER")
    print("=" * 70)
    print("Enter hours a day in half-hour steps (0, 0.5, 1, 1.5, ...).")
    print("Press Enter to accept the default shown in [brackets].")
    while True:
        run(get_answers(demo))
        if demo:
            break
        again = input("\nCheck again? (y/n) [n]: ").strip().lower()
        if again != "y":
            print("Done.")
            break


if __name__ == "__main__":
    main()
