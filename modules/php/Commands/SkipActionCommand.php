<?php

namespace Bga\Games\mygamejj\Commands;


use Bga\Games\mygamejj\Game;

class SkipActionCommand extends BaseCommand
{
    private int $actionId;

    public function __construct(int $actionId)
    {
        $this->actionId = $actionId;
    }


    public function do()
    {
        $actions = Game::$instance->actionManager->getActions([$this->actionId]);
        $action = array_shift($actions);

        $action->skip();
        Game::$instance->actionManager->complete($action);

        if (!$action->canBeUndone()) {
            Game::$instance->commandManager->clearCommandsForPlayer($action->playerId);
        }

        Game::$instance->gamestate->jumpToState($action->stateAfterAction());
    }

    public function undo()
    {
        // NOTHING
    }
}