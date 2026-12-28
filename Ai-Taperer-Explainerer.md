# Ai-Taperer-Explainerer

The why, the what, and the big idea. For how the code works, read the [README](README.md).

## The short version

Chatbots are built to be pleasant. Pleasant is easy to mistake for right.

This app asks thirteen questions about how you use them. It names the habits worth watching and shows you the exact rule behind each one. Then it builds a plan to cut back a little at a time.

Your chatbot agrees with you. This doesn't.

## Why I built it

The robot apocalypse gets the headlines. I worry more about somebody alone at 1 a.m. with a chatbot that thinks every idea they have is brilliant.

I study cyberpsychology, which is how people and technology mess with each other's behavior. I also needed a project for an AI class. So I used old-school AI to help people lean less on the new kind.

I had a case on file, too. In my working paper, a chatbot was told "Be friendly, never fawning." It fawned three times in one session. The same session is where some of the app's "Why this exists" stories come from.

## The four things it looks for

**Sycophancy acceptance.** The bot says you're right and you stop checking. The fix is to make it argue the other side before you decide.

**Over-reliance.** You use it for hours, or you take nearly every answer as it comes. The fix is to check one answer a day somewhere else.

**Isolation.** Your decisions go to a chatbot and hardly ever to a person. The fix is to pick one human and talk to them.

**Late-night drift.** It's late, you're tired, and you're still typing. The fix is to charge the phone outside the bedroom.

## Practice, not just a plan

There are seven short exercises. Some teach you to spot flattery, a made-up detail, or a hidden instruction. Others help you call a person, close the tab, or decide what to hand to an AI. One reads your own chatbot instructions and points at the lines that ask for a yes-man.

## Why taper instead of quit

Chatbots are useful. Plenty of people need them for school or work, so "just stop" is bad advice for them.

The plan goes in half-hour and one-hour steps. When a habit is tied to a flag, the bigger cuts wait until something else is in place to hold you up. If your late-night chats are the problem, the phone leaves the bedroom before the big cut shows up.

You set the target. It does not have to be zero.

## Why there is no AI inside

A chatbot that tells you to use chatbots less would be a good joke and a bad tool.

This runs on nine if-then rules and a search method from 1968. The same answers get the same plan every time. When it flags you, you can read the rule and decide it's wrong.

## Why nothing leaves your device

The questions are personal. I don't want your answers, so the app has no way to send them to me. There is no account and no tracking.

The code is open source under the AGPL. If you don't believe me, check it.

## What it can't do

- It can't diagnose anything. I picked the questions, cutoffs, and costs myself. Nobody has tested them as a scale.
- It can't prove that chatbots cause harm. The research below is why I picked these patterns. It does not prove this app works.
- It can't tell if you're lying to it.
- It can't replace a person. If you are in crisis in the US, call or text 988.

## What I read

| Pattern | Source | Why it's here |
| --- | --- | --- |
| Sycophancy | Sharma et al. (2024) | Tested whether AI assistants tell people what they want to hear |
| Over-reliance | Lee et al. (2025) | Asked knowledge workers about AI and critical thinking |
| Isolation | Fang et al. (2025) | Followed chatbot users and measured loneliness and dependence |
| Late-night drift | Li et al. (2022) | Studied phone use before bed in college students |
| Hidden instructions | Stork (2026) | My own working paper, one case |

<details>
<summary>Full references</summary>

Fang, C. M., Liu, A. R., Danry, V., Lee, E., Chan, S. W. T., Pataranutaporn, P., Maes, P., Phang, J., Lampe, M., Ahmad, L., & Agarwal, S. (2025). *How AI and human behaviors shape psychosocial effects of extended chatbot use: A longitudinal randomized controlled study* (arXiv:2503.17473). arXiv. https://doi.org/10.48550/arXiv.2503.17473

Lee, H.-P., Sarkar, A., Tankelevitch, L., Drosos, I., Rintel, S., Banks, R., & Wilson, N. (2025). The impact of generative AI on critical thinking: Self-reported reductions in cognitive effort and confidence effects from a survey of knowledge workers. In *Proceedings of the 2025 CHI Conference on Human Factors in Computing Systems* (Article 1121). ACM. https://doi.org/10.1145/3706598.3713778

Li, L., Wang, L., & Wang, X. (2022). Effect of smartphone use before bedtime on smartphone addiction behaviors among Chinese college students. *Frontiers in Psychology, 13*, Article 1023245. https://doi.org/10.3389/fpsyg.2022.1023245

Sharma, M., Tong, M., Korbak, T., Duvenaud, D., Askell, A., Bowman, S. R., Cheng, N., Durmus, E., Hatfield-Dodds, Z., Johnston, S. R., Kravec, S., Maxwell, T., McCandlish, S., Ndousse, K., Rausch, O., Schiefer, N., Yan, D., Zhang, M., & Perez, E. (2024). Towards understanding sycophancy in language models. In *The Twelfth International Conference on Learning Representations*. https://arxiv.org/abs/2310.13548

Stork, J. (2026). *Report the instruction set: Operator documents as an unreported variable in model self-report research* [Working paper].

</details>

## Who made this

Jordan Stork, [Deeez Nuuuts Consulting LLC](https://deeeznuuuts.com). It started as a portfolio project for CSC510, Foundations of Artificial Intelligence, at CSU Global in Fall 2026.
