# The QA lab

The whole app, end to end, in a real browser, with no real account, no real data and no secret. `lab.mjs` explains itself.

- `regress/` runs on every pull request, in seven shards. Every fault a round of testing finds gets a scenario here.
- `scenarios/` is for exploring: on a branch called `qa/<something>`, `qa/go.sh "message"` pushes, waits, prints the log
  and saves the pictures. Nothing in `scenarios/` is kept on main.
- `papers-plan-kit.mjs` puts the centre's own Papers plan server and sign-in gate (polymathlc/cer, one fixed commit) in front
  of the page, with cer's stand-in Stripe behind them. No key and no real Stripe.
