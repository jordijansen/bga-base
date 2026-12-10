<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;

/**
 * Part of the Action Framework
 *
 * Reached through ChangeActivePlayerAction: activates the player stored in PERFORM_ACTIONS_CHANGE_PLAYER_ID and
 * continues the action engine for them.
 */
class PerformActionsStartChangePlayer extends GameState
{
    function __construct(
        protected Game $game,
    ) {
        parent::__construct($game,
            id: Constants::ST_PERFORM_ACTIONS_START_CHANGE_PLAYER,
            type: StateType::GAME,
        );
    }

    public function getArgs(): array
    {
        return [
            '_no_notify' => true
        ];
    }

    function onEnteringState() {
        $newPlayerId = intval($this->globals->get(Constants::PERFORM_ACTIONS_CHANGE_PLAYER_ID));
        $this->gamestate->changeActivePlayer($newPlayerId);
        Game::$instance->giveExtraTime($newPlayerId);
        return PerformActionsStart::class;
    }
}
