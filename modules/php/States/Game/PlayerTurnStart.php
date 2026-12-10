<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\States\Game;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\mygamejj\Actions\Game\ExampleAction;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;
use Bga\Games\mygamejj\States\PerformActionsStart;

/** Starts the active player's turn: queues the turn's actions on a new stack and hands over to the action engine. */
class PlayerTurnStart extends GameState
{
    function __construct(
        protected Game $game,
    ) {
        parent::__construct($game,
            id: Constants::ST_PLAYER_TURN_START,
            type: StateType::GAME,
            updateGameProgression: true
        );
    }

    public function getArgs(): array
    {
        return [
            '_no_notify' => true
        ];
    }

    function onEnteringState(int $activePlayerId) {
        $this->notify->all('gameLog', clienttranslate('<b>${player_name} must take their Turn</b>'), [
            'playerId' => $activePlayerId,
        ]);

        $this->game->giveExtraTime($activePlayerId);
        $this->globals->set(Constants::TURN_PLAYER_ID, $activePlayerId);
        $this->globals->set(Constants::EXAMPLE_BONUS_USED, false);

        // replace the ExampleAction with the game's turn action(s)
        Game::$instance->actionManager->addActions(Game::$instance->actionManager->startStack($activePlayerId), $activePlayerId, [
            new ExampleAction($activePlayerId),
        ]);

        $this->globals->set(Constants::STATE_AFTER_PLAYER_ACTIONS, Constants::ST_PLAYER_TURN_NEXT);

        return PerformActionsStart::class;
    }
}
