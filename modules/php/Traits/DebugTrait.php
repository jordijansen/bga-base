<?php

namespace Bga\Games\mygamejj\Traits;

use Bga\Games\mygamejj\Constants;

/**
 * Debug helpers, called from the BGA Studio chat or debug panel (and by the Studio specs). Only `debug_*` methods are
 * callable.
 */
trait DebugTrait
{
    function debug_finalScoring()
    {
        $this->gamestate->jumpToState(Constants::ST_FINAL_SCORING);
    }

    /** Plays $moves zombie moves (every state's zombie()), or until the game ends. Used by the zombie spec. */
    function debug_playZombieMoves(int $moves = 1)
    {
        $this->bga->debug->playUntil(fn(int $count) => $count >= $moves || $this->gamestate->getCurrentMainStateId() === 99);
    }
}
