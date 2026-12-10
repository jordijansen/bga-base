<?php

namespace Bga\Games\mygamejj\Commands;


use Bga\Games\mygamejj\Game;

class SkipActionsCommand extends BaseCommand
{
    private int $playerId;

    /**
     * @param int $playerId
     */
    public function __construct(int $playerId)
    {
        $this->playerId = $playerId;
    }


    public function do()
    {
        $actions = Game::$instance->actionManager->getAllActionsForPlayer(Game::$instance->actionManager->getCurrentStackId($this->playerId), $this->playerId);
        foreach ($actions as $action) {
            $action->skip();
            Game::$instance->actionManager->complete($action);
        }
    }

    public function undo()
    {
        // NOTHING
    }
}