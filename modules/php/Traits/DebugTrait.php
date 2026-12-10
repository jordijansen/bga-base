<?php

namespace Bga\Games\mygamejj\Traits;

use Bga\Games\mygamejj\Constants;

/**
 * Debug helpers, called from the BGA Studio chat or debug panel. Only `debug_*` methods are callable.
 */
trait DebugTrait
{
    function debug_finalScoring()
    {
        $this->gamestate->jumpToState(Constants::ST_FINAL_SCORING);
    }
}
