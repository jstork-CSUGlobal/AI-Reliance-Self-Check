# Changelog

## Unreleased

### Changed
- **The form starts blank.** It used to open with sample answers, so tapping "Check and plan" gave all four flags and an 8-week plan to someone who had answered nothing. Now every question needs an answer, and the app points to any that are missing. Your own last answers still come back when you return.
- Hours are picked from a list, because a slider always shows a number. A habit at 0 hours skips its other two questions.
- **Isolation (R3)** now needs 1 or more hours a day on decisions. It used to fire at any time above zero.
- **Results in plain words.** Each flag says what it means, using your numbers, and one thing to try. The rule and facts are under "See the rule."
- **Questions first.** Tips, "Why this exists," and install help moved below the form. An active plan still shows at the top.
- **Planner costs.** Every week now costs 4 plus effort (it was 2). Before, two small cuts were always cheaper than one big cut on a hard habit, so habits rated Hard never got a big cut even after their support steps were in place.
- **Plans open with a cut.** A support step can now share its week with a small cut on a habit it supports. The default plan used to spend its first three weeks on setup only.
- The default plan is now 8 weeks. It was 13. Plans that people already started are saved on their device and do not change.

### Added
- **Three rules for strong signals the old ones missed.** R7 flags over-reliance at 6 or more hours a day, however much you check. R8 flags it when 9 or 10 of 10 answers go unchecked, at any hours. R9 flags isolation when you bring decisions to a chatbot and talked none over with a person. These cutoffs are design choices, like the others.
- The app asks before it clears a plan, clears saved data, clears your answers, replaces an active plan, or restores a backup over what you have.
- Training: seven exercises in `web/train/`. Instruction Audit, Spot the Suck-Up, Second Source, Who's Giving Orders?, Ask a Human First, Close the Tab, and Delegate or Don't. Each flag links to the one that matches it.
- License: GNU AGPL, version 3 or later.
- Tips that fade in and out like a video game loading screen. You can pause, skip, or hide them, and they stay still if your device asks for less motion.
- Copyable rules for your chatbot, built from the current week of an active plan.
- Terms of use page, a short summary on the privacy policy, and iPhone install steps.
- README table of planner actions, preconditions, effects, and costs.

### Fixed
- A plan that ran out of time said every week was complete, even if none were checked off.
- "How the plan was found" called search states "plans."
- The intro said nine questions. There are thirteen.

The planner as it stood during CSC510 is at commit `1112f60`.
