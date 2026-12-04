---
name: smart-push
description: Safely publish local work to GitHub. Pulls the latest remote changes first (the price-recording bot commits to main every 5 minutes), then commits and pushes. Use whenever the user asks to push, upload, publish, or "ارفع" their changes, or types /smart-push.
---

# smart-push

Goal: push local work to `origin/main` without ever getting a "rejected, fetch first" error and without losing the bot's `history.json` commits.

The repo has a single branch, `main`. A GitHub Action (triggered every 5 minutes by cron-job.org) commits `history.json` to `main`, so the remote is almost always ahead of the local copy.

## Steps

1. **Look first.** Run `git status -sb` and `git diff --stat`. Never stage `Info/` (private, git-ignored) or secrets (`.env`, tokens, credentials). If there is nothing to commit and nothing ahead of the remote, say so and stop.

2. **Pull before anything else.**
   `git pull --rebase --autostash`
   - Expected and fine: it brings in `chore: record price` commits from the bot.
   - If it reports a conflict, **stop**. Do not resolve blindly and do not force anything. Show the conflicting files and ask the user how to proceed. `history.json` conflicts should never need hand-editing: keep the remote version (`git checkout --theirs`/`--ours` semantics flip during a rebase, so check which side is which before choosing) and tell the user.

3. **Commit** the user's changes if there are any:
   - Stage specific files (`git add <files>`), not `git add -A`.
   - Write a short, accurate message from the diff.
   - End the message with the attribution line from the session's system reminder, if one is present.

4. **Push.** `git push`
   - If rejected because the bot pushed in the meantime, run `git pull --rebase` and `git push` once more. That is the only retry. If it fails again, report it.
   - Never use `--force` or `--no-verify`.
   - If git cannot authenticate (a prompt cannot be shown), tell the user to run `git push` once from their own terminal.

5. **Report briefly** in the user's language (the user writes Egyptian Arabic, so reply in it): what was pulled (e.g. "3 bot commits"), what was committed (hash + message), and that the push succeeded, with `git status -sb` showing `main` in sync with `origin/main`.

## Notes
- Pages redeploys on every push, so the live site updates about a minute later.
- The bot's `history.json` and the user's `index.html` are different files, so a rebase between them does not conflict.
