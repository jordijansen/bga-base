<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\Actions\Game;

use Bga\GameFramework\VisibleSystemException;
use Bga\Games\mygamejj\Actions\Action;
use Bga\Games\mygamejj\Commands\Game\GainScoreCommand;
use Bga\Games\mygamejj\Game;
use stdClass;

/**
 * Example action (placeholder game, replace it): choose how many points to score. Shows the pattern: args for the
 * client, input validation, a command for every change (undoable), parent::do() last, a random zombie move.
 * Input: points.
 */
class ExampleAction extends Action
{
    public function getActionDescription(): string
    {
        return clienttranslate('choose how many points to score');
    }

    public function getActionArgs()
    {
        return ['points' => [1, 2, 3]];
    }

    public function do(?object $input)
    {
        $points = (int)($input->points ?? 0);
        if (!in_array($points, $this->getActionArgs()['points'], true)) {
            throw new VisibleSystemException('Invalid points');
        }

        Game::$instance->commandManager->addCommand($this->playerId, new GainScoreCommand($this->playerId, $points));

        parent::do($input);
    }

    public function zombie()
    {
        $options = $this->getActionArgs()['points'];
        $input = new stdClass();
        $input->points = $options[bga_rand(0, count($options) - 1)];
        $this->do($input);
    }
}
