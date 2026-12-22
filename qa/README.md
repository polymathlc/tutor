# The QA lab

The whole app, end to end, in a real browser, with no real account, no real data and no secret. `lab.mjs` explains itself.

- `regress/` runs on every pull request, in four shards. Every fault a round of testing finds gets a scenario here.
- `scenarios/` is for exploring: on a branch called `qa/<something>`, `qa/go.sh "message"` pushes, waits, prints the log
  and saves the pictures. Nothing in `scenarios/` is kept on main.
