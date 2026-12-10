---
name: bga-add-command
description: Add an undoable state change (a Command in modules/php/Commands/Game) with its notification and client handler. Use whenever game state changes (move an item, gain / pay a resource, set a field, flip a card) during a player's turn.
---

# Add a Command (undoable state change)

Every state mutation during the action engine goes through a Command, so Undo / Restart work:

```php
Game::$instance->commandManager->addCommand($playerId, new MoveCardCommand($playerId, $cardId, Constants::LOCATION_HAND, (string)$playerId));
```

Never write to the DB, an ItemManager, a PlayerCounter or a global directly from an Action. Exceptions: setup (`SetupTrait`), `GAME` states outside a player's undoable turn (refills, end of round), and debug helpers.

## 1. Check the generic commands first (`Commands/`)

- `SetGlobalVariableCommand($key, $newValue, $default)`: a global (`$this->globals`), restores the old value.
- `GainActionsCommand($playerId, $stackId|null, [actions])`: queue actions (null = new stack); undo deletes them.
- `CompleteActionCommand`, `SkipActionCommand`, `SkipActionsCommand`, `UpdateActionCommand`, `SetCurrentActionCommand`, `StoreUndoPointCommand`: engine internals, used by `Action` / the states.

## 2. Write the command

File `modules/php/Commands/Game/<Verb><Thing>Command.php` (`MoveTileCommand`, `GainCoinCommand`, `SetCardExhaustedCommand`). One command = one kind of change; actions combine several.

```php
<?php

declare(strict_types=1);

namespace Bga\Games\<game>\Commands\Game;

use Bga\Games\<game>\Commands\BaseCommand;
use Bga\Games\<game>\Game;

/** Moves a card to another location, with undo. Notification: cardMoved. */
class MoveCardCommand extends BaseCommand
{
    public string $oldLocation;
    public ?string $oldLocationArg;
    public int $oldOrder;

    public function __construct(public int $playerId, public int $cardId, public string $location, public ?string $locationArg = null,
                                public string $message = '')
    {
        // the old values are read HERE (the command is built before do() runs)
        $card = Game::$instance->cards->getItemById($cardId);
        $this->oldLocation = $card->location;
        $this->oldLocationArg = $card->locationArg;
        $this->oldOrder = $card->order;
    }

    public function do()
    {
        $this->move($this->location, $this->locationArg, null, $this->message);
    }

    public function undo()
    {
        // undo notifies too (with an empty message: no log line), so the client moves it back
        $this->move($this->oldLocation, $this->oldLocationArg, $this->oldOrder, '');
    }

    private function move(string $location, ?string $locationArg, ?int $order, string $message): void
    {
        $cards = Game::$instance->cards;
        $cards->moveItem($this->cardId, [$location, $locationArg], $order);
        $card = $cards->getItemById($this->cardId);
        Game::$instance->notify->all('cardMoved', $message, [
            'playerId' => $this->playerId,
            'card' => $card,
            'card_name' => $card->getName(),
            'i18n' => ['card_name'],
        ]);
    }
}
```

Rules:
- **Serialization**: commands are stored in `command_log` with `ReflectionUtils` (every property, also private / protected) and rebuilt **without the constructor**. Store only scalars and arrays of scalars (ids, locations, values). Never store item objects, managers or closures: store the id and fetch the item again in `do()` / `undo()`.
- **Old values** go in properties set in the constructor. `undo()` must restore exactly the state before `do()` (also order / position, counters, stats changed in `do()`).
- **Notify in both directions**. `do()` sends the log message; `undo()` sends the same notification with `''` (no log line). The notification carries the full new item state (`'card' => $card`), so one client handler covers do and undo.
- `playerId` in the args fills `${player_name}` automatically (decorator in `UtilsTrait`). Translatable args are listed in `i18n`. Messages use `clienttranslate()`.
- **Private info** (a card drawn into a hand): `notify->player($playerId, ...)` with the full card, and `notify->all(...)` without the secret parts (e.g. only `cardId`, or the card without `typeArg`).
- **Counters** (`PlayerCounter`): the counter notifies itself; pass the log message as a `NotificationMessage`:
  ```php
  public function do()
  {
      Game::$instance->coins->inc($this->playerId, $this->amount, new NotificationMessage(
          clienttranslate('${player_name} gains ${absInc} ${coin_icon}'), ['coin_icon' => true]));
  }
  public function undo()
  {
      Game::$instance->coins->inc($this->playerId, -$this->amount);
  }
  ```
  `${absInc}` / `${inc}` are filled by the counter. Stats changed in `do()` are changed back in `undo()`.
- Random results (draws, rolls) are fine inside a command (store the result in a property in the constructor, so undo can revert it), but the action that caused them must not be undoable (`Action::canBeUndone() = false`), so a player can't reroll by undoing.

## 3. Client handler

In `src/ts/Managers/NotificationManager.ts`, one async method per notification name (`notif_<name>`, exactly the PHP name). Await the animation, so notifications play in order:

```ts
public async notif_cardMoved(args: { playerId: number, card: MyCard }) {
    await this.game.placeCard(args.card); // add it to the stock matching card.location / locationArg
}
```

Keep one "place by location" function per item kind (stock lookup by `location` + `locationArg`, `removeCard` when it goes to a hidden place) and call it from setup too, so the initial render and the notifications share code. Update `gamedatas` counts / fields that the UI reads.

`notif_setPlayerCounter` / `notif_setPlayerCounterAll` (empty methods) are only needed if the game shows the counter messages through the promise pipeline; the framework updates counters linked with `bga.playerPanels` / `counter` fields itself.

## 4. Check

- `npm run build`, `sh tests/run.sh`.
- On Studio: do the step, Undo, and compare with a reload (`snapshot` in `tests/studio/studio.ts`); the client after Undo must match the reloaded page.
