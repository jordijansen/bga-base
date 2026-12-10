<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\States\Traits;

use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\VisibleSystemException;
use Bga\Games\mygamejj\Game;

trait UndoGameStateTrait
{
    #[PossibleAction]
    public function actUndoLast(int $activePlayerId) {
        $lastRemovedCommand = Game::$instance->commandManager->removeLastCommand($activePlayerId);

        return $this->redirectAfterUndo($activePlayerId, $lastRemovedCommand);
    }

    #[PossibleAction]
    public function actUndoAll(int $activePlayerId) {
        $lastRemovedCommand = Game::$instance->commandManager->removeAllCommands($activePlayerId);

        return $this->redirectAfterUndo($activePlayerId, $lastRemovedCommand);
    }

    private function redirectAfterUndo($playerId, $lastRemovedCommand) {
        Game::$instance->updateLiveScoring();

        if (str_ends_with(get_class($lastRemovedCommand), "StoreUndoPointCommand")) {
            return $lastRemovedCommand->stateId;
        }
        throw new VisibleSystemException('Unexpected UNDO state! Last removed command is ' .get_class($lastRemovedCommand));
    }
}