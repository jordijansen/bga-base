---
name: bga-add-option-stat
description: Add a game option (gameoptions.jsonc + Constants::OPTION_*), a user preference (gamepreferences.jsonc) or a statistic (stats.jsonc + init/inc in PHP). Use for variants, expansions, difficulty levels, display preferences and end-of-game statistics.
---

# Options, preferences and statistics

All three live in the root `.jsonc` files (comments allowed). Changes to options and stats only take effect on **new** tables on Studio.

## A. Game option (table setting chosen in the lobby)

### 1. `gameoptions.jsonc`

Ids 100-199, values are integers (start at 1). The order in the file is the display order.

```jsonc
  // Variant: mirrored in Constants::OPTION_SHORT_GAME
  "101": {
    "name": "Short game",
    "level": "additional",            // "major" (shown first, e.g. base / expansion), "base" (default), "additional" (variants, collapsed)
    "values": {
      "1": {"name": "Disabled"},
      "2": {"name": "Enabled", "description": "Play 6 rounds instead of 8.", "tmdisplay": "Short game"} // tmdisplay: shown on the table in the lobby
    },
    "default": 1,
    // only shown when option 100 has value 2:
    "displaycondition": [{"type": "otheroption", "id": 100, "value": [2]}],
    // values not allowed for some player counts:
    "startcondition": {
      "2": [{"type": "minplayers", "value": 2, "message": "The short game needs at least 2 players."}]
    }
  }
```

Other keys: `"firstgameonly": true` on a value (recommended for a first game), `"nobeginner": true`, `"beta": true`, `"premium": true`.

### 2. `Constants.php`

```php
const int OPTION_SHORT_GAME = 101;
const int OPTION_SHORT_GAME_ENABLED = 2;
```

### 3. Read it

```php
$isShort = $this->tableOptions->get(Constants::OPTION_SHORT_GAME) === Constants::OPTION_SHORT_GAME_ENABLED;
```

Wrap often-used checks in a `UtilsTrait` method (`isShortGame()`). Rules that depend on options go into a pure rules object taking the option values as parameters, so they are testable. Send what the client needs in `getAllDatas` (e.g. `$result['shortGame'] = $this->isShortGame();`).

## B. User preference (per player, display / comfort)

`gamepreferences.jsonc`, ids 100-199. The base already has 102 Background, 103 Display quality, 104 Animation duration, 105 Confirmation dialogs, 107 Auto confirm timer.

```jsonc
  "108": {
    "name": "Card size",
    "needReload": true,                // otherwise read it live
    "values": {
      "1": {"name": "Normal", "cssPref": "card-size-normal"},   // cssPref: class added to <html>
      "2": {"name": "Large", "cssPref": "card-size-large"}
    },
    "default": 1
  }
```

- Pure styling: use `cssPref` and style `html.card-size-large .<prefix>-card {...}` in SCSS; no TS needed.
- Behaviour: read it in TS with `Number(this.bga.userPreferences.get(108))` (see `Game.getAnimationDuration`).
- Preferences never change game rules (use an option for that) and are not available in PHP game logic.

## C. Statistic

### 1. `stats.jsonc`

```jsonc
{
    "table": {
        "rounds": {"id": 10, "name": "Rounds played", "type": "int"}
    },
    "player": {
        "turns": {"id": 10, "name": "Turns played", "type": "int"},
        "coins_earned": {"id": 11, "name": "Coins earned", "type": "int"},
        "score_cards": {"id": 20, "name": "VP from cards", "type": "int"},
        // labeled stat: an int position in a fixed list, shown as text
        "faction": {"id": 30, "name": "Faction", "type": "int"}
    },
    "value_labels": {
        "30": {"0": "None", "1": "Elves", "2": "Dwarves"}
    }
}
```

Ids start at 10, unique per section. Types: `int`, `float`, `bool`. Labeled stat lists only ever grow at the end (moving a position relabels old games).

### 2. Init in `SetupTrait::setupNewGame` (every stat, or BGA shows "-")

```php
$this->tableStats->init(['rounds'], 0);
$this->playerStats->init(['turns', 'coins_earned', 'score_cards', 'faction'], 0);
```

### 3. Update

- Inside a Command (during a turn): `Game::$instance->playerStats->inc('coins_earned', $amount, $playerId);` in `do()`, and the reverse `inc(..., -$amount, ...)` in `undo()`.
- In GAME states / final scoring: `$this->playerStats->set('score_cards', $score['cards'], $playerId);`, `$this->tableStats->inc('rounds', 1);`.
- Scoring stats: set one per scoring category in `FinalScoring` from `getScoreObject()`.

## D. Check

- [ ] Option ids match `Constants::OPTION_*`; every value has a name; `default` set.
- [ ] Every stat is initialised in setup and undone in commands' `undo()`.
- [ ] JSONC is valid (a missing comma or wrong brace breaks the game on Studio):
  ```bash
  node -e "const ts=require('typescript'),fs=require('fs');for(const f of ['gameinfos.jsonc','gameoptions.jsonc','gamepreferences.jsonc','stats.jsonc']){const r=ts.parseConfigFileTextToJson(f,fs.readFileSync(f,'utf8'));console.log(f,r.error?ts.flattenDiagnosticMessageText(r.error.messageText,'\n'):'ok')}"
  ```
- [ ] Studio: reload the game information in the Studio control panel after changing `gameinfos` / options / stats / preferences, then create a new table.
