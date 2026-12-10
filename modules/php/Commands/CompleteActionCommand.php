<?php

namespace Bga\Games\mygamejj\Commands;


use Bga\Games\mygamejj\Game;

class CompleteActionCommand extends BaseCommand
{
    private string $actionId;

    public function __construct(string $actionId)
    {
        $this->actionId = $actionId;
    }

    public function do()
    {
        Game::$instance->actionManager->complete(Game::$instance->actionManager->toActionObject($this->actionId));
    }

    public function undo()
    {

    }
}