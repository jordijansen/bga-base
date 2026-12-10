---
name: bga-port-to-base
description: Decide whether a change made while implementing a game belongs in the shared bga-base framework, ask the user, and port it (renamed back to the mygamejj placeholders) after confirmation. Use whenever a change touches generic code (engine, helpers, tooling, base styles, typings, skills) in a game repo built on bga-base.
---

# Port a change from a game to bga-base

bga-base lives at `/Users/jordijansen/work/bga/bga-base`. Games are copies of it with the placeholders replaced (`mygamejj` → game name, `MyGame` → TS type prefix, `mg-` → CSS prefix, `My Game` → display name). The base has no game code.

## 1. Decide: game or base?

| Belongs in the **base** | Stays in the **game** |
|---|---|
| Fixes / features in the engine: `Actions/Action.php`, `ActionManager`, `Choose1/2Action`, `ChangeActivePlayerAction`, generic `Commands/*`, `CommandManager`, `States/PerformActions*`, `States/PlayerPerformAction*`, `UndoGameStateTrait`, `FreeActionsTrait` mechanics, `Utils/*` | Anything in `Actions/Game`, `Commands/Game`, `States/Game`, `Objects/`, `Managers/` for components |
| Client engine: `States/PlayerPerformAction*.ts` (generic part), `UndoGameState.ts`, `TooltipManager`, `libs.ts`, `Game.ts` plumbing (notifications setup, zoom, animation speed, `wrapInConfirm`) | Board / player area UI, card managers, game-specific `bgaFormatText` args |
| Generic SCSS (`_Base.scss` mixins, `_SliderInput.scss`, engine panels) | Game styles, sprites, fonts, colours |
| Tooling: `package.json` scripts / deps, `scripts/*.mjs` (deploy, Studio tables, Claude hooks), `.claude/settings.json`, `.claude/agents/` (review checklists), `.idea/deployment.xml` excludes, rollup / tsconfig, `tests/run.sh`, `tests/bootstrap.php` stubs, `tests/studio/studio.ts` helpers, `playwright.config.ts` | Game tests and specs, `snapshot()` fields for game data |
| Updated `*.d.ts` typings, `_ide_helper.php`, BGA framework workarounds | Rules, texts, options, stats, `gameinfos` |
| Generic sections of `CLAUDE.md`, the skills in `.claude/skills/` (better templates, new pitfalls, new recurring patterns) | The Project section, rules decisions, the game's plan |

Mixed changes: split them. The generic part (e.g. a new `Action` hook) goes to the base; the game's use of it stays in the game.

Doubtful? A change is base material if a second game would need the same change in the same file.

## 2. Ask first (always)

Finish and verify the change in the game. Then ask with `AskQuestion`, one question per change (or one for a closely related group):

> Also add *<one-line summary>* to bga-base? (files: `Actions/Action.php`, `UndoGameState.ts`; generic because …)

Options: "Yes, port it to bga-base" / "No, game only" / "Later (note it)". Never edit the base repo without a yes. On "Later", add it to a `## bga-base candidates` list at the end of the game's `CLAUDE.md` (date, summary, files) so it isn't lost.

## 3. Port it

1. Check the base is clean and current: `git -C /Users/jordijansen/work/bga/bga-base status --short` (ask before touching it if it has uncommitted changes).
2. Apply the change to the matching base files **by hand / with `Edit`**, not by copying whole files: the game's copy may contain game-specific code. Rename back: game namespace → `mygamejj`, TS types → `MyGame...`, CSS prefix → `mg-`, game names in comments → generic wording. Leave out game-specific parts (comments mentioning cards, game constants, game args).
3. Keep the base generic: no new dependencies on game classes; extension points (empty hooks, `getFreeActionArgs`-style methods) instead of game logic.
4. Update the docs in the base when behaviour or conventions change: generic sections of `CLAUDE.md`, the affected skill(s), `README.md`.
5. Verify in the base:
   ```bash
   cd /Users/jordijansen/work/bga/bga-base
   npm run check
   npm run deploy   # the base is the Studio project mygamejj: check the change runs there
   grep -rnE '<game name>|<GameType>|<prefix>-' --exclude-dir=node_modules --exclude-dir=.git . # no game names leaked
   ```
6. Commit in the base (`git -C /Users/jordijansen/work/bga/bga-base ...`) as its own commit, with a message naming the source game (`Engine: fix undo of skipped actions (from Shallow Sea)`); commit the game's side separately in the game repo. Ask before pushing the base.
7. Tell the user which other games are affected (games are siblings in `/Users/jordijansen/work/bga/`; a quick `grep` for the same code shows which still have the old version). Don't change other games unless asked.

## 4. The other direction

To pull base improvements into a game: compare the game's engine files with the base (`diff` after replacing the placeholders in a temp copy), apply the relevant hunks, rebuild and test the game, and update the "Started from bga-base commit" line in the game's `CLAUDE.md`.
