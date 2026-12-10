---
name: bga-add-state
description: Add a game-flow state (class-based GameState in modules/php/States/Game) - GAME (automatic), ACTIVE_PLAYER through the action engine, MULTIPLE_ACTIVE_PLAYER (simultaneous) or PRIVATE - with its client handler. Use for rounds, phases, setup steps, drafts, end of round / game.
---

# Add a game-flow state

States are classes extending `Bga\GameFramework\States\GameState` under `modules/php/States/Game/`, found by the framework from the namespace. The state name is the short class name (used to register the client handler). Transitions: **return** the next state's `::class` (or its id) from `onEnteringState` / an `act*` method.

## 1. Choose the type

| Situation | Type |
|---|---|
| Automatic step (deal, refill, score, next player, end check) | `StateType::GAME` |
| A player's turn with choices and undo | `GAME` state that queues Actions and goes to `PerformActionsStart` (**preferred**, see below) |
| A single simple choice without undo, outside the engine | `StateType::ACTIVE_PLAYER` with `#[PossibleAction]` methods |
| Everyone chooses at the same time (draft pick, discard, keep) | `StateType::MULTIPLE_ACTIVE_PLAYER` |
| Simultaneous multi-step turns per player | `StateType::PRIVATE` (inside a multiactive parent: `initializePrivateStateForAllActivePlayers`) |

## 2. Constant

Add `const int ST_<NAME> = <id>;` to `Constants.php` (GAME section). Ids 2-78 and 90-98 are free; 79-89 are the engine, 1 and 99 are BGA's start / end.

## 3. GAME state (automatic)

```php
<?php

declare(strict_types=1);

namespace Bga\Games\<game>\States\Game;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\<game>\Constants;
use Bga\Games\<game>\Game;

/** Start of a round: refill the market, then the first player's turn. */
class RoundStart extends GameState
{
    function __construct(protected Game $game)
    {
        parent::__construct($game,
            id: Constants::ST_ROUND_START,
            type: StateType::GAME,
            updateGameProgression: true,
        );
    }

    public function getArgs(): array
    {
        return ['_no_notify' => true];
    }

    function onEnteringState()
    {
        $this->globals->set(Constants::ROUND, (int)$this->globals->get(Constants::ROUND, 0) + 1);
        // direct mutations are fine here: nothing to undo outside a player's turn
        $this->game->refillMarket();
        $this->notify->all('roundStarted', clienttranslate('<b>Round ${round} starts</b>'), ['round' => $this->globals->get(Constants::ROUND)]);
        return PlayerTurnStart::class;
    }
}
```

Inside a state: `$this->game` (the `Game`), `$this->globals`, `$this->notify`, `$this->playerStats` / `$this->tableStats`, `$this->gamestate`, `$this->bga`. `onEnteringState(int $activePlayerId)` gets the active player when declared.

## 4. A player's turn through the action engine

```php
function onEnteringState(int $activePlayerId)
{
    $this->game->giveExtraTime($activePlayerId);
    Game::$instance->actionManager->addActions(Game::$instance->actionManager->startStack($activePlayerId), $activePlayerId, [
        new TakeCardAction($activePlayerId),
        new PlaceWorkerAction($activePlayerId),
    ]);
    // where the engine goes after the player confirms
    $this->globals->set(Constants::STATE_AFTER_PLAYER_ACTIONS, Constants::ST_PLAYER_TURN_NEXT);
    return PerformActionsStart::class;
}
```

The engine needs the right active player before `PerformActionsStart` (`$this->game->activeNextPlayer()` / `$this->gamestate->changeActivePlayer($id)` in the previous state). A queue of players (setup picks, a phase in turn order) lives in a global list; the `...Next` state shifts it and activates the next one, or moves on when it is empty. Hand over to another player mid-turn with `ChangeActivePlayerAction`.

## 5. ACTIVE_PLAYER state (outside the engine)

```php
parent::__construct($game, id: Constants::ST_CHOOSE_START, type: StateType::ACTIVE_PLAYER,
    description: clienttranslate('${actplayer} must choose a starting card'),
    descriptionMyTurn: clienttranslate('${you} must choose a starting card'),
);

public function getArgs(): array { return ['cardIds' => ...]; }

#[PossibleAction]
public function actChooseStart(int $cardId, int $activePlayerId, array $args)
{
    if (!in_array($cardId, $args['cardIds'], true)) {
        throw new UserException(clienttranslate('You can not choose this card'));
    }
    ...
    return ChooseStartNext::class;
}

function zombie(int $playerId)
{
    $args = $this->getArgs();
    return $this->actChooseStart($args['cardIds'][bga_rand(0, count($args['cardIds']) - 1)], $playerId, $args);
}
```

Imports: `Bga\GameFramework\States\PossibleAction`, `Bga\GameFramework\UserException`, `Bga\GameFramework\Actions\CheckAction`, `Bga\GameFramework\Actions\Types\{IntArrayParam, JsonParam}`. Action parameters are typed (`int`, `string`, `bool`, `#[IntArrayParam] array`, `#[JsonParam] ?object`) and filled by name from the client's `performAction(name, {...})`; `$activePlayerId` / `$currentPlayerId` / `$args` are injected.

## 6. MULTIPLE_ACTIVE_PLAYER state

```php
parent::__construct($game, id: Constants::ST_DRAFT, type: StateType::MULTIPLE_ACTIVE_PLAYER,
    description: clienttranslate('Other players must choose a card'),
    descriptionMyTurn: clienttranslate('${you} must choose a card'),
);

public function getArgs(): array
{
    // per-player data that others may not see goes under _private
    $private = [];
    foreach ($this->game->getPlayerIds() as $playerId) {
        $private[$playerId] = ['hand' => ...];
    }
    return ['_private' => $private];
}

function onEnteringState()
{
    $this->gamestate->setAllPlayersMultiactive(); // or setPlayersMultiactive($ids, DraftEnd::class, true)
}

#[PossibleAction]
public function actPick(int $cardId, int $currentPlayerId)
{
    // store the choice (global / item field); apply it in the next GAME state, so nobody sees it early
    $this->globals->set(Constants::DRAFT_PICK_ . $currentPlayerId, $cardId);
    $this->gamestate->setPlayerNonMultiactive($currentPlayerId, DraftEnd::class);
}

/** Take the choice back while others are still choosing. */
#[PossibleAction]
#[CheckAction(false)]
public function actChangePick(int $currentPlayerId)
{
    $this->gamestate->checkPossibleAction('actChangePick');
    $this->gamestate->setPlayersMultiactive([$currentPlayerId], DraftEnd::class);
}

function zombie(int $playerId)
{
    $this->actPick(<random legal card>, $playerId);
}
```

The undo engine (Commands) is per active player; in multiactive states store choices and apply them afterwards instead.

## 7. Client handler

Engine-driven turns need no client state (the engine's `PlayerPerformAction*` handlers are already registered). For ACTIVE_PLAYER / MULTIPLE_ACTIVE_PLAYER states, add `src/ts/States/Game/<Name>.ts` and register it in the `Game` constructor with the **class name**:

```ts
this.bga.states.register('Draft', new Draft(this, this.bga));
```

```ts
import {Game} from "../../Game";

export class Draft {
    constructor(private game: Game, private bga: Bga<<Type>Player, <Type>Gamedatas>) {}

    onEnteringState(args: any, isCurrentPlayerActive: boolean) { this.update(args, isCurrentPlayerActive); }
    // multiactive: called when the current player becomes (in)active
    onPlayerActivationChange(args: any, isCurrentPlayerActive: boolean) { this.update(args, isCurrentPlayerActive); }
    onLeavingState() { this.clear(); }

    private update(args: any, isCurrentPlayerActive: boolean) {
        this.clear();
        if (isCurrentPlayerActive) {
            // make the stock selectable; on selection: this.bga.actions.performAction('actPick', {cardId})
        } else {
            // chosen already: this.bga.statusBar.addActionButton(_('Change'), () => this.bga.actions.performAction('actChangePick', {}, {checkAction: false}), {color: 'secondary'});
        }
    }

    private clear() { /* setSelectionMode('none'), remove handlers */ }
}
```

Private args arrive as `args._private` for the current player.

## 8. Wire it in and check

- [ ] Constant, class, the previous state returns it, it returns the next.
- [ ] `getArgs()` of GAME states: `['_no_notify' => true]` unless the client needs them.
- [ ] `updateGameProgression: true` where progress changes; `Game::getGameProgression()` returns 0-100.
- [ ] Every player-facing state has a `zombie()`.
- [ ] Debug helper to jump there (`$this->gamestate->jumpToState(Constants::ST_...)`) if it's hard to reach.
- [ ] `npm run build`; on Studio: reach it, reload in it, zombie a test player.
