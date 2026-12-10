---
name: bga-bug-report
description: Handle a BGA bug report (from alpha / beta testers or the user) - triage, reproduce on Studio with debug helpers / checkpoints, find the cause from the server error, fix, add a regression test, check whether bga-base has the same bug, and draft the reply. Use for every reported bug or unexpected behaviour.
---

# Bug report → fix

## 1. Read and triage

From the report (BGA bug page / the user): table id, move number, what the player expected, what happened, the reference code of the error (`(reference: GS1 ...)`), browser / device. Classify:

| Kind | Look at |
|---|---|
| **Rules**: the game does something else than the rules | `misc/rulebook.md` (+ raw text / page images), `misc/SpecialRulings.md`, `CLAUDE.md` rules decisions. If the behaviour follows a ruling, it's not a bug: reply explaining it with the ruling's source (or ask the user whether to change the ruling; a Publisher / BGG source in the report can upgrade it). A new rules question → new ruling in `misc/SpecialRulings.md`. |
| **Crash**: error message, game stuck, "Unexpected error" | the PHP exception (step 2) |
| **Undo / reload / zombie**: state differs after undo, reload or a player leaving | the Commands' `undo()`, `getAllDatas`, `zombie()` |
| **UI**: wrong display, can't select, layout | the client (`src/ts`, `src/scss`), the notification handlers |
| **Not reproducible / user error / BGA platform** | reply with an explanation; don't change code |

Ask the user (`AskQuestion`) when the report is ambiguous or the fix would change a rules decision.

## 2. Reproduce

Find the shortest way to the situation, then confirm the bug happens before fixing anything:

- **Server error message**: the Studio specs report `[server] <action>: <exception>: <message>` with the game's stack frames (`perform` / `performInput` / `debug` throw it). On a production table, ask the user for the error text or the table's logs; the reference code identifies the server log entry.
- **Get there fast**: a `debug_*` helper that sets up the situation (add one if missing: give a card, set a resource, jump to a phase), zombie moves (`debug_playZombieMoves(n)`), Studio's **Save / Load** checkpoints (`saveCheckpoint` / `loadCheckpoint`) to retry from the same point, the express-switch links to act as each player.
- **Rules bugs** usually reproduce locally: write the failing case as a test in `tests/` first (pure rules objects), e.g. the reported scoring situation.
- **Studio** for everything else: `npm run studio:table`, set it up, reproduce; stop the table afterwards (`node scripts/studio-table.mjs stop <table>`).

## 3. Fix

- Fix the cause, not the symptom (e.g. a missing `undo()` revert, not a client-side workaround). Keep the change small.
- Follow the patterns (skills `bga-add-action`, `bga-add-command`, ...); run `npm run check`.
- **Existing tables**: a fix must work for games already in progress. Never change the meaning of stored data (action / command classes and their properties are serialized in `action_log` / `command_log`, item fields, globals) without migrating: keep old property names working, give new properties defaults, use `upgradeTableDb($from_version)` for DB changes. Renaming an Action / Command class breaks the rows that store it.

## 4. Regression test

- Rules / pure logic → a local test in `tests/` with the reported case (it failed before the fix, passes after).
- Engine / undo / zombie / client flow on a critical path → extend a Studio spec only if it's cheap; otherwise a `debug_*` helper that reaches the situation, listed in `CLAUDE.md`, so it can be rechecked by hand.
- Run the `bga-code-reviewer` subagent on the fix.

## 5. bga-base?

If the bug is in engine / generic code (Actions, Commands, engine states, `UndoGameState.ts`, `Utils`, `scripts/`, the Studio test helpers), the same bug is in bga-base and in other games built on it: ask the user whether to port the fix (skill `bga-port-to-base`), and name the other games that have the same code (`grep` the sibling projects in `/Users/jordijansen/work/bga/`).

## 6. Ship and reply

- Commit the fix with its regression test as one commit, subject `Fix <what> (#<bug id>)`.
- `npm run deploy`; verify on Studio (`npm run studio:run` for engine changes).
- Releasing to alpha / beta / production is done by the user from the manage game page (build a new version, deploy it): tell them it's ready.
- Draft the reply to the reporter (short, friendly, in the reporter's terms): what was wrong, that it's fixed in the next version, and for not-a-bug reports the rule (with the rulebook page). The user posts it.
- Note the fix in the `CLAUDE.md` plan (or a `## Bug fixes` list with the bug id) if it changed a rule or a convention.
