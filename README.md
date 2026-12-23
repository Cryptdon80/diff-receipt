# DiffReceipt

Your coding agent says done. Make it show a receipt.

Paste a unified diff and the test output from an agent run. DiffReceipt
lists every file touched, reads the test evidence, flags risks with named
rules and visible points, redacts anything that looks like a secret, and
seals the whole thing under a SHA-256 hash a reviewer can reproduce.

Prototype prep for the **DeveloperWeek 2027 Hackathon, Kilo challenge**.
Online 25 January to 11 February 2027, submissions due 11 February 2027
at 10:00 PT on Devpost. Kilo track: $1,500 cash plus 1,500 Kilo credits
for first, $500 plus 500 credits for second. Nigeria eligible per the
queue check on 2026-12-23, recheck the official Devpost rules before
registering, including cash payout to Nigeria.

## Fresh code window, read this first

This December build is **prototype prep**: concept, parser, risk rules
and interface explored ahead of time. The event build window opens
25 January 2027 and projects are built from scratch in that window.
The submission build must be made or remade inside the window, with
Kilo in the loop, under the official rules. Do not present this prep
build as in-window work. Not deployed, not submitted, no signup done.

## Run it

```bash
npm start          # serves on http://localhost:4175
npm test           # 10 core tests
```

No build step, no dependencies, no network calls. Nothing pasted into
the page leaves the browser.

## What works

- Unified diff parser: added, deleted, renamed and binary files, hunks,
  additions and deletions per file, path classification (source, test,
  security, migration, config, dependencies, docs).
- Risk engine with named rules and points: possible secrets, failing
  tests, destructive SQL, security surface, migrations, source changed
  with no test change, deleted tests, config and dependency changes,
  large churn, debug output, type bypasses, unfinished markers.
- Credits that subtract: passing test evidence, tests moving with source.
- A critical finding blocks the verdict regardless of total score.
- Secret pattern detection with redaction in the receipt, the markdown
  export and the diff viewer.
- Test output reader for node test runner, jest or vitest style, and
  pytest summaries.
- Deterministic receipt seal: same diff and evidence, same hash.
  Markdown export ready to paste on a pull request.
- Three fictional samples: safe change, risky auth plus migration,
  secret leak plus red tests.

## What is sample

All diffs, test outputs and agent labels are fictional. The planted
secret is a fake string used to prove detection and redaction.

## What is not built yet

- Kilo session integration, so receipts attach to agent runs directly.
- GitHub app or CI webhook posting the receipt on the pull request.
- Coverage mapping from changed lines to tests that actually ran.
- The in-window submission build itself. See the window note above.

## Demo path, 60 seconds

1. Safe sample: low score, passing evidence, mergeable verdict.
2. Risky sample: auth rewrite, dropped expiry check, destructive
   migration, no tests. Verdict blocks, every point named.
3. Secret sample: key pattern flagged and redacted, red tests block.
4. Copy the markdown receipt and paste it where reviewers live.
5. Edit one line of the diff. The seal changes. That is the point.

## Files

- `core.js` pure logic, no DOM. `app.js` interface. `styles.css` design.
- `tests/core.test.mjs` 10 tests. `RESEARCH.md` rubric and winner notes.
- `screenshots/` mobile 390px and laptop captures.
