<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\Commands\Game;

use Bga\GameFramework\NotificationMessage;
use Bga\Games\mygamejj\Commands\BaseCommand;
use Bga\Games\mygamejj\Game;

/** Example command (placeholder game): changes a player's score, with undo. The score counter notifies the client itself. */
class GainScoreCommand extends BaseCommand
{
    public function __construct(public int $playerId, public int $amount)
    {
    }

    public function do()
    {
        Game::$instance->bga->playerScore->inc($this->playerId, $this->amount,
            new NotificationMessage(clienttranslate('${player_name} scores ${absInc} point(s)'), ['playerId' => $this->playerId]));
    }

    public function undo()
    {
        // empty message: no log line, but the client's score counter is updated
        Game::$instance->bga->playerScore->inc($this->playerId, -$this->amount, new NotificationMessage());
    }
}
