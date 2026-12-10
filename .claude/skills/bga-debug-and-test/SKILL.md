---
name: bga-debug-and-test
description: Add a debug_* helper (DebugTrait, callable from the BGA Studio debug panel), a local PHP rules test (tests/*Test.php) or a Playwright Studio spec (tests/studio). Use after adding rules, to reach hard-to-reach situations, and before calling a feature done.
---

# Debug helpers and tests

Three levels, from fast to slow:

1. **Local PHP tests** (`sh tests/run.sh`): pure rule logic, no database. Run after every rules change.
2. **Debug helpers** (`debug_*` in `Traits/DebugTrait.php`): set up a situation on a Studio table in one click.
3. **Studio specs** (Playwright, `tests/studio/`): click through the real game on Studio (undo, reload, zombie).

## A. Local PHP test

Only database-free code is testable: put rules into pure classes in `Objects/` (static methods or plain objects built from arrays / item objects), and keep the DB access in managers / actions.

```php
<?php

/** Placement rules (Objects/PlacementRules.php). */

require __DIR__ . '/bootstrap.php';

use Bga\Games\<game>\Objects\PlacementRules;

check('an empty board allows every space', count(PlacementRules::legalSpaces([])), 12);
check('an occupied space is not legal', in_array(3, PlacementRules::legalSpaces([3 => 'red']), true), false);
```

- File name must end in `Test.php` (`tests/PlacementRulesTest.php`); `tests/run.sh` runs all of them and fails if any `check` fails.
- `check($name, $actual, $expected)` compares with `===` (mind int vs string).
- Build items without the DB: `$card = new CardAnimal01(); $card->id = 1; $card->location = 'hand'; ...` (constructors aren't called by ItemManager either). Add helper factories to `tests/bootstrap.php` once several tests need them.
- Framework classes the tested code uses must be stubbed in `bootstrap.php` (the ItemManager attributes are). If a class needs `Game::$instance`, the logic is in the wrong place: move it into a pure function that takes the data as parameters.
- Good tests to have: scoring per category (with the rulebook's examples), setup numbers per player count / option, data checks (count per type, every `typeArg` resolves to a class, sprite indexes in range), edge cases of legal moves.
- Local PHP is 8.4 or newer; write code for the 8.4 language level (BGA's version; PHPStan enforces it). With an older local PHP, `tests/run.sh` strips typed class constants, but 8.4 syntax (`new X()->method()`) won't parse.

## B. Debug helper

```php
/** Gives a player a card by typeArg (from anywhere), to test its effect. Reload afterwards. */
function debug_giveCard(int $typeArg, int $playerId = 0)
{
    $playerId = $playerId ?: (int)$this->getCurrentPlayerId();
    $card = $this->cards->getItemsByFieldName('typeArg', [$typeArg])->getArrayCopy()[0] ?? null;
    if (!$card) {
        throw new UserException("Unknown card $typeArg");
    }
    $this->cards->moveItem($card, [Constants::LOCATION_HAND, (string)$playerId]);
    $this->notify->all('cardMoved', '', ['card' => $this->cards->getItemById($card->id)]);
    $this->updateLiveScoring();
}
```

- Only public methods named `debug_*` can be called; they appear in the Studio debug panel and can be typed in the chat (`debug_giveCard(12)`). Parameters are typed scalars with defaults; `0` = "the current player".
- Debug helpers write directly (no Commands) and should clear the undo log if they run mid-turn: `$this->commandManager->clearCommandsForPlayer($playerId);`.
- Notify the client (the same notifications the game uses) or say "Reload afterwards" in the doc comment.
- Jump to a state: `$this->gamestate->jumpToState(Constants::ST_FINAL_SCORING);` (see `debug_finalScoring`). To reach a later point legally, play zombie moves until a condition holds: `$this->bga->debug->playUntil(fn(int $count) => <condition>);` (see `_ide_helper.php`).
- Typical helpers: give a component / resource, put the game at the last round, fill the board, empty a deck (reshuffle), set a specific market, jump to scoring.
- List every helper in the Build section of `CLAUDE.md`.

## C. Studio spec (Playwright)

**Only write Studio specs for critical paths**: each one takes 15-45 s on Studio. The generic `engine.spec.ts` already covers Undo / Restart / reload / Confirm / zombie to the end; per game add specs only for the critical turn flows and the final scoring. Rules and edge cases belong in local PHP tests (A).

Setup once: `npm run studio:login`. Then `npm run deploy` → `npm run studio:run` (fresh table, all specs, then **Express STOP**: no test table stays open; `npm run studio:run -- tests/studio/<file>.spec.ts` for one file). When creating tables by hand (`npm run studio:table`), stop them afterwards: `node scripts/studio-table.mjs stop <table>`.

Helpers in `tests/studio/studio.ts`: `openTable`, `reload`, `readState`, `stateArgs`, `perform`, `performInput`, `debug`, `asActivePlayer` (express switch to the active player), `saveCheckpoint` / `loadCheckpoint` (Studio's Save 1-3 / Load 1-3 buttons: set a situation up once, return to it between tests), `takeOneStep` (game-specific: one undoable choice, used by the engine spec), `expectAction`, `snapshot`, `expectNoGameErrors`.

**Server errors**: a PHP exception during `perform` / `performInput` / `debug` throws `[server] <action>: <exception>: <message>` with the game's stack frames, and `expectNoGameErrors` fails on them. Start debugging from that message (file and line in the game's code).

```ts
import {expect, test} from '@playwright/test';
import {expectAction, expectNoGameErrors, openTable, perform, performInput, snapshot, stateArgs, tableId, asActivePlayer} from './studio';

/** Undo: taking a card and undoing leaves the table as it was. Changes the table: run it on a test table. */
test('take a card, then undo', async ({page}) => {
    const table = tableId();
    let {game, errors} = await openTable(page, table);
    game = await asActivePlayer(page, table, game);
    await expectAction(game, 'TakeCardAction');
    const before = await snapshot(page);

    const {action} = await stateArgs(before.game);
    await performInput(before.game, {cardId: action.actionArgs.cardIds[0]});
    await perform(before.game, 'actUndoLast');

    expect((await snapshot(page)).data).toEqual(before.data);
    expectNoGameErrors(errors);
});
```

- Extend `snapshot()` in `studio.ts` with the game's gamedatas (items with location, counters), so undo specs compare everything.
- Every spec skips without a table (`STUDIO_TABLE` or a saved `npm run studio:table`); say in the header comment if it changes the table.
- Type-check specs: `npx tsc --noEmit --ignoreConfig --module es2022 --moduleResolution bundler --target es2022 --skipLibCheck --types node tests/studio/*.ts playwright.config.ts`.
- When replacing `ExampleAction`: add the game's first turn step to `takeOneStep`, so `engine.spec.ts` keeps working; extend `snapshot()` with the game's data.
- Long setups: reach the situation with debug helpers, `saveCheckpoint(page, 1)`, then `loadCheckpoint(page, 1)` at the start of each test that needs it.

## D. Done checklist for a feature

- [ ] `npm run check` passes (build, `tsc --noEmit`, PHPStan, PHP tests).
- [ ] Rules covered by a local test; a debug helper to reach the situation.
- [ ] On Studio: play it, Undo, Restart, reload mid-step, a zombie player, a spectator view, the log texts.
- [ ] Reviewed by the `bga-code-reviewer` subagent (and `bga-rules-reviewer` for rule changes); blocking findings fixed.
- [ ] Committed as one logical change (see "Git and commits" in `CLAUDE.md`); plan step marked.
