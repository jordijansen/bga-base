# CLAUDE.md

This file gives Claude Code (claude.ai/code) guidance for working with code in this repository.

## Project

This is a Board Game Arena (BGA) Studio version of **My Game** (<publisher>, <n> players). The PHP backend runs on BGA's servers under `Bga\GameFramework`. The frontend is TypeScript, bundled into one ES module that BGA loads.

- This project starts from the `bga-base` framework: a generic action / undo engine, placeholder game flow and build setup. Replace the `mygamejj` / `MyGame` / `mg-` placeholders first (see `README.md`), then fill in this file (project, rules, architecture) as the game takes shape. (bga-base itself is the Studio project `mygamejj`, used to run the base as a sample game.)
- Rules summary: `misc/rulebook.md` (raw extraction: `misc/rulebook-raw.txt`, page previews: `misc/previews/`).
- **Special rulings: `misc/SpecialRulings.md`**. Every rule question the rulebook leaves open, with the answer and its source (Developer / Publisher / BGG). The code follows them; they win over `misc/rulebook.md`. Record each new ruling there (next `R<n>`), and reference it in code comments / tests where it matters (`// SpecialRulings R3`). Format: skill `bga-plan-from-rulebook`.
- `misc/` is not deployed (rules summaries, sprite indexes, build tools). `img/` is git-ignored (`/img/*` in `.gitignore`), but deployed to Studio like every other project file (see Deploy).

## Git and commits

- **Commit every finished unit of work yourself**: a plan step (or a verified part of it), a feature, a bug fix, a refactor, a docs / skills change. "Finished" = `npm run check` passes and the `bga-code-reviewer` has no blocking findings (for docs-only changes: proofread). Never end a session with finished work left uncommitted; if a step is half done, say so and leave it uncommitted, or commit a stable part that passes the checks.
- **One logical change per commit.** Don't mix unrelated changes (e.g. a feature and an unrelated fix, or game code and a bga-base port): stage by path (`git add <files>`), or `git add -p` for files with both. Check `git status` for new files that belong to the change (untracked files are easy to forget).
- **Generated files go with their source**: `modules/js/Game.js` and `mygamejj.css` are tracked; rebuild (`npm run build`) and commit them in the same commit as the `src/ts` / `src/scss` change.
- **Message**: a short imperative subject (≤ 72 chars, e.g. `Market: buy and discard actions`, `Fix undo of skipped actions`), a blank line, then a bullet list of what changed and why (decisions, new debug helpers). Reference the plan step (`P3`), rulings (`SpecialRulings R4`) and bug ids (`#261183`) where relevant.
- **Never commit** secrets or local state (`~/.bga-*`, `auth.json`, `.claude/settings.local.json`), `node_modules/`, `vendor/`, `img/` (git-ignored, deployed separately).
- **Push** only when the user asks or approves (`git push` always asks). Don't amend or rewrite commits that are already pushed; don't force-push.
- **bga-base ports** are committed separately in the bga-base repo (skill `bga-port-to-base`), never in the game's commit.

## Game repo or bga-base?

This game is built on **bga-base** (`/Users/jordijansen/work/bga/bga-base`, the shared framework every new BGA game starts from). Started from bga-base commit: `<commit>`.

- **For every change, ask whether it belongs in this game only or also in bga-base.** Candidates for the base are generic: engine fixes (Actions, Commands, the `PlayerPerformAction*` / `PerformActions*` states, `UndoGameState`, `ReflectionUtils`), helpers that any game could use, build / test tooling, `_Base.scss` styles, typings updates, BGA framework workarounds, and improvements to the skills or this file's generic sections. Game rules, components, texts and assets are never base material.
- **Never change bga-base without asking first.** When a change looks generic, finish it in the game, then ask the user (with `AskQuestion`): "Also add <change> to bga-base?", naming the files and why it's generic. Only port it after a yes; follow skill `bga-port-to-base`.
- Bug fixes in engine files are the most important to flag: the same bug is in the base and in every other game built on it.
- When working **in the bga-base repo itself**, this section doesn't apply: change the base directly.

## Build

```bash
npm run build        # build:ts (rollup) + build:scss (sass)
npm run build:ts     # src/ts/Game.ts -> modules/js/Game.js
npm run build:scss   # src/scss/Game.scss -> mygamejj.css
npm run watch:ts     # rollup watch mode
npm run watch:scss   # sass watch mode
```

- `modules/js/Game.js` and `mygamejj.css` are **generated files**. Never edit them by hand. Edit `src/ts` / `src/scss` and rebuild.

## Claude Code setup (`.claude/settings.json`)

- **Hooks** (`scripts/claude-hook.mjs`): editing `modules/js/Game.js` or `mygamejj.css` is blocked. After every edit the file is checked: `src/ts` → `build:ts` (TypeScript errors), `src/scss` → `build:scss`, PHP → `php -l` and, for `modules/php`, PHPStan on the whole PHP code (about 2 s, so broken callers of a changed method are caught too), `*.jsonc` → syntax. A failing check is reported back: fix it before continuing.
- **Permissions**: build, `npm run check` / `phpstan`, `composer install`, deploy (changed files), local tests, type-check, Studio specs / tables, read-only git and the BGA docs run without asking. `deploy --prune` and `git push` always ask. `~/.ssh` and the Studio session file can't be read.
- Personal overrides go into `.claude/settings.local.json` (not committed).

## Deploy (to BGA Studio)

```bash
npm run deploy                         # build, then upload the files changed since the last deploy
npm run deploy:watch                   # upload on every change (run watch:ts / watch:scss next to it)
node scripts/deploy.mjs --dry-run      # show what would be uploaded / deleted
node scripts/deploy.mjs --all          # upload everything again
node scripts/deploy.mjs --prune        # also delete remote files that don't exist locally
```

- `scripts/deploy.mjs` uses the system `sftp` (Studio has no rsync) with the SSH key `~/.ssh/boardgamearena`, to `<user>@1.studio.boardgamearena.com:2022`, folder = `package.json` `name`. Override with `~/.bga-studio.json` (`{"user", "host", "port", "key"}`) or `BGA_SFTP_USER` / `BGA_SFTP_HOST` / `BGA_SFTP_PORT` / `BGA_SFTP_KEY` / `BGA_GAME`.
- It keeps a sha1 manifest of what it uploaded in `~/.bga-deploy/<game>.json` (outside the project) and deletes remote files it uploaded before that no longer exist locally. Not uploaded: `node_modules`, `vendor`, `.git`, `.idea`, `.claude`, `misc`, `scripts`, `composer.json` / `composer.lock` / `phpstan.neon`, `_ide_helper.php` and `bga-framework.d.ts` (Studio manages those two, read-only).
- Deploy after every change that should be checked on Studio, before running the Studio specs.
- IntelliJ alternative: `.idea/deployment.xml` (committed) maps the project to `/mygamejj/` on the IDE-level SFTP server named **`bga`** (Settings → Build, Execution, Deployment → Deployment; set it up once per IDE with the key above) Use either IntelliJ or the script; both upload the same files. **In bga-base itself auto-upload is off** (otherwise a fresh clone opened in IntelliJ before the rename uploads into the base's Studio project `/mygamejj/`); the init skill turns it on after the rename. After changing the mapping, reload the project in IntelliJ: the IDE keeps the old mapping until then.
- The shell may have `NODE_ENV=production`: install with `npm install --include=dev`. PHP dev tools: `composer install` (PHPStan into `vendor/`, git-ignored).
- **`npm run check`** runs every local check: build, `tsc --noEmit`, PHPStan, PHP tests. Run it before deploying and before calling something done.
- **PHPStan** (`npm run phpstan`, config `phpstan.neon`): level 5 on `modules/php`, analysed as PHP 8.4 (BGA's version, so the 8.4 syntax in `Choose1Action` / `Choose2Action` is checked too, whatever the local PHP), with the BGA framework stubs from `_ide_helper.php`. It catches wrong method / property names, argument types, missing `use` imports and undefined variables before Studio does. Fix the code rather than ignoring errors; when a framework member is missing from the stubs (e.g. `bSelectGlobalsForUpdate`), add a narrow `ignoreErrors` entry with a comment.
- Local tests: `sh tests/run.sh` runs every `tests/*Test.php`. They cover rule logic that doesn't touch the database (pure `Objects/*Rules` classes, `Utils/*`); `tests/bootstrap.php` stubs the framework parts they need and provides `check($name, $actual, $expected)`. Add tests for new rule logic there. Managers, actions and gameplay can only be tested on BGA Studio. To check TS, use `npx tsc --noEmit` or run the build.
- **PHP language level is 8.4** (BGA's version), whatever the local PHP (8.4 or newer, e.g. Homebrew's `php`): PHPStan (`phpVersion: 80400`) rejects newer syntax such as 8.5's pipe operator `|>`, which a newer local `php -l` would accept; IntelliJ uses 8.4 (`.idea/php.xml`, committed); Composer resolves for 8.4 (`config.platform.php`). Don't use syntax or functions newer than 8.4. With a local PHP older than 8.4, `tests/run.sh` and the hook strip typed class constants (`const int X`) and skip `php -l` on 8.4 syntax (`new X()->method()`).
- Debug helpers live in `modules/php/Traits/DebugTrait.php` as `debug_*` methods, called from the BGA Studio chat or debug panel: `debug_finalScoring()`, `debug_playZombieMoves(moves)` (plays N zombie moves, or until the game ends; used by the engine spec). Add one for every situation that is hard to reach.
- Studio browser tests (Playwright, `tests/studio/`): `npm run studio:login` once (a visible browser: log in by hand, then Resume in the Playwright Inspector), then `npm run deploy` and **`npm run studio:run`**: creates and Express starts a fresh table (lobby defaults for options and player count), runs every spec on it and **always Express STOPs the table afterwards** (in-game menu top right → Express STOP), so no test tables stay open. Extra args go to Playwright (`npm run studio:run -- tests/studio/engine.spec.ts`). For manual work: `npm run studio:table` (create + start, saves the id), `npm run studio:test` (uses the saved table; `STUDIO_TABLE=<table id>` overrides it), `node scripts/studio-table.mjs info|start|stop <table>`; stop every table you create when done.
- **Studio specs are slow (about 15-45 s each): only write them for critical paths** (the engine spec covers undo / restart / reload / confirm / zombie / end of game; add a spec per game only for its critical turn flows and scoring). Rules go into local PHP tests. To reach a situation quickly, use debug helpers and Studio's debug buttons under the game: **Save 1-3 / Load 1-3** checkpoints (`saveCheckpoint` / `loadCheckpoint` in `studio.ts`) to set up once and return between tests, the express-switch links next to the player names (`&testuser=<id>`, `asActivePlayer`) to act as another player, "Play until the current player is active again".
- **Server errors**: `studio.ts` reads every action response; a PHP exception (`{"status":"0","exception","error","stack"}`) is reported as `[server] <action>: <exception>: <message>` with the game's own stack frames. `perform` / `performInput` / `debug` throw it (instead of an empty rejection), and `openTable`'s `errors` list includes it, so `expectNoGameErrors` fails on unexpected PHP errors too. Read that message first when a spec fails.
- `takeOneStep(game)` in `studio.ts` is the **only game-specific part of the engine spec**: one undoable choice in the current action. Add a branch for the game's first turn step(s) when replacing `ExampleAction`. `BGA_AUTH=<auth.json>` reuses the saved session of another game's project (same Studio account), so a new game needs no new login. Creating tables needs no confirmation (they are throwaway test tables), but reload the game information in the Studio control panel after changing `gameinfos` / options / stats (ask the user to do that). The session expires after a while: when specs land on the login page, log in again. The session, results and screenshots live in `~/.bga-mygamejj-playwright/` (outside the project, because every project file is synced to Studio); no password is stored. Type-check the specs with `npx tsc --noEmit --ignoreConfig --module es2022 --moduleResolution bundler --target es2022 --skipLibCheck --types node tests/studio/*.ts playwright.config.ts` (the root tsconfig only covers `src/ts`). How Studio works for the helpers (`tests/studio/studio.ts`):
  - `/1/mygamejj?table=<id>` redirects to `/tableview`, which shows the game in a frame: `window.gameui` lives in that frame, so the helpers work on the game Frame (`gameFrame`).
  - `&testuser=<player id>` opens the table as that test player; `asActivePlayer` switches to whoever is active.
  - Debug functions run as the debug panel does: `bga.actions.performAction('debug_<name>', args, {checkAction: false, lock: false})` (`debug(game, name, args)`).
  - New table: lobby `/lobby?game=<game id>` → Create, then "Express start" on `/table?table=<id>&nr=true` (the plain `/table?table=<id>` redirects to the new lobby, without that button). Express start only fills the seats set before it starts.
  - Ignored console errors (not from the game): "Uncaught null" (the browser's ResizeObserver loop warning, re-raised by Studio's `window.onerror` with a null error) and blocked sounds (`--autoplay-policy=no-user-gesture-required` is set in `playwright.config.ts`).
  - Express STOP: on the game frame `#ingame_menu_wheel` → `#ingame_menu_expresstop` (no confirmation dialog; the page goes to `/table?table=<id>`). Save / Load: the `a.bga-button` "Save 1" / "Load 1" links in the table view (Load reloads the game).
  - Specs skip without a table (`STUDIO_TABLE` or a saved `npm run studio:table`); specs that change the table say so in their header. `smoke.spec.ts` is read-only (loads as every player, a reload keeps the state and prompt). `engine.spec.ts` changes the table and plays it to the end: Undo / Restart / reload / Confirm; the free actions panel, a free action + Undo, a hand-over to another player and back (`ChangeActivePlayerAction` / state 79); then zombie moves to the score sheet. When replacing the placeholder examples, keep the free-action / hand-over test working with the game's own free action, or drop that test if the game has none.

## Backend architecture (`modules/php`, namespace `Bga\Games\mygamejj`)

- **`Game.php`**: the main `Table` class, a singleton reachable everywhere as `Game::$instance`. It holds `commandManager`, `actionManager` and the component managers (ItemManagers / `PlayerCounter`s, created in the constructor). `getAllDatas()` builds the client gamedatas (`scores` is only set once the game has ended). Setup is in `Traits/SetupTrait.php`; scoring (`getScoreObject`, `updateLiveScoring`) and end checks (`isGameEnd`) are in `Traits/UtilsTrait.php`.
- **Scoring**: `getScoreObject()` returns per player one entry per scoring category plus `Total` and `Aux` (tiebreaker). The same keys are the lines of the client's `ScoreSheet`. `updateLiveScoring()` (called after every action and undo) sets the panel scores when the Live scoring option is on; `FinalScoring` sets the final scores and sends `finalScoring` for the score sheet.
- **`Constants.php`**: all constants live here: state IDs (`ST_*`), game option ids (`OPTION_*`), component types, locations (`LOCATION_*`), global keys. The FRAMEWORK section (states 79-89, engine globals, `RIVAL_ID`) is used by the action engine: don't change it. Values used only once are hardcoded instead.
- **States (`States/`)**: class-based `GameState`s. Generic action-engine states are `PerformActionsStart` (80, dispatches), `PerformActionsStartChangePlayer` (79, see `ChangeActivePlayerAction`), `PlayerPerformActionStart` (81, choose one of several actions), `PlayerPerformAction` (82, the pending action) and `PlayerPerformActionConfirm` (89). Game flow lives in `States/Game/`: setup → `PlayerTurnStart` (10, queues the turn's actions on a new stack, sets `STATE_AFTER_PLAYER_ACTIONS`, goes to `PerformActionsStart`) → engine → Confirm → `PlayerTurnNext` (20, end check, next player) → … → `FinalScoring` (90) → 99. `PlayerTurnStart` queues an `ExampleAction` as a placeholder (`Actions/Game/ExampleAction` + `Commands/Game/GainScoreCommand`: score 1-3 points, undoable, with a zombie move; the placeholder game ends after 3 turns per player), with two example free actions (`ExampleBonusAction`: once per turn +1 point; `ExampleHandOverAction`: the next player takes an `ExampleAction` mid-turn, then the turn comes back) and the globals `TURN_PLAYER_ID` (whose turn it is, so free actions are only offered on the own turn) and `EXAMPLE_BONUS_USED`. Replace them all with the game's own. Player actions are methods marked `#[PossibleAction]` (e.g. `actPerformAction(?object $input)`, which receives JSON input from the client).
- **Action stack (`Actions/`)**: each game step is an `Action` subclass. Actions are serialized through `ReflectionUtils` into the `action_log` table and grouped into per-player stacks (`ActionManager::startStack`/`getCurrentStackId`; `PRIORITY_STACK_ID` takes precedence). Key `Action` hooks:
  - `getActionDescription`/`getActionDescriptionArgs`, `getActionArgs` (sent to the client), `getPrivateActionArgs` (`_private` state args, e.g. a drawn card)
  - `isAutoResolve`, `canSkip`, `isDisabled`/`getDisabledReason`, `canBeUndone` (+ `confirmationWarning`), `allowsFreeActions`, `stateAfterAction`
  - `do($input)`, which must call `parent::do($input)` to complete the action and move on; `skip()`; `zombie()` (every required choice is random with `bga_rand`; optional steps are skipped)
  - A player choice should always issue at least one command (even one that changes nothing), so it can be undone. Random draws / rolls are not undoable (`canBeUndone() = false`, with a confirmation). `PlayerPerformActionConfirm` only skips the Confirm step when there is nothing to undo and no free action is usable.

  Game-specific actions go in `Actions/Game/`. Generic ones (`Choose1Action`, `Choose2Action`, `ChangeActivePlayerAction`, `DummyAction`) are in `Actions/`. You queue new actions with `GainActionsCommand`.
- **Another player acting mid-turn** (see `ExampleHandOverAction`): queue the other player's actions on **their** stacks and a `ChangeActivePlayerAction(turnPlayer, other)` on the turn player's stack; the other player's part ends with `ChangeActivePlayerAction(other, turnPlayer)` on a separate, older stack (the newest stack runs first; in one stack the switch-back would auto-resolve before the other player acts). Switching players is not undoable (the player confirms it); state 79 (`PerformActionsStartChangePlayer`) activates the new player.
- **Free actions** (`States/Traits/FreeActionsTrait`): "anytime" actions during the engine states. `getFreeActionArgs($playerId, $action)` returns their availability (merged into the state args); add `#[PossibleAction]` `act*` methods there that queue an action on a new stack; afterwards the turn continues where it was. The client shows them in `UndoGameState.initFreeActions`. Offer them only on the player's own turn (`TURN_PLAYER_ID`), and set "used" flags with a `SetGlobalVariableCommand` so Undo makes them available again (see the two examples).
- **Undo via commands (`Commands/`)**: every state mutation must go through `Game::$instance->commandManager->addCommand($playerId, new XCommand(...))`. A `BaseCommand` implements `do()` (mutate state and send a notification) and `undo()` (revert it, and notify too, so the client follows). Store the old values in public properties in the constructor, because commands are serialized into `command_log`. Undo points are `StoreUndoPointCommand` (one per step; `countUndoPoints` drives the Restart button). An action that can't be undone clears the player's command log. Commands for `Constants::RIVAL_ID` run directly and are not logged. Game-specific commands go in `Commands/Game/`.
- `Utils/ReflectionUtils.php` serializes and rehydrates Actions and Commands. That means constructor-promoted public properties must be JSON-serializable.
- **Rules objects (`Objects/`)**: keep pure rule logic (setup tables, scoring, placement rules) in database-free classes, so `tests/` can cover them.
- **Components**: prefer BGA's `ItemManager` (`$this->bga->itemManagerFactory->createItemManager(Item::class, locations: [...])`, call `initDb()` at the start of `setupNewGame`) with one item class per component type (static data and texts in the class, `jsonSerialize()` sends them to the client) and `PlayerCounter`s for resources.

## Frontend architecture (`src/ts`)

- `Game.ts` is the entry point. It registers client state handlers by state name (`this.bga.states.register('PlayerPerformAction', ...)`) and creates the managers and UI. `bgaFormatText` turns log args into icons / bold names (`card_name` in bold, translated).
- `libs.ts` loads BGA ESM libs (`bga-animations`, `bga-cards`, `bga-dice`, `bga-autofit`, `bga-jump-to`, `bga-zoom`, `bga-score-sheet`) with top-level `await importEsmLib`. Their typings are the root `*.d.ts` files. Shared game types (`MyGamePlayer`, `MyGameGamedatas`, `ScoreBreakdown`, `Action`) are in `src/ts/types.d.ts`.
- `Managers/`: `NotificationManager` (one `notif_<name>` async method per backend notification; the method name must match the notification name that PHP sends), `TooltipManager`. Add one bga-cards / bga-dice manager per component kind; never change the ids of bga-cards elements (bga-cards finds a card's sides by `<type>-<id>-front` / `-back`).
- `UI/`: `ScoreSheet` (bga-score-sheet at game end, one entry per `getScoreObject` category). Add the board, player areas, etc. here.
- `States/PlayerPerformAction.ts` sets up the UI according to `args.action.type`, which is the PHP short class name of the action. When you add a new PHP action that needs input, add a branch here. Input goes back through `bga.actions.performAction('actPerformAction', {input: JSON.stringify({...})})`. Register cleanup with `addExit`.
- `States/UndoGameState.ts` is the base of the engine states: Undo / Restart, and free actions. `addActionButton` keeps the order primary buttons → secondary → Skip (`jj-skip-button`) → free actions (`jj-free-action`) → undo (`jj-undo-button`). With 2 or more free actions they go into the `#jj-free-actions` panel under the status bar behind one "Free actions (n)" toggle (always collapsed at first).

## Conventions

- DOM ids and CSS classes use the `mg-` prefix (generic engine elements use `jj-`). Images are `img/mg-<component>.png` (transparent) or `.jpg`.
- Gameplay areas that need distinction use BGA's `whiteblock` class (10px padding, so inner content is 720px of the 740px game width).
- Keep comments and variables to a minimum; hardcode values unless a variable makes sense.
- PHP: always import classes with `use` at the top of the file and refer to them by their short name; never write full (`\Bga\Games\mygamejj\...`) or partly qualified class names inline. Avoid generic class / method names (BGA's security filter blocks some, e.g. a class `Hooks` with `reduce`).
- Tooltips share the `.mg-tooltip` style in `_Base.scss`.
- Selection styling always uses the `selectable` / `selected` / `unselectable` mixins of `_Base.scss`; bga-cards stocks get them through the `.bga-cards_*` classes, custom selectable elements `@include` them. Every game component (card, tile, token) `@include Base.component();` by default: a drop shadow (`Base.$component-shadow`, follows the sprite's alpha) plus `hover-effect`. An element with its own `filter` repeats the shadow in it (`filter: grayscale(1) Base.$component-shadow`).
- Deck counts always use the built-in counter of a bga-cards `Deck` stock, never a custom badge or "(n)" label. Face-down piles go through `Managers/PileManager` (`game.pileManager.createDeck(element, kind, count, widthPx, heightPx)`; back art per kind in SCSS). The official bga-cards sizes decks and cards from the manager's `cardWidth` / `cardHeight` in px: pass the pile's real px size, never stretch a deck with CSS width / height.
- Sprite sheets in SCSS use the `getBackgroundPosition($index, $cols, $rows)` mixin from `_Base.scss` (1-based index; it also sets `background-size`).
- Components are always shown in bga-cards / bga-dice stocks when possible (also in pickers), and chosen with the stock's `setSelectionMode` instead of buttons. **Pick things where they are**: a component already on the table is selected in its own stock, never as a copy in a separate picker; a picker panel is only for things not visible on the table.
- Components in logs: send the name as `card_name` (in `i18n`); `Game.bgaFormatText` translates it and shows it in bold.
- Translation: PHP texts with `clienttranslate()`, TS labels with `_()`.

## Config files (BGA-standard)

`gameinfos.jsonc` (metadata: name, publisher, BGG ids, players, colours, tie breaker description), `gameoptions.jsonc` (100 Live scoring; option ids mirrored in `Constants::OPTION_*`), `gamepreferences.jsonc` (102 Background, 103 Display quality, 104 Animation duration (read by `Game.getAnimationDuration`), 105 Confirmation dialogs (`Game.wrapInConfirm`), 107 Auto confirm), `stats.jsonc` (player `turns`; init every stat in `setupNewGame`), `dbmodel.sql` (`command_log` and `action_log` for the engine; ItemManager tables are created by `initDb()`, not here).

## Skills (`.claude/skills/`)

Step-by-step recipes with templates for the repeating patterns. Use them instead of improvising:

| Skill | When |
|---|---|
| `bga-init-project` | Starting a new game from this base: replace placeholders, metadata, rules summary, first build |
| `bga-add-game-items` | New components (ItemManager table + item classes), counters, custom tables, client bga-cards manager / stocks / sprites |
| `bga-add-state` | New game-flow state (GAME, turn through the engine, ACTIVE_PLAYER, MULTIPLE_ACTIVE_PLAYER, PRIVATE) + client handler |
| `bga-add-action` | New turn step (Action) with validation, zombie and its UI in `PlayerPerformAction.ts` |
| `bga-add-command` | New undoable state change (Command) with notification and client handler |
| `bga-add-free-action` | "Anytime" actions during the player's turn |
| `bga-add-option-stat` | Game options, user preferences, statistics |
| `bga-debug-and-test` | `debug_*` helpers, local PHP tests, Playwright Studio specs, the done checklist |
| `bga-port-to-base` | A change in a game looks generic: decide game vs. base, ask the user, port it to bga-base (or pull base updates into a game) |
| `bga-plan-from-rulebook` | After init (or for an expansion): rulebook PDF → `misc/rulebook-raw.txt` + page images → `misc/rulebook.md` → open questions to the user → rulings in `misc/SpecialRulings.md` → phased `## Plan` with acceptance criteria in this file |
| `bga-assets` | Game art: print files → sprite sheets in `img/` (≤ 4 MB each, ≤ 15 MB total), WebP / JPEG / palette PNG, `misc/sprites.json`, SCSS sprite positions |
| `bga-release-checklist` | Feature complete: BGA's pre-release checklist as `misc/studio-checklist.md`, reviewers, Dry run build, requesting ALPHA / BETA |
| `bga-bug-report` | A reported bug: triage, reproduce (debug helpers, checkpoints, server error), fix safely for running tables, regression test, bga-base check, reply draft |

## Review subagents (`.claude/agents/`)

Read-only reviewers that return findings; the main conversation fixes them (or asks the user).

| Agent | When |
|---|---|
| `bga-code-reviewer` | After implementing an action, command, state or feature, before calling it done: checks the diff against the engine rules (Commands for every change, undo, zombie, i18n, private data, notification handlers, conventions) and runs `npm run check`; flags bga-base candidates |
| `bga-rules-reviewer` | After a phase / action / scoring rule, and before a release: compares the code with `misc/rulebook.md` and `misc/SpecialRulings.md` and reports wrong, missing, unclear and untested rules |

Run `bga-code-reviewer` at the end of every feature (step 6 below). Record the user's answers to "unclear" rules as rulings in `misc/SpecialRulings.md`.

## Adding a new game mechanic (typical flow)

1. Add a Command in `Commands/Game/` with `do`/`undo` and a notification (store the old state in the constructor and notify in both directions, so undo updates the client too). Skill `bga-add-command`.
2. Add an Action in `Actions/Game/` that validates input in `do()`, issues the commands, then calls `parent::do($input)`. Pure rules go into an `Objects/*Rules` class with a test in `tests/`. Skill `bga-add-action`.
3. Handle the notification in `NotificationManager.ts`. If the action needs player input, add its UI in `States/PlayerPerformAction.ts`.
4. Add a zombie move, stats if relevant, and a `debug_*` helper if the situation is hard to reach. Skills `bga-add-option-stat`, `bga-debug-and-test`.
5. Run `npm run check` (build, type-check, PHPStan, PHP tests).
6. Review with the `bga-code-reviewer` subagent (and `bga-rules-reviewer` for rule-heavy changes); fix the blocking findings.
7. Commit it (see Git and commits), and mark the plan step in `## Plan`.
