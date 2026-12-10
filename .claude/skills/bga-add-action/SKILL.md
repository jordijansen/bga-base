---
name: bga-add-action
description: Add a game step (an Action in modules/php/Actions/Game) to the action-stack engine, with input validation, zombie move and its client UI in PlayerPerformAction.ts. Use for every player decision or automatic effect inside a turn (take a card, place a worker, choose a reward, resolve a card effect).
---

# Add an Action (one step of a turn)

A turn is a stack of Actions per player. The engine (`States/PerformActionsStart` → `PlayerPerformActionStart` / `PlayerPerformAction` → `PlayerPerformActionConfirm`) shows them, runs them and lets the player undo. An Action **decides and validates**; it changes state only through Commands (skill `bga-add-command`).

## 1. Create the class

File `modules/php/Actions/Game/<Verb><Thing>Action.php`. The PHP short class name is the `type` the client switches on.

```php
<?php

declare(strict_types=1);

namespace Bga\Games\<game>\Actions\Game;

use Bga\GameFramework\VisibleSystemException;
use Bga\Games\<game>\Actions\Action;
use Bga\Games\<game>\Commands\Game\MoveCardCommand;
use Bga\Games\<game>\Constants;
use Bga\Games\<game>\Game;
use stdClass;

/** Take a card from the market into your hand. Input: cardId. */
class TakeCardAction extends Action
{
    // extra state: public, JSON-serializable (scalars / arrays), set in the constructor
    public function __construct(int $playerId, public int $count = 1)
    {
        parent::__construct($playerId);
    }

    public function getActionDescription(): string
    {
        return clienttranslate('take ${count} card(s) from the market');
    }

    public function getActionDescriptionArgs(): array
    {
        return ['count' => $this->count];
    }

    /** null = possible. A disabled action is shown greyed out with this reason (and can be skipped). */
    public function getDisabledReason(): ?string
    {
        return count($this->getActionArgs()['cardIds']) === 0 ? clienttranslate('The market is empty') : null;
    }

    /** Sent to the client as action.actionArgs: everything the UI needs to know what is selectable. */
    public function getActionArgs()
    {
        return [
            'cardIds' => array_map(fn($card) => $card->id, Game::$instance->cards->getItemsInLocation(Constants::LOCATION_MARKET)->getArrayCopy()),
        ];
    }

    public function do(?object $input)
    {
        $cardId = (int)($input->cardId ?? 0);
        if (!in_array($cardId, $this->getActionArgs()['cardIds'], true)) {
            throw new VisibleSystemException('Invalid card');
        }

        Game::$instance->commandManager->addCommand($this->playerId, new MoveCardCommand($this->playerId, $cardId,
            Constants::LOCATION_HAND, (string)$this->playerId, clienttranslate('${player_name} takes ${card_name}')));

        parent::do($input); // ALWAYS last: completes the action and continues the engine
    }

    public function zombie()
    {
        $args = $this->getActionArgs();
        if ($this->isDisabled()) {
            parent::zombie();
            return;
        }
        $input = new stdClass();
        $input->cardId = $args['cardIds'][bga_rand(0, count($args['cardIds']) - 1)];
        $this->do($input);
    }
}
```

## 2. Pick the hooks you need (`Actions/Action.php`)

| Hook | Default | Use |
|---|---|---|
| `isAutoResolve()` | false | true = runs immediately without input (gain resources, draw, refill). `do()` gets an input with `_noRedirect`. |
| `needsInput()` | `!isAutoResolve()` | |
| `canSkip()` / `setCanSkip(true)` | false (true when disabled) | optional steps ("you may ..."): the client shows Skip. |
| `getDisabledReason()` | null | not possible now (shown with the reason). |
| `canBeUndone()` | true | false for anything random or revealing (draw, roll, look at a hidden card). The player gets a confirmation (`confirmationWarning()`), and the undo history is cleared after it. |
| `getPrivateActionArgs()` | null | data only the acting player may see (sent as `_private`). |
| `getAdditionalActionDescription()` | null | extra text in the status bar, e.g. the source card. |
| `allowsFreeActions()` | true | false while a free action's own step is running. |
| `stateAfterAction()` | `ST_PERFORM_ACTIONS_START` | rarely changed (see `ChangeActivePlayerAction`). |
| `onCreate()` / `onEntered()` | – | when queued / when the player enters it. |
| `setSource($name)` | – | the card / effect that gave this action, for descriptions and logs. |
| `beforeActionEnd($input)` | updates live scoring | override (call parent) for follow-ups after completion. |

## 3. Queue the action

- At the start of a turn (in a `States/Game/*` state): `Game::$instance->actionManager->addActions(Game::$instance->actionManager->startStack($playerId), $playerId, [new TakeCardAction($playerId)]);` then set `Constants::STATE_AFTER_PLAYER_ACTIONS` and return `PerformActionsStart::class` (see `PlayerTurnStart`).
- From another action (follow-up steps, card effects): `Game::$instance->commandManager->addCommand($this->playerId, new GainActionsCommand($this->playerId, null, [new ...Action($this->playerId)]));` before `parent::do($input)`. `null` = a new stack, which runs **before** the rest of the current stack (last in, first out); pass `$this->stackId` to add to the current stack instead.
- A choice between actions: `Choose1Action($playerId, [actionA, actionB])` (pick one); `Choose2Action` for an ordered pair. The client already handles both (buttons).
- Several actions in one stack are offered together in `PlayerPerformActionStart` (the player picks the order); one action that needs input is entered directly.

## 4. Client UI (`src/ts/States/PlayerPerformAction.ts`)

Add a branch for the class name and keep the UI on the table ("pick things where they are": make the real stock selectable, not a copy):

```ts
case 'TakeCardAction':
    this.initTakeCard(args.action.actionArgs);
    break;
```

```ts
private initTakeCard(actionArgs: {cardIds: number[]}) {
    const stock = this.game.market; // the bga-cards stock where the cards are
    stock.setSelectionMode('single', stock.getCards().filter(card => actionArgs.cardIds.includes(card.id)));
    stock.onSelectionChange = (selection) => {
        if (selection.length) {
            this.bga.actions.performAction('actPerformAction', {input: JSON.stringify({cardId: selection[0].id})});
        }
    };
    this.addExit(() => {
        stock.setSelectionMode('none');
        stock.onSelectionChange = undefined;
    });
}
```

- Use `this.addActionButton(...)` (keeps the button order with Skip / free actions / undo), not `bga.statusBar.addActionButton` directly.
- Cleanup goes into `addExit`; it runs on `onLeavingState`.
- Non-undoable step: wrap the send in `this.game.wrapInConfirm(() => ..., _(args.action.confirmationWarning))`.
- Multi-step input (pick an item, then a target): keep the partial choice locally and send one `actPerformAction` with everything; offer a Cancel button that resets the UI. Don't split it into two server actions unless the second step depends on hidden information.
- Add the `actionArgs` shape to `types.d.ts` if it is used in several places.

## 5. Pure rules and tests

Non-trivial rules (what is legal, how much it gives) go into a database-free class in `Objects/` (e.g. `Objects/PlacementRules.php`) that the action calls, with a test in `tests/<Name>Test.php` (skill `bga-debug-and-test`).

## 6. Checklist

- [ ] `do()` validates against `getActionArgs()` and throws `VisibleSystemException` (bugs / cheating) or `UserException` (player-facing, `clienttranslate`) on invalid input.
- [ ] Every change is a Command; a choice issues at least one command (so it can be undone), even if it changes nothing.
- [ ] `parent::do($input)` is the last line of `do()`.
- [ ] `zombie()` makes a legal random choice with `bga_rand` (or skips optional steps).
- [ ] Random / revealing → `canBeUndone() = false`.
- [ ] Client branch in `PlayerPerformAction.ts`, cleanup in `addExit`.
- [ ] `npm run check`; on Studio: do it, Undo, Restart, reload mid-step, zombie (quit a test player).
- [ ] Reviewed by the `bga-code-reviewer` subagent; blocking findings fixed.
- [ ] Committed (one commit for the action, its commands, client UI and rebuilt `modules/js/Game.js`; see "Git and commits" in `CLAUDE.md`).
