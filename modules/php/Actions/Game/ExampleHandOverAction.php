<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\Actions\Game;

use Bga\Games\mygamejj\Actions\Action;
use Bga\Games\mygamejj\Actions\ChangeActivePlayerAction;
use Bga\Games\mygamejj\Commands\GainActionsCommand;
use Bga\Games\mygamejj\Game;

/**
 * Example hand-over (placeholder game, replace it): during your turn the next player takes an ExampleAction, then the
 * turn comes back to you. Shows how another player acts in the middle of a turn: queue the other player's actions
 * (ending with a ChangeActivePlayerAction back) on their own stack, and a ChangeActivePlayerAction to them on yours.
 * Switching players can't be undone (the player confirms it).
 */
class ExampleHandOverAction extends Action
{
    public function getActionDescription(): string
    {
        return clienttranslate('let the next player score');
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
        $otherId = Game::$instance->getPlayerAfter($this->playerId);

        // the other player's part, as two stacks (the newest stack runs first): their ExampleAction, then (once that
        // stack is empty) back to the turn player. One stack would run the switch-back first: it auto-resolves while
        // the other player has nothing to undo yet.
        Game::$instance->commandManager->addCommand($this->playerId, new GainActionsCommand($otherId, null, [
            new ChangeActivePlayerAction($otherId, $this->playerId),
        ]));
        Game::$instance->commandManager->addCommand($this->playerId, new GainActionsCommand($otherId, null, [
            new ExampleAction($otherId),
        ]));
        // the turn player's part: switch to the other player (then the turn continues where it was)
        Game::$instance->commandManager->addCommand($this->playerId, new GainActionsCommand($this->playerId, $this->stackId, [
            new ChangeActivePlayerAction($this->playerId, $otherId),
        ]));

        parent::do($input);
    }
}
