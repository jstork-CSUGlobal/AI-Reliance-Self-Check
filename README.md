# AI-Reliance Self-Check

A rule-based expert system and A* planner that turns thirteen answers about chatbot use into flagged patterns and a weekly taper plan. Python reference version, plus a JavaScript port that runs in the browser.

[Live app](https://jstork-csuglobal.github.io/AI-Reliance-Self-Check/) | [Why it exists](Ai-Taperer-Explainerer.md) | [Changelog](CHANGELOG.md) | [Maintainer notes](docs/MAINTAINING.md)

Not a clinical tool. The cutoffs and costs are design choices, not validated values.

## Run it

```
python reliance_planner.py               # Python 3, no packages; asks the questions
python reliance_planner.py --demo        # uses the default answers
node tests/parity.test.js                # needs Node and Python 3
node --test tests/trainers.test.js        # needs Node
node --test tests/answers.test.js         # needs Node
cd web && python3 -m http.server 8000    # then open http://localhost:8000
```

## Files

| Path | Contents |
| --- | --- |
| `reliance_planner.py` | Reference version: rules, planner, search, command line |
| `web/engine.js` | JavaScript port of the same logic |
| `web/answers.js` | Checks that every question was answered, and puts flags in plain words |
| `web/app.js`, `web/index.html` | Browser interface and local storage |
| `web/tips.js` | Rotating tips |
| `web/train/` | Seven training exercises. `audit.js` and `delegate.js` hold their rules, `drills.js` holds the scenarios |
| `web/sw.js` | Offline cache |
| `tests/` | Parity, training, and form tests |
| `.github/workflows/pages.yml` | Runs the checks, then publishes `web/` from `main` |

The browser version has no dependencies, build step, server, or tracking. State is kept in `localStorage`.

## Rules

Answers become facts, stored as tuples. Forward chaining fires the rules until no new facts appear. `?h`, `?p`, and `?s` are variables for habit, pattern, and support step.

| Fact | Set when |
| --- | --- |
| `accepts_unchecked high` | 6 or more of 10 answers accepted unchecked |
| `accepts_unchecked nearly_all` | 9 or more of 10, and more than 0 hours in total |
| `bot_agrees often` | The chatbot usually agrees |
| `daily_hours high` | 4 or more hours a day in total |
| `daily_hours very_high` | 6 or more hours a day in total |
| `decision_hours high` | 1 or more hours a day on decisions |
| `talks_to_people low` | 2 or fewer decisions talked over with a person last week |
| `talks_to_people none` | 0 decisions talked over with a person last week |
| `uses_late yes` | 1 or more late-night hours a day |
| `uses ?h` | More than 0 hours on that habit |

| Rule | If | Then |
| --- | --- | --- |
| R1 | `accepts_unchecked high` and `bot_agrees often` | `flagged sycophancy_acceptance` |
| R2 | `accepts_unchecked high` and `daily_hours high` | `flagged over_reliance` |
| R3 | `talks_to_people low` and `decision_hours high` | `flagged isolation` |
| R4 | `uses_late yes` | `flagged late_night_drift` |
| R5 | `tied_to ?h ?p` and `flagged ?p` | `at_risk ?h` |
| R6 | `flagged ?p` and `fixed_by ?p ?s` | `needs ?s` |
| R7 | `daily_hours very_high` | `flagged over_reliance` |
| R8 | `accepts_unchecked nearly_all` | `flagged over_reliance` |
| R9 | `talks_to_people none` and `uses decisions` | `flagged isolation` |

Each derived fact keeps the rule and facts that produced it. When two rules raise the same flag, the first one to fire is kept. The app gives each flag in plain words, with the rule and facts one tap away.

The browser form starts blank and needs every answer. A habit at 0 hours skips its goal and difficulty. `DEFAULTS` is only for `--demo` and the tests. The question about custom instructions only adds advice. It does not change the flags or the plan.

## Planner

A state holds the hours left on each habit, the habit that got a big cut last week, and the support steps in place. One action is one week, in the style of STRIPS (Fikes & Nilsson, 1971).

| Action | Preconditions | Effects | Cost |
| --- | --- | --- | --- |
| Small cut | At least 0.5 h above target | Habit drops 0.5 h | 4 + d |
| Big cut | At least 1 h above target; no big cut on this habit last week; its support steps are in place | Habit drops 1 h | 4 + 3d |
| Setup only | Step is needed and not in place | Step is in place | 5 |
| Setup + small cut | Both of the above, for a habit the step supports | Step is in place; habit drops 0.5 h | 5 + d |

Here `d` is the habit's difficulty: your 1 to 3 rating, plus 1 if the habit is at risk (4 at most), minus 1 once its support steps are in place (1 at least). One big cut beats two small cuts whenever `d` is under 4.

## Search

A* (Hart et al., 1968) finds the lowest-cost plan. The heuristic charges each remaining half hour the cheapest rate that habit could reach, and adds 1 for each missing support step. It never overestimates, so the plan is optimal for these costs. Uniform cost search solves the same problem as a comparison, and both report how many states they expanded.

## Tests

`tests/parity.test.js` runs 41 cases, plus 11 at the rule cutoffs, through both versions and compares flags, plan, cost, and states expanded. It also checks a support-only case and 192 plan shapes: a plan with cuts never opens with a setup-only week, and hard habits can get big cuts. `tests/trainers.test.js` checks the training rules, the scenarios, and offline caching. `tests/answers.test.js` checks the blank form, each cutoff, and the plain-word results. A failed check blocks the deploy.

If you change the rules or costs, change `reliance_planner.py` and `web/engine.js` together.

## License

[GNU AGPL, version 3 or later](LICENSE). If you run a changed version for other people, you have to share your changes. The Deeez Nuuuts name and logo are not covered. The Fredoka font uses the SIL Open Font License.

## References

Fikes, R. E., & Nilsson, N. J. (1971). STRIPS: A new approach to the application of theorem proving to problem solving. *Artificial Intelligence, 2*(3–4), 189–208. https://doi.org/10.1016/0004-3702(71)90010-5

Hart, P. E., Nilsson, N. J., & Raphael, B. (1968). A formal basis for the heuristic determination of minimum cost paths. *IEEE Transactions on Systems Science and Cybernetics, 4*(2), 100–107. https://doi.org/10.1109/TSSC.1968.300136
