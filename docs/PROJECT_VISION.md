# Project vision

## The problem

Rules written in plain language fail in two ways: some sentences can be read two ways, and some are silent about a situation that will come up. Nobody notices until real people hit the problem. For a game, that's a blind playtester, a backer or a forum thread. For a store promotion, it's a customer who stacks two codes.

Today the only reliable detector is people:

- **Blind playtests are mostly a rulebook test.** Jamey Stegmaier runs at least three waves and treats "every question playtesters ask about the rules" as important ([Stonemaier Games](https://stonemaiergames.com/?p=25290)). After Gloomhaven's first blind draft, Isaac Childres listed 25 major changes he "wouldn't have caught on my own" ([Cephalofair](https://cephalofair.com/blogs/chronicle/writing-rule-books-hard)).
- **Kickstarter's playtesting guide** recommends unguided tests late in development and hiring a rulebook editor ([Kickstarter](https://updates.kickstarter.com/how-to-playtest-your-board-game-before-you-launch-on-kickstarter/)).
- **What slips through becomes errata.** Frosthaven's first printing shipped with two major errata ([Cephalofair](https://cephalofair.com/frosthaven)). When Board Game Arena coded *Mojo*, players found the English rulebook never says to reveal the timer cards it later scores. The publisher had to rule on it ([BGA forum](https://forum.boardgamearena.com/viewtopic.php?p=178585)).
- **Promotions break the same way.** A coupon-stacking glitch at Toys"R"Us let shoppers take 50% off before the orders were cancelled ([Fox 4](https://www.fox4news.com/news/toys-r-us-fixes-online-coupon-glitch-cancels-orders)).

Each wave of human playtesting takes weeks, and each tester only reaches the situations their own games happen to produce.

## The insight

Implementing a rulebook as code forces every open question to be answered. Implement it three times, independently, and the questions answered differently show up as disagreements you can execute. Differential testing has found compiler bugs this way for decades ([Csmith](https://www-old.cs.utah.edu/~regehr/papers/pldi11-preprint.pdf)). A June 2026 study of 48 agent-written implementations of one spec found their shared failures traced back to hard or ambiguous parts of the spec ([Ron, Baudry and Monperrus](https://arxiv.org/abs/2606.20158)). Most work treats that disagreement as noise to vote away. Three Witches treats it as the product.

## Who it's for

1. **Indie tabletop designers**, between "the rules are written" and "blind playtest wave one". Three Witches is wave zero: it fixes the wording faults first, so the first human testers spend their time on fun and balance instead.
2. **Teams that write promotion rules** for online stores. They test today with hand-built carts or live A/B experiments ([Talon.One](https://www.talon.one/blog/introducing-experiments), [Voucherify](https://support.voucherify.io/article/538-sandbox)), and abuse tools look at identities, not at the logic of the rules ([FitGap](https://us.fitgap.com/stack-guides/detect-promo-abuse-and-fraud-without-blocking-legitimate-customers)). Three Witches finds stacking and rule-order exploits before launch and ranks them by money lost.

## What makes it different

| Today | Three Witches |
|---|---|
| Requirement linters (QVscribe, ScopeMaster) score the wording against style rules. | It finds two coherent readings that lead to different outcomes. |
| Kiro's Requirements Analysis compares logical formalizations of software acceptance criteria. | It compares running implementations, from three model families, on thousands of executed situations, and hands back a replay. Same idea, one level down, applied to any rules text. |
| Rules chatbots give one confident answer and can mix up games ([example](https://huggingface.co/Apug98/boardgame-rag-qa)). | It shows where the text supports two answers and lets the designer choose. |
| Playtesting finds what the testers' own games happen to reach. | Random and greedy play plus targeted scenarios reach rare situations, such as shooting the moon, on purpose. |

## Why people would choose it, come back, and recommend it

- **Choose:** it costs nothing to try. Paste the rules and get the first question in minutes, with a replay as proof.
- **Return:** every rules revision. The agreement history shows the text getting tighter with each round.
- **Recommend:** the exported FAQ and the annotated rulebook are things designers already have to produce. Three Witches drafts them.

## How it could fail, and the defence

| Failure | Defence |
|---|---|
| The witches share a misreading and agree on it, so nothing is found ([SPECA](https://arxiv.org/abs/2602.07513), [Knight and Leveson](https://en.wikipedia.org/wiki/N-version_programming)) | Three model families. `choice` confessions, so a clause where all three guessed gets flagged even when they agree. The Hex reskin control. Scenarios that force rare situations. |
| Most disagreements are bugs, not ambiguity | Conformance checks before any trial, the citation test, and Hecate's `witch-bug` class, which never reaches the designer. |
| Information leaks between witches makes the result meaningless | Sealed cells, an isolation guard, Kiro's sandbox, and a guard log that shows every blocked attempt. |
| Judges see a test harness, not a product | Designer words everywhere, one-click rewrites, the FAQ export, and a manuscript-style interface built for reading. |

## Claims we will and won't make

- **We will say:** "found N questions the text leaves open, in M games."
- **We won't say:** "certified", "proven clear" or "bug-free". Agreement is evidence, not proof.
