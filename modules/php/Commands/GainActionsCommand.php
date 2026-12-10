<?php

namespace Bga\Games\mygamejj\Commands;


use Bga\Games\mygamejj\Game;

class GainActionsCommand extends BaseCommand
{
    private int $playerId;
    private ?string $stackId;
    private $actions;

    public function __construct(int $playerId, ?string $stackId, $actions)
    {
        $this->playerId = $playerId;
        $this->stackId = $stackId;
        $this->actions = $actions;

        // ADD THEM IN CONSTRUCTOR, SO WE ALSO SAVE THE ACTION IDs (so they can be deleted)
        $stackId = $this->stackId;
        if ($this->stackId === null) {
            $stackId = Game::$instance->actionManager->startStack($this->playerId);
        }
        Game::$instance->actionManager->addActions($stackId, $this->playerId, $this->actions);
    }


    public function do()
    {
        // NOTHING
    }

    public function undo()
    {
        foreach ($this->actions as $action) {
            if ($action->id !== null) {
                Game::$instance->actionManager->delete($action);
            }
        }
    }
}