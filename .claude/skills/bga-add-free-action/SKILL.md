---
name: bga-add-free-action
description: Add a free ("anytime") action the active player can use during their turn in the action engine (use a card ability, spend a resource for a bonus, convert resources) via FreeActionsTrait and UndoGameState.initFreeActions. Use when the rules say "at any time during your turn" or "once per turn you may".
---

# Add a free action

Free actions are offered next to the normal step in all three engine states (`PlayerPerformActionStart`, `PlayerPerformAction`, `PlayerPerformActionConfirm`). Using one queues an Action on a **new stack**, which runs first; afterwards the turn continues where it was. The Confirm step is not auto-skipped while a free action is usable.

**Working examples** (placeholder game, verified on Studio by `engine.spec.ts`): `Actions/Game/ExampleBonusAction` (once per turn, auto-resolve, "used" flag via `SetGlobalVariableCommand`) and `Actions/Game/ExampleHandOverAction` (another player acts mid-turn), wired in `FreeActionsTrait` (`canExampleBonus` / `canExampleHandOver`, `actExampleBonus` / `actExampleHandOver`) and `UndoGameState.initFreeActions`. Copy their shape, then delete them.

## 1. The action itself

Write it as a normal Action (skill `bga-add-action`), e.g. `Actions/Game/ConvertAction.php`, and make it refuse nested free actions:

```php
public function allowsFreeActions(): bool
{
    return false; // no other free action while this one is running
}
```

If it is limited ("once per turn"), record the use with a `SetGlobalVariableCommand` in `do()` (undoable) and reset the global at the start of the turn (`PlayerTurnStart`).

If the free action lets **another player act mid-turn** (e.g. "the next player may ..."), follow `ExampleHandOverAction`: on the other player's stacks queue their actions on the newest stack and `ChangeActivePlayerAction(other, turnPlayer)` on an older one, and queue `ChangeActivePlayerAction(turnPlayer, other)` on the turn player's stack. Offer free actions only when `TURN_PLAYER_ID` is the player, so the other player doesn't get them.

## 2. Availability + endpoint (`States/Traits/FreeActionsTrait.php`)

```php
use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\VisibleSystemException;
use Bga\Games\<game>\Actions\Game\ConvertAction;
use Bga\Games\<game>\Commands\GainActionsCommand;
use Bga\Games\<game>\Game;
use Bga\Games\<game>\States\PerformActionsStart;

public function getFreeActionArgs(int $playerId, ?Action $action = null): array
{
    return [
        'canConvert' => $this->canConvert($playerId),
        // 'convertOptions' => [...], // a list when there are several variants (empty = not available)
    ];
}

private function canConvert(int $playerId): bool
{
    // only on the player's own turn steps, and when the rules allow it now
    return Game::$instance->coins->get($playerId) >= 2 && !Game::$instance->globals->get(Constants::CONVERT_USED, false);
}

#[PossibleAction]
public function actConvert(int $activePlayerId, array $args)
{
    if (!($args['canConvert'] ?? false)) {
        throw new VisibleSystemException('Convert can not be used now');
    }
    Game::$instance->commandManager->addCommand($activePlayerId,
        new GainActionsCommand($activePlayerId, null, [new ConvertAction($activePlayerId)]));
    return PerformActionsStart::class;
}
```

- `hasFreeActions()` treats every non-empty value of `getFreeActionArgs()` as "available", so return `false` / `[]` / `0` when it isn't.
- `$action` is the pending action in `PlayerPerformAction` (null in the other states); `getFreeActionArgs` is only called there when `$action->allowsFreeActions()`.
- The free action runs through `GainActionsCommand`, so Undo removes it again.
- Free actions outside the active player's turn (interrupts in other players' turns) are not supported by this pattern; model them as a separate state or a `ChangeActivePlayerAction`.

## 3. Client button (`src/ts/States/UndoGameState.ts`)

```ts
protected initFreeActions(args: any) {
    if (args.canConvert) {
        this.addActionButton(_('Convert 2 coins'), () => this.bga.actions.performAction('actConvert'),
            {color: 'secondary', classes: 'jj-free-action'});
    }
}
```

The class `jj-free-action` puts it in the collapsible "Free actions (n)" panel when there are 2 or more (one is shown in the status bar itself), always after the step's own buttons and before Undo. A free action that selects something on the table (a card ability) can instead make the stock selectable here and call the endpoint on selection; clean that up in `onLeavingState`.

## 4. Check

- [ ] Available only when the rules allow (own turn, limits, can pay); disabled during its own resolution.
- [ ] Using it, then Undo, restores everything (also the "used" flag).
- [ ] The turn continues at the same step afterwards; Confirm isn't skipped while it's usable.
- [ ] Zombie players never need it (zombie moves don't use free actions).
- [ ] `npm run build`; test on Studio in each of the three engine states.
