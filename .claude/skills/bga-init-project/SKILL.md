---
name: bga-init-project
description: Turn this bga-base copy into a new BGA game project. Use when starting a new game from the base (replacing the mygamejj / MyGame / mg- placeholders, filling in gameinfos, CLAUDE.md and the rules summary, first build).
---

# Init a new BGA project from bga-base

Ask the user for anything below that you can't find out yourself (BGG page, rulebook PDF in the project, Studio project name).

## 1. Collect the names

| Placeholder | Meaning | Example |
|---|---|---|
| `mygamejj` | BGA Studio game name (lowercase, = folder on Studio, PHP namespace `Bga\Games\<name>`, CSS file `<name>.css`, URL `/1/<name>`) | `shallowsea` |
| `MyGame` | TypeScript type prefix (`MyGamePlayer`, `MyGameGamedatas`) | `ShallowSea` |
| `mg-` | DOM id / CSS class prefix (2-3 letters of the game) | `ss-` |
| `My Game` | Display name | `Shallow Sea` |

## 2. Replace the placeholders

Run from the project root (macOS `sed -i ''`). Order matters: `mygamejj` before the prefix.

```bash
NAME=shallowsea TYPE=ShallowSea PREFIX=ss DISPLAY="Shallow Sea"
FILES=$(grep -rlE 'mygamejj|MyGame|mg-|My Game' --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=img --exclude-dir=.claude .)
sed -i '' -e "s/mygamejj/$NAME/g" -e "s/MyGame/$TYPE/g" -e "s/mg-/$PREFIX-/g" -e "s/My Game/$DISPLAY/g" $FILES
rm -f mygamejj.css
grep -rnE 'mygamejj|MyGame|mg-|My Game' --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.claude . # must print nothing
```

Then turn on IntelliJ auto-upload for the game (bga-base ships it off, so a fresh clone can't upload into the base's own Studio project `/mygamejj/`). Check the mapping now says `/<game>/`, then:

```bash
grep -q "deploy=\"/$NAME/\"" .idea/deployment.xml && sed -i '' \
  's#<component name="PublishConfigData" serverName="bga"#<component name="PublishConfigData" autoUpload="Always" serverName="bga" autoUploadExternalChanges="true"#' \
  .idea/deployment.xml && grep -c 'autoUpload="Always"' .idea/deployment.xml   # must print 1
```

Tell the user to reopen the project in IntelliJ (or reload it from disk), so the IDE picks up the new mapping and doesn't keep uploading to `/mygamejj/`.

Don't change `jj-` (shared engine prefix), the `Bga\GameFramework` names or `.claude/` (the skills use `<game>` / `<Type>` / `<prefix>-` and stay generic).

## 3. Fill in the metadata

- `gameinfos.jsonc`: `publisher`, `publisher_website`, `publisher_bgg_id`, `bgg_id`, `players`, `estimated_duration`, `player_colors` (one per max player, hex without `#`), `tie_breaker_description` (or `""`), `favorite_colors_support`, `solo_mode_ranked`, `game_interface_width.min`.
- `gameoptions.jsonc` / `stats.jsonc`: keep Live scoring and `turns`, add the game's own later (skill `bga-add-option-stat`).
- `package.json`: the `name` is already replaced.

## 4. Rules and docs

- Rulebook: extract and summarise it with skill `bga-plan-from-rulebook` (`misc/rulebook-raw.txt`, page images in `misc/previews/`, structured `misc/rulebook.md`, rulings on open rules questions with question / answer / source in `misc/SpecialRulings.md`).
- Update the **Project** section of `CLAUDE.md`: game, publisher, player count, scope (base game / expansions), and where the rules are. Replace the "This project starts from bga-base" bullet with the game's own notes as soon as there are any.
- In the **Game repo or bga-base?** section of `CLAUDE.md`, replace `<commit>` with the base commit the game starts from: `git -C /Users/jordijansen/work/bga/bga-base log -1 --format='%h %s'` (if the base has uncommitted changes, say so and write "uncommitted, <date>"). Keep the section: it makes later sessions ask before porting generic changes to the base (skill `bga-port-to-base`).
- `img/` is git-ignored but synced to Studio: keep the Studio metadata images there.

## 5. First build and check

```bash
npm install --include=dev
composer install   # PHPStan
npm run check      # build, tsc --noEmit, PHPStan, PHP tests
```

All must pass. Then deploy: the first time with `node scripts/deploy.mjs --dry-run --all --prune` (check the list: `--prune` removes the Studio template files such as `modules/php/States/PlayerTurn.php` and `src-disabled/`; ask the user before running it for real), then `node scripts/deploy.mjs --all --prune`; afterwards `npm run deploy`. The renamed `.idea/deployment.xml` maps the project to `/<game>/` for IntelliJ users. Ask the user to reload the game information in the Studio control panel, then `npm run studio:login` (once per game: the user logs in by hand), `npm run studio:run` (creates a table, runs the smoke and engine specs on the placeholder `ExampleAction` game, stops the table): all must pass. `npm run studio:login` + `STUDIO_TABLE=<id> npm run studio:test` runs the smoke spec.

Then commit the init as one commit (`Init <Game> from bga-base <commit>`): the renamed files, `gameinfos.jsonc`, `CLAUDE.md`, the rebuilt `modules/js/Game.js` and `<game>.css`. Ask before the first push to the game's GitHub repo.

## 6. Plan the game

Follow skill `bga-plan-from-rulebook` (rulebook extraction, `misc/rulebook.md`, open questions, plan). Art: skill `bga-assets`. Make a plan in `CLAUDE.md` (phases with `[ ]` / `[x]` status): components (skill `bga-add-game-items`), setup, game flow states (`bga-add-state`), actions and commands per turn step (`bga-add-action`, `bga-add-command`), free actions (`bga-add-free-action`), scoring + score sheet, options / stats (`bga-add-option-stat`), debug helpers and tests (`bga-debug-and-test`), zombie moves. End each phase with the `bga-code-reviewer` and `bga-rules-reviewer` subagents.
