# DiffReceipt research note

Written 2026-12-23 from the task brief, the local queue file
(QUEUE-NEXT-2026-12-23.md), RULES.md, and a web check of DeveloperWeek
2027 listings the same day.

## Event facts used

- DeveloperWeek 2027 Hackathon, online 25 January to 11 February 2027,
  optional in-person judging in Santa Clara on 10 and 11 February.
  Final submissions due 11 February 2027, 10:00 PT, on Devpost.
  Devpost registration required, Eventbrite pre-registration may apply.
- Kilo challenge, a developer tools and coding agent track: first place
  $1,500 cash plus 1,500 Kilo credits, second $500 plus 500 credits.
  Sponsor judges its own challenge in round two.
- Solo entry allowed. Nigeria eligible per the queue check, and listings
  describe the online event as open worldwide for adults. Confirm cash
  payout to Nigeria in the official Devpost rules before heavy build.
- Projects are built from scratch in the window, 25 January to
  11 February. This December prototype is prep only. The submission
  build gets made or remade in-window, ideally with Kilo doing real
  work that DiffReceipt then receipts. That loop is the pitch.

## Universal rubric, applied

Innovation, problem, technical depth, usefulness, presentation and
scalability, answered inside the product:

- Innovation: the receipt metaphor aimed at agents, not humans. Agents
  produce diffs at machine speed, reviewers read at human speed, and
  the receipt is the compression layer with a seal.
- Problem: every team adopting coding agents hits the same review wall.
  The risky sample shows it in one screen: auth, migration, no tests.
- Technical: real diff parser, named rule engine, secret redaction,
  three test runner formats, deterministic SHA-256 seal, 10 tests.
- Usefulness: markdown export lands where review already happens, the
  pull request. No new dashboard to adopt.
- Presentation: dark terminal identity, 3D tilted terminal card, live
  receipt lines, score bar, proof section splitting real from sample.
- Scalability: rules are data-like and explainable, so teams can tune
  points per repo. The seal format is the future API surface.

## Winner lessons carried in, originally

From the local winner standard in RULES.md (reference quality only,
mechanism learned, layout and text never copied):

- One metaphor everywhere: receipt, seal, verdict, evidence.
- Seeded scenarios for every outcome: mergeable, careful review, blocked.
- Failure path first class: the secret sample fails loudly and safely,
  with the value redacted everywhere it could leak.
- Machine readable surface: markdown receipt plus a hash anyone can
  reproduce from the same inputs.
- Honest ceilings on the page: prep status and the fresh code window
  are stated in the proof section, not buried.
- Sponsor fit by construction: a tool for coding agent output belongs
  in the Kilo track, and the in-window build can receipt its own
  Kilo runs as live proof.

## Risks and open checks

1. Fresh code rule. Treat December work as prep, rebuild in-window,
   keep commit history that shows the window build honestly.
2. Cash payout to Nigeria. Confirm in official rules before 25 January.
3. Kilo usage requirement. Read the track brief at kickoff and use Kilo
   genuinely, with receipts from those runs in the submission.
4. Rule false positives. A secret detector that cries wolf loses
   reviewers. Keep patterns narrow, points visible, credits real.
5. Crowded agent tooling space. The wedge is evidence and sealing, not
   another code review chatbot.
