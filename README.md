# AI-Reliance Self-Check

Thirteen quick questions about how you use AI chatbots. You see which risky patterns were flagged, why, and a week-by-week plan to cut back.

**[Try it in your browser](https://jstork-csuglobal.github.io/AI-Reliance-Self-Check/)**

- Your answers stay on your device. There is no account, server, or tracking.
- It works offline after the first visit, and you can add it to your phone's home screen.
- You can track your weeks, add calendar reminders, and copy a set of rules for your chatbot.

This is not a clinical screening tool and it is not medical advice. The questions, cutoffs, and costs are my own picks for a class project, not a validated scale. If you are in crisis in the US, call or text 988.

## What it flags

| Pattern | Flags when | Support step |
| --- | --- | --- |
| Sycophancy acceptance | 6 or more of 10 answers accepted unchecked, and the chatbot usually agrees with you | Ask the chatbot to argue the other side before deciding |
| Over-reliance | 6 or more of 10 answers accepted unchecked, and 4 or more total hours a day | Check one chatbot answer a day against a second source |
| Isolation | You bring decisions to a chatbot, and talked 2 or fewer over with a person last week | Pick one person to talk daily decisions over with |
| Late-night drift | 1 or more hours a day of late-night chatting | Charge the phone outside the bedroom at night |

Each flag shows the rule that fired and the facts it matched, so you can see why it was raised.

## How it works

Your answers go through six if-then rules, which decide the flags. A planner then treats each week as one step and searches for the lowest-effort path to your target. There is no AI model inside.

<details>
<summary>Technical details: rules, planner, costs, and search</summary>

**Expert system.** Your answers become facts, stored as Python tuples. Six if-then rules run with forward chaining until no new facts appear. Rules R5 and R6 use variables, so one rule covers every habit and pattern. A habit tied to a flagged pattern is marked at risk, and its support steps become required.

**Symbolic planning.** Each week of the plan is an action with preconditions and effects, in the style of STRIPS (Fikes & Nilsson, 1971). A small cut removes half an hour a day. A big cut removes an hour, cannot hit the same habit two weeks in a row, and on an at-risk habit needs that habit's support steps in place first. A setup week adds one support step, and can carry a small cut on a habit that step supports. Once a habit's support steps are in place, cutting it gets cheaper.

| Action | Preconditions | Effects | Cost |
| --- | --- | --- | --- |
| Small cut | At least 0.5 h above target | Habit drops 0.5 h | 4 + d |
| Big cut | At least 1 h above target; no big cut on this habit last week; its support steps are in place | Habit drops 1 h | 4 + 3d |
| Setup only | Step is needed and not in place | Step is in place | 5 |
| Setup + small cut | Both of the above, for a habit the step supports | Step is in place; habit drops 0.5 h | 5 + d |

Here `d` is the habit's difficulty: your 1 to 3 rating, plus 1 if the habit is at risk (4 at most), minus 1 once its support steps are in place (1 at least). One big cut beats two small cuts whenever `d` is under 4.

**Search.** A* search finds the lowest-cost plan (Hart et al., 1968). Its heuristic prices each remaining block at the cheapest rate that habit could ever reach, so it never overestimates. Uniform cost search runs on the same problem, and the program prints how many states each one expanded.

</details>

## Run it yourself

The Python version needs only Python 3.

```
python reliance_planner.py          # answer the questions yourself
python reliance_planner.py --demo   # run once with the default answers
```

The browser version is in `web/`. `web/engine.js` is a port of the Python, and a test checks that both give the same results (it needs Node).

```
node tests/parity.test.js
node --test tests/trainers.test.js
cd web && python3 -m http.server 8000    # then open http://localhost:8000
```

## Research behind the flags

- Sycophancy: Sharma et al. (2024)
- Trust in AI and critical thinking: Lee et al. (2025)
- Heavy chatbot use, loneliness, and dependence: Fang et al. (2025)
- Phone use before bed: Li et al. (2022)
- Hidden instructions in chatbots, used in the app's "Why this exists" section: Stork (2026)

<details>
<summary>Full references</summary>

Fang, C. M., Liu, A. R., Danry, V., Lee, E., Chan, S. W. T., Pataranutaporn, P., Maes, P., Phang, J., Lampe, M., Ahmad, L., & Agarwal, S. (2025). *How AI and human behaviors shape psychosocial effects of extended chatbot use: A longitudinal randomized controlled study* (arXiv:2503.17473). arXiv. https://doi.org/10.48550/arXiv.2503.17473

Fikes, R. E., & Nilsson, N. J. (1971). STRIPS: A new approach to the application of theorem proving to problem solving. *Artificial Intelligence, 2*(3–4), 189–208. https://doi.org/10.1016/0004-3702(71)90010-5

Hart, P. E., Nilsson, N. J., & Raphael, B. (1968). A formal basis for the heuristic determination of minimum cost paths. *IEEE Transactions on Systems Science and Cybernetics, 4*(2), 100–107. https://doi.org/10.1109/TSSC.1968.300136

Lee, H.-P., Sarkar, A., Tankelevitch, L., Drosos, I., Rintel, S., Banks, R., & Wilson, N. (2025). The impact of generative AI on critical thinking: Self-reported reductions in cognitive effort and confidence effects from a survey of knowledge workers. In *Proceedings of the 2025 CHI Conference on Human Factors in Computing Systems* (Article 1121). ACM. https://doi.org/10.1145/3706598.3713778

Li, L., Wang, L., & Wang, X. (2022). Effect of smartphone use before bedtime on smartphone addiction behaviors among Chinese college students. *Frontiers in Psychology, 13*, Article 1023245. https://doi.org/10.3389/fpsyg.2022.1023245

Sharma, M., Tong, M., Korbak, T., Duvenaud, D., Askell, A., Bowman, S. R., Cheng, N., Durmus, E., Hatfield-Dodds, Z., Johnston, S. R., Kravec, S., Maxwell, T., McCandlish, S., Ndousse, K., Rausch, O., Schiefer, N., Yan, D., Zhang, M., & Perez, E. (2024). Towards understanding sycophancy in language models. In *The Twelfth International Conference on Learning Representations*. https://arxiv.org/abs/2310.13548

Stork, J. (2026). *Report the instruction set: Operator documents as an unreported variable in model self-report research* [Working paper].

</details>

## License

[GNU AGPL, version 3 or later](LICENSE). You can use, change, and share the code. If you run a changed version for other people, you have to share your changes too.

The license covers the code. It does not cover the Deeez Nuuuts name or logo. The Fredoka font has its own license, the SIL Open Font License.

## About

Built by Jordan Stork, [Deeez Nuuuts Consulting LLC](https://deeeznuuuts.com), as a portfolio project for CSC510, Foundations of Artificial Intelligence, at CSU Global (Fall 2026). See the [changelog](CHANGELOG.md) and [privacy policy](web/privacy.html). Setup and publishing steps are in the [maintainer notes](docs/MAINTAINING.md).
