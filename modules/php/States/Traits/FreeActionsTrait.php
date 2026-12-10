<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\States\Traits;

use Bga\Games\mygamejj\Actions\Action;

/**
 * Part of the Action Framework
 *
 * Free actions ("anytime" actions) the active player can use during the action engine states (PlayerPerformActionStart,
 * PlayerPerformAction, PlayerPerformActionConfirm). Add the game's free actions here:
 *  - add their availability to getFreeActionArgs() (merged into the state args, read by the client's UndoGameState)
 *  - add #[PossibleAction] act* methods that queue an Action on a new stack (ActionManager::startStack)
 * While a free action is usable, the Confirm step is not skipped automatically.
 */
trait FreeActionsTrait
{
    /** Extra state args describing the usable free actions. $action is the pending action in PlayerPerformAction (see Action::allowsFreeActions). */
    public function getFreeActionArgs(int $playerId, ?Action $action = null): array
    {
        return [];
    }

    public function hasFreeActions(int $playerId): bool
    {
        foreach ($this->getFreeActionArgs($playerId) as $value) {
            if (!empty($value)) {
                return true;
            }
        }
        return false;
    }
}
