# bga-base
BGA boilerplate for BGA game development (with Agentic Coding), extracted from Shallow Sea and Roll Player.

It contains the generic parts only:
- an action stack / undo engine (`modules/php/Actions`, `Commands`, `States`), with free actions, confirm step and zombie support
- a placeholder game flow (`States/Game`: `PlayerTurnStart` → `PlayerTurnNext` → `FinalScoring`)
- a TypeScript + SCSS frontend (rollup / sass) with the engine client states, notifications, tooltips, zoom, jump-to and score sheet
- local PHP tests (`tests/run.sh`) and Playwright specs for BGA Studio (`tests/studio`)
- `CLAUDE.md` describing the architecture and conventions for the coding agent
- Claude Code skills (`.claude/skills/`) for the repeating patterns: `bga-init-project`, `bga-add-game-items`, `bga-add-state`, `bga-add-action`, `bga-add-command`, `bga-add-free-action`, `bga-add-option-stat`, `bga-debug-and-test`, `bga-port-to-base`, and the process skills `bga-plan-from-rulebook`, `bga-assets`, `bga-release-checklist`, `bga-bug-report`
- read-only review subagents (`.claude/agents/`): `bga-code-reviewer` (diff against the engine rules: Commands, undo, zombie, i18n, private data) and `bga-rules-reviewer` (code against `misc/rulebook.md`)
- a rule in `CLAUDE.md` that makes Claude Code ask, for every generic change made while implementing a game, whether it should also go into bga-base (never changed without confirmation)

## Starting a new game

With Claude Code: copy the repository and ask it to initialise the project (skill `bga-init-project`). By hand:

1. Copy this repository into the new BGA Studio project folder (keep the Studio-generated `img/` and metadata).
2. Replace the placeholders (`mygamejj` = BGA game name, `MyGame` = TS type prefix, `mg-` = CSS prefix, `My Game` = display name); `.claude/` stays generic:
   ```bash
   NAME=newgame TYPE=NewGame PREFIX=ng DISPLAY="New Game"
   grep -rlE 'mygamejj|MyGame|mg-|My Game' --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=img --exclude-dir=.claude . \
     | xargs sed -i '' -e "s/mygamejj/$NAME/g" -e "s/MyGame/$TYPE/g" -e "s/mg-/$PREFIX-/g" -e "s/My Game/$DISPLAY/g"
   rm -f mygamejj.css
   ```
3. Fill in `gameinfos.jsonc` (publisher, BGG ids, players, colours) and the Project section of `CLAUDE.md`.
4. `npm install --include=dev && composer install && npm run check` (build, type-check, PHPStan, PHP tests)
5. Deploy to Studio: `npm run deploy` (first time: `node scripts/deploy.mjs --all --prune`, which also removes the Studio template files). IntelliJ users get the deployment mapping from `.idea/deployment.xml` (needs an IDE-level SFTP server named `bga`). Auto-upload is off in the base and turned on by the init after the rename: **don't open a fresh clone in IntelliJ with auto-upload on before the rename**, or it uploads into the base's Studio project.

## Deploy

`npm run deploy` builds and uploads the changed files to Studio over SFTP (`scripts/deploy.mjs`, SSH key `~/.ssh/boardgamearena`; see the Deploy section of `CLAUDE.md` for options and overrides). `npm run deploy:watch` uploads on every change.

## Testing on Studio

`npm run studio:login` (once, log in by hand), then `npm run deploy` and `npm run studio:run`: creates a fresh table, runs the specs (smoke + generic engine: undo, restart, reload, confirm, zombie to the end) and Express STOPs the table. PHP exceptions show up in the test output with the game's stack frames.

## Claude Code

`.claude/settings.json` allows the routine commands (build, deploy, tests, Studio tables) without prompts and adds hooks (`scripts/claude-hook.mjs`): generated files can't be edited, and every edited TS / SCSS / PHP / JSONC file is checked right away (PHP edits also run PHPStan, `phpstan.neon`, with the BGA framework stubs from `_ide_helper.php`).

bga-base itself is deployed as the Studio project `mygamejj`, so the base can be tested as a (placeholder) game.
