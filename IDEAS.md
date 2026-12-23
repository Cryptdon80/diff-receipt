# Ideas, ranked for the in-window build

1. Receipt your own build: run Kilo during the window, attach a
   DiffReceipt to every session, and submit that trail as proof the
   tool works on real agent output, including its own creation.
2. Kilo session hook: one command after an agent run that captures the
   diff, runs the test command, and writes the receipt file.
3. Pull request comment mode: markdown already fits, add a GitHub
   action that posts and updates one receipt comment per PR.
4. Coverage link: map changed source files to test files by name and
   import graph, flag untested changed lines instead of whole files.
5. Repo rule packs: points and thresholds in a config file, so a
   payments repo can block harder than a docs repo.
6. Receipt diffing: compare two agent attempts at the same task by
   score, churn and evidence, pick the safer run.
7. Historical trend: score per agent run over time for a team, with
   the worst findings named, no vanity charts.
8. Language packs: more secret patterns, migration checks per ORM,
   test readers for go test and cargo test.
