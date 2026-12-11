# AI-Reliance Self-Check and Taper Planner

A small Python program that asks how you use AI chatbots, flags risky patterns, and plans a slow, week-by-week cut-back. I built it as my Portfolio Project for CSC510, Foundations of Artificial Intelligence, at CSU Global (Fall 2026).

The blog post version of the self-check is on [deeeznuuuts.com](https://deeeznuuuts.com).

This is not a clinical screening tool and it is not medical advice. The questions, cutoffs, and costs are my own picks for the class project, not a validated scale.

## How to run

You need Python 3. The program uses only the standard library, so there is nothing to install.

```
python reliance_planner.py          # answer the questions yourself
python reliance_planner.py --demo   # run once with the default answers
```

Press Enter at any question to accept the default shown in [brackets]. Hours are entered in half-hour steps (0, 0.5, 1, 1.5, ...).

## What it asks

For each of three habits (homework and writing help, everyday decisions, late-night chatting):

- Hours a day now
- Hours a day you want
- How hard it is to cut (1 to 3)

Then three questions about how you use chatbots:

- Out of 10 answers, how many do you accept without checking?
- Last week, how many decisions did you talk over with a person?
- Does the chatbot usually agree with you?

## What it flags

| Pattern | Flags when | Support step |
| --- | --- | --- |
| Sycophancy acceptance | 6 or more of 10 answers accepted unchecked, and the chatbot usually agrees with you | Ask the chatbot to argue the other side before deciding |
| Over-reliance | 6 or more of 10 answers accepted unchecked, and 4 or more total hours a day | Check one chatbot answer a day against a second source |
| Isolation | You bring decisions to a chatbot, and talked 2 or fewer over with a person last week | Pick one person to talk daily decisions over with |
| Late-night drift | 1 or more hours a day of late-night chatting | Charge the phone outside the bedroom at night |

Each flag prints the rule that fired and the facts it matched, so you can see why it was raised.

## How it works

**Expert system.** Your answers become facts, stored as Python tuples. Six if-then rules run with forward chaining until no new facts appear. Rules R5 and R6 use variables, so one rule covers every habit and pattern. A habit tied to a flagged pattern is marked at risk, and its support steps become required.

**Symbolic planning.** Each week of the plan is an action with preconditions and effects, in the style of STRIPS (Fikes & Nilsson, 1971). A small cut removes half an hour a day. A big cut removes an hour, cannot hit the same habit two weeks in a row, and on an at-risk habit needs that habit's support steps in place first. A setup week adds one support step. Once a habit's support steps are in place, cutting it gets cheaper.

**Search.** A* search finds the lowest-cost plan (Hart et al., 1968). Its heuristic prices each remaining block at the cheapest rate that habit could ever reach, so it never overestimates. Uniform cost search runs on the same problem, and the program prints how many states each one expanded.

## Research behind the flags

- Sycophancy: Sharma et al. (2024)
- Trust in AI and critical thinking: Lee et al. (2025)
- Heavy chatbot use, loneliness, and dependence: Fang et al. (2025)
- Phone use before bed: Li et al. (2022)

## References

Fang, C. M., Liu, A. R., Danry, V., Lee, E., Chan, S. W. T., Pataranutaporn, P., Maes, P., Phang, J., Lampe, M., Ahmad, L., & Agarwal, S. (2025). *How AI and human behaviors shape psychosocial effects of extended chatbot use: A longitudinal randomized controlled study* (arXiv:2503.17473). arXiv. https://doi.org/10.48550/arXiv.2503.17473

Fikes, R. E., & Nilsson, N. J. (1971). STRIPS: A new approach to the application of theorem proving to problem solving. *Artificial Intelligence, 2*(3–4), 189–208. https://doi.org/10.1016/0004-3702(71)90010-5

Hart, P. E., Nilsson, N. J., & Raphael, B. (1968). A formal basis for the heuristic determination of minimum cost paths. *IEEE Transactions on Systems Science and Cybernetics, 4*(2), 100–107. https://doi.org/10.1109/TSSC.1968.300136

Lee, H.-P., Sarkar, A., Tankelevitch, L., Drosos, I., Rintel, S., Banks, R., & Wilson, N. (2025). The impact of generative AI on critical thinking: Self-reported reductions in cognitive effort and confidence effects from a survey of knowledge workers. In *Proceedings of the 2025 CHI Conference on Human Factors in Computing Systems* (Article 1121). ACM. https://doi.org/10.1145/3706598.3713778

Li, L., Wang, L., & Wang, X. (2022). Effect of smartphone use before bedtime on smartphone addiction behaviors among Chinese college students. *Frontiers in Psychology, 13*, Article 1023245. https://doi.org/10.3389/fpsyg.2022.1023245

Sharma, M., Tong, M., Korbak, T., Duvenaud, D., Askell, A., Bowman, S. R., Cheng, N., Durmus, E., Hatfield-Dodds, Z., Johnston, S. R., Kravec, S., Maxwell, T., McCandlish, S., Ndousse, K., Rausch, O., Schiefer, N., Yan, D., Zhang, M., & Perez, E. (2024). Towards understanding sycophancy in language models. In *The Twelfth International Conference on Learning Representations*. https://arxiv.org/abs/2310.13548
