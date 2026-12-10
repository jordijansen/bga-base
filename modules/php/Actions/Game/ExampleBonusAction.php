<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\Actions\Game;

use Bga\Games\mygamejj\Actions\Action;
use Bga\Games\mygamejj\Commands\Game\GainScoreCommand;
use Bga\Games\mygamejj\Commands\SetGlobalVariableCommand;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;

/**
 * Example free action (placeholder game, replace it): once per turn, score 1 point. Queued by
 * FreeActionsTrait::actExampleBonus on a new stack; resolves on its own (no input). The "used" flag is set with a
 * command, so Undo makes the free action available again.
 */
class ExampleBonusAction extends Action
{
    public function getActionDescription(): string
    {
        return clienttranslate('score 1 bonus point');
    }

    public function isAutoResolve(): bool
    {
        return true;
    }

    public function allowsFreeActions(): bool
    {
        return false;
    }

    public function do(?object $input)
    {
        Game::$instance->commandManager->addCommand($this->playerId, new SetGlobalVariableCommand(Constants::EXAMPLE_BONUS_USED, true, false));
        Game::$instance->commandManager->addCommand($this->playerId, new GainScoreCommand($this->playerId, 1));

        parent::do($input);
    }
}
