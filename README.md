# AI-Reliance Self-Check and Taper Planner

A small Python program that asks how you use AI chatbots, flags risky patterns, and plans a slow, week-by-week cut-back. I built it as my Portfolio Project for CSC510, Foundations of Artificial Intelligence, at CSU Global (Fall 2026).

The blog post version of the self-check is on [deeeznuuuts.com](https://deeeznuuuts.com).

This is not a clinical screening tool and it is not medical advice. The questions, cutoffs, and costs are my own picks for the class project, not a validated scale.

## Web app

The same program runs in a web browser. Try it at **https://jstork-csuglobal.github.io/AI-Reliance-Self-Check/** (see [CHANGELOG.md](CHANGELOG.md) for what changed).

- Answers stay on the device. There is no server and no tracking.
- It saves your last answers, plan start date, and completed weeks, then shows "Week N of M" with a progress bar each time you open it.
- Export weekly calendar reminders (`.ics`), share via your phone's Share menu, or back up/restore/clear local data (`.json`).
- It works offline after the first visit (with a [privacy policy](web/privacy.html) included for Play Store readiness).
- It adds two things the Python version does not have. A "Why this exists" section lists five cases from my working paper, *Report the Instruction Set* (Stork, 2026). A question about custom instructions and saved memory adds advice and leaves the flags and plan unchanged.
- An active plan can copy a short set of rules for your chatbot. You read them first, and nothing is sent anywhere.

The web files are in `web/`. `web/engine.js` is a line-for-line port of the Python. `tests/parity.test.js` runs both on 41 cases and checks that they give the same flags, plan, cost, and number of states expanded. It also checks that plans with cuts never open with a setup-only week and that hard habits can get big cuts.

```
node tests/parity.test.js
cd web && python3 -m http.server 8000    # then open http://localhost:8000
```

### Turn on GitHub Pages

In the repository on GitHub, go to Settings, then Pages, and set Source to "GitHub Actions". The workflow in `.github/workflows/pages.yml` runs the parity test and then publishes `web/` on every push to `main`.

### Install on Android and Google Play

Open the site in Chrome on the phone. Tap the menu, then "Add to Home screen" or "Install app". It opens full screen like a normal app and works offline.

A Play Store listing needs a Trusted Web Activity built with Bubblewrap and a `/.well-known/assetlinks.json` file at the root of a custom domain (for example `check.deeeznuuuts.com`). See [`play-store/GOOGLE_PLAY_CHECKLIST.md`](play-store/GOOGLE_PLAY_CHECKLIST.md) for the step-by-step checklist, templates, and store assets.

### Put it on WordPress

The site runs on a WordPress.com Simple plan. That plan does not allow plugins and usually removes script tags from posts.

- **On the current plan:** link to the Pages URL with a Button block.
- **With hosting features turned on** (WordPress.com, Settings, Hosting features): upload `wordpress/ai-reliance-self-check/` as a plugin, then add the shortcode `[ai_reliance_check]` to any page. The frame grows to fit the app. Options: `src="..."` for another host, `audio="https://.../file.mp3"` for an audio player.

### Audio overview

To show an audio player in "Why this exists", download the audio file from NotebookLM and upload it to the WordPress media library. Then put its https link in `web/config.js` as `audioSrc`. You can also pass it with the shortcode's `audio` option.

## How to run the Python version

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

**Symbolic planning.** Each week of the plan is an action with preconditions and effects, in the style of STRIPS (Fikes & Nilsson, 1971). A small cut removes half an hour a day. A big cut removes an hour, cannot hit the same habit two weeks in a row, and on an at-risk habit needs that habit's support steps in place first. A setup week adds one support step, and can carry a small cut on a habit that step supports. Once a habit's support steps are in place, cutting it gets cheaper.

| Action | Preconditions | Effects | Cost |
| --- | --- | --- | --- |
| Small cut | At least 0.5 h above target | Habit drops 0.5 h | 4 + d |
| Big cut | At least 1 h above target; no big cut on this habit last week; its support steps are in place | Habit drops 1 h | 4 + 3d |
| Setup only | Step is needed and not in place | Step is in place | 5 |
| Setup + small cut | Both of the above, for a habit the step supports | Step is in place; habit drops 0.5 h | 5 + d |

Here `d` is the habit's difficulty: your 1 to 3 rating, plus 1 if the habit is at risk (4 at most), minus 1 once its support steps are in place (1 at least). One big cut beats two small cuts whenever `d` is under 4.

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

Stork, J. (2026). *Report the instruction set: Operator documents as an unreported variable in model self-report research* [Working paper].
