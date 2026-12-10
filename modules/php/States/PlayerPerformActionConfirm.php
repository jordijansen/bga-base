<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\UserException;
use Bga\GameFramework\VisibleSystemException;
use Bga\Games\mygamejj\Commands\SkipActionsCommand;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;
use Bga\Games\mygamejj\States\Traits\FreeActionsTrait;
use Bga\Games\mygamejj\States\Traits\UndoGameStateTrait;
use Bga\Games\mygamejj\Utils\ArrayUtils;

/**
 * Part of the Action Framework
 *
 * The PlayerPerformActionConfirm lets the Player Confirm their moves. They can choose to Undo or Confirm (and most likely end their turn).
 */
class PlayerPerformActionConfirm extends GameState
{
    use UndoGameStateTrait;
    use FreeActionsTrait;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct($game,
            id: Constants::ST_PLAYER_PERFORM_ACTION_CONFIRM,
            type: StateType::ACTIVE_PLAYER,
            description: clienttranslate('${actplayer} must Confirm their turn'),
            descriptionMyTurn: clienttranslate('${you} must Confirm your turn'),
        );
    }

    public function getArgs(): array
    {
        $playerId = intval(Game::$instance->getActivePlayerId());

        return [
            // must match onEnteringState: a Confirm step that is shown has to reach the client
            '_no_notify' => $this->autoConfirms($playerId),
            'canUndoMoves' => Game::$instance->commandManager->hasCommands($playerId),
            'undoPoints' => Game::$instance->commandManager->countUndoPoints($playerId),
            ...$this->getFreeActionArgs($playerId),
        ];
    }

    public function onEnteringState(int $activePlayerId) {
        if ($this->autoConfirms($activePlayerId)) {
            return $this->actConfirmActions($activePlayerId);
        }
        return;
    }

    /** Nothing to undo and no free action left (a usable free action keeps the Confirm step, so it can still be used). */
    private function autoConfirms(int $playerId): bool
    {
        return $this->shouldAutoConfirmIfNoUndoableMoves($playerId) && !$this->hasFreeActions($playerId);
    }

    #[PossibleAction]
    public function actConfirmActions(int $activePlayerId) {
        Game::$instance->commandManager->clearCommandsForPlayer($activePlayerId);

        $this->notify->all('gameLog', clienttranslate('<b>${player_name} confirms their turn</b>'), [
            'playerId' => $activePlayerId
        ]);

        return intval($this->globals->get(Constants::STATE_AFTER_PLAYER_ACTIONS, -99999));
    }

    function zombie(int $playerId) {
        return $this->actConfirmActions($playerId);
    }

    /**
     * By default, the Action Framework will skip the Confirm step if the player can not undo any moves.
     * However if a games has "anytime" actions, this can ben undesirable since the player wont have the opportunity to
     * perform these before moving on to the next player
     *
     * @return bool true if confirm should be skipped if no undoable moves, false if confirm should NOT be skipped if no undoable moves
     */
    private function shouldAutoConfirmIfNoUndoableMoves(int $activePlayerId): bool
    {
        return !Game::$instance->commandManager->hasCommands($activePlayerId);
    }
}