<?php

namespace Bga\Games\mygamejj\Commands;


use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;

class SetCurrentActionCommand extends BaseCommand
{
    private int $playerId;
    private int $actionId;

    /**
     * @param int $playerId
     */
    public function __construct(int $playerId, int $actionId)
    {
        $this->playerId = $playerId;
        $this->actionId = $actionId;
    }

    public function do()
    {
        Game::$instance->globals->set(Constants::CURRENT_ACTION_ID_ .$this->playerId, $this->actionId);
    }

    public function undo()
    {
        // NOTHING
    }
}