---
name: bga-release-checklist
description: Prepare a BGA game for alpha / beta - BGA's pre-release checklist (metadata, assets, zombie, progression, stats, tie breaker, translations, spectator, replay, mobile, cleanup) as a misc/studio-checklist.md to tick off, with what can be checked automatically. Use when the game is feature complete, before requesting ALPHA or BETA status.
---

# Release checklist (Dev → Alpha → Beta)

Source: BGA's [Pre-release checklist](https://en.doc.boardgamearena.com/Pre-release_checklist) (re-read it: it changes). Write the game's own checklist to `misc/studio-checklist.md` (not deployed): the generic items below plus the game's own (every option, every card / effect, solo, expansions), and tick them off on Studio. Mark items a spec covers with **[auto]**.

## 1. Automated first

```bash
npm run check                 # build, tsc, PHPStan, PHP tests
npm run deploy && npm run studio:run   # smoke + engine specs on a fresh table (stopped afterwards)
```

Then run the `bga-rules-reviewer` subagent (whole game) and `bga-code-reviewer` (whole `modules/php` + `src/ts`), and fix their blocking findings. On Studio's game management page: **Dry run build** (BGA's own static checks).

## 2. Checklist template (`misc/studio-checklist.md`)

```markdown
# Studio checklist (pre-release)

## License and metadata
- [ ] BGA has a license for the game (ask the user)
- [ ] gameinfos.jsonc: name, publisher, BGG ids, players, duration, colours, tie_breaker_description
- [ ] Game metadata manager: box (3D, transparent background), publisher icon, banner, page images
- [ ] Project name = the game's formal name (else copy the project to that name before alpha)

## Assets (skill bga-assets)
- [ ] Sprites per component kind; each file <= 4 MB; img/ <= 15 MB (or note the reason); no unused images
- [ ] Extra fonts are free and in fonts/ with a license .txt; sounds in sounds/

## Server
- [ ] giveExtraTime() whenever a player gets the turn (also mid-turn hand-overs)
- [ ] getGameProgression() returns a meaningful 0-100
- [ ] Zombie in every player state and action (quit a test player at each step) [auto, partly: engine.spec.ts]
- [ ] Meaningful stats (points per scoring category, ...), all initialised in setup
- [ ] Tie breaker in player_score_aux, described in gameinfos
- [ ] Notification messages: meaningful, not too many
- [ ] No schema changes / TRUNCATE / manual transactions during play; DB schema enough for expansions

## Client
- [ ] performAction only on player actions (never automatic, except self-cancelling no-op timeouts)
- [ ] English: punctuation, capitalisation, present tense in logs, gender neutral
- [ ] Game area centred; images sharp at browser zoom; tooltips on non-obvious elements
- [ ] All strings translatable (clienttranslate / _()); tested with a second language on Studio
- [ ] Every CSS class / DOM id has the game prefix (mg- → the game's)
- [ ] Dark mode readable

## Testing
- [ ] Full games at every player count (incl. solo), every option and variant
- [ ] Undo / Restart at every step; reload mid-turn at every step [auto, partly]
- [ ] Spectator: sees all public info, no private info (red arrow next to "Test spectator")
- [ ] In-game replay from a log entry; after the game, "Replay game" from start to end without errors
- [ ] Chrome and Firefox (also Safari / Edge); a phone (or Chrome's device mode), portrait and landscape
- [ ] Realtime mode: players don't run out of time
- [ ] Waiting screen at game start
- [ ] "Use minified JS" and "Use minified CSS" on the management page, then play once

## Cleanup
- [ ] No leftover console.log / debug logging (console.error stays visible)
- [ ] Copyright headers with the developer's name (Game.php, dbmodel.sql, ...)
- [ ] No unneeded files in the root (move to misc/); src/ts and src/scss only in src/
- [ ] Placeholder code removed: ExampleAction, ExampleBonusAction, ExampleHandOverAction, GainScoreCommand (if unused), EXAMPLE_* constants, the example free-action buttons

## Game specific
- [ ] (each card / effect / phase / option of this game)
```

## 3. Request ALPHA

1. "Build a new release version" on the manage game page; check the build log; the version appears under "Versions available for production".
2. **Request ALPHA status** (or private alpha with invited testers). Reply to the confirmation e-mail with: final project name, the developer's production BGA user name, other admins (publisher / designer) for private alpha, the license / publisher approval, and any checklist exceptions (asset size, fonts).

These steps are done by the user (they need their account): tell them exactly what to click and what to write; don't do them from a script.

## 4. Alpha → Beta

- The publisher must approve the implementation (unless public domain).
- Usually 10+ approvals from reviewers (rank > 3.5) and few open bugs; a well-rated game (≥ 4.5) can pass earlier.
- Handle alpha bug reports with skill `bga-bug-report`.
- **Request BETA status** on the latest build.

## 5. Report

Give the user the checklist with what passed, what failed (with the fix or a plan), and what only they can do (license, metadata images, the alpha request).
