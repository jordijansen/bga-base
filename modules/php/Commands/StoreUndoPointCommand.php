<?php

namespace Bga\Games\mygamejj\Commands;


use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;

class StoreUndoPointCommand extends BaseCommand
{
    public int $playerId;
    public array $actionIds;
    public array $actionStack;
    public string|int $stateId;
    public mixed $currentActionId;
    public int $moveId;


    /**
     * @param int $playerId
     */
    public function __construct(int $playerId)
    {
        $this->playerId = $playerId;
        $this->actionIds = Game::$instance->actionManager->getAllActionIdsForPlayer($this->playerId);
        $this->actionStack = Game::$instance->globals->get(Constants::ACTION_STACK_IDS_ .$playerId, []);
        $this->stateId = Game::$instance->gamestate->getCurrentMainStateId();
        $this->currentActionId = Game::$instance->globals->get(Constants::CURRENT_ACTION_ID_ .$playerId);
        $this->moveId = Game::$instance->bga->logs->getCurrentMoveId();
    }


    public function do()
    {
        // NOTHING
    }

    public function undo()
    {
        Game::$instance->actionManager->completeAllForPlayer($this->playerId);
        Game::$instance->actionManager->restoreActionsForPlayerAfterUndo($this->playerId, $this->actionIds, $this->actionStack);

        Game::$instance->globals->set(Constants::CURRENT_ACTION_ID_ .$this->playerId, $this->currentActionId);

        Game::$instance->bga->logs->remove($this->moveId);
    }
}