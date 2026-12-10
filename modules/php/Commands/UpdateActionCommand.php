<?php

namespace Bga\Games\mygamejj\Commands;


use Bga\Games\mygamejj\Actions\Action;
use Bga\Games\mygamejj\Game;

class UpdateActionCommand extends BaseCommand
{
    private int $playerId;
    /**
     * @var Action
     */
    private $action;
    /**
     * @var Action
     */
    private $oldAction;


    public function __construct(int $playerId, $action)
    {
        $this->playerId = $playerId;
        $this->action = $action;
        $this->oldAction = Game::$instance->actionManager->getAction($this->action->stackId, $this->action->playerId, $this->action->id);
    }

    public function do()
    {
        Game::$instance->actionManager->updateAction($this->action);
    }

    public function undo()
    {
        Game::$instance->actionManager->updateAction($this->oldAction);
    }
}