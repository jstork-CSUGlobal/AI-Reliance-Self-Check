# Changelog

## Unreleased

### Changed
- **Planner costs.** Every week now costs 4 plus effort (it was 2). Before, two small cuts were always cheaper than one big cut on a hard habit, so habits rated Hard never got a big cut even after their support steps were in place.
- **Plans open with a cut.** A support step can now share its week with a small cut on a habit it supports. The default plan used to spend its first three weeks on setup only.
- The default plan is now 8 weeks. It was 13. Plans that people already started are saved on their device and do not change.

### Added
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
