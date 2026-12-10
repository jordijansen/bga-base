<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\States\Traits;

use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\VisibleSystemException;
use Bga\Games\mygamejj\Actions\Action;
use Bga\Games\mygamejj\Actions\Game\ExampleBonusAction;
use Bga\Games\mygamejj\Actions\Game\ExampleHandOverAction;
use Bga\Games\mygamejj\Commands\GainActionsCommand;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;
use Bga\Games\mygamejj\States\PerformActionsStart;

/**
 * Part of the Action Framework
 *
 * Free actions ("anytime" actions) the active player can use during the action engine states (PlayerPerformActionStart,
 * PlayerPerformAction, PlayerPerformActionConfirm). Add the game's free actions here:
 *  - add their availability to getFreeActionArgs() (merged into the state args, read by the client's UndoGameState)
 *  - add #[PossibleAction] act* methods that queue an Action on a new stack (GainActionsCommand with stack null)
 * While a free action is usable, the Confirm step is not skipped automatically.
 *
 * The two example free actions (canExampleBonus / canExampleHandOver) belong to the placeholder game: replace them.
 */
trait FreeActionsTrait
{
    /** Extra state args describing the usable free actions. $action is the pending action in PlayerPerformAction (see Action::allowsFreeActions). */
    public function getFreeActionArgs(int $playerId, ?Action $action = null): array
    {
        // only on the player's own turn (not while another player acts during it)
        $ownTurn = intval(Game::$instance->globals->get(Constants::TURN_PLAYER_ID, 0)) === $playerId;
        return [
            'canExampleBonus' => $ownTurn && !Game::$instance->globals->get(Constants::EXAMPLE_BONUS_USED, false),
            'canExampleHandOver' => $ownTurn && Game::$instance->getPlayersNumber() > 1,
        ];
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

    #[PossibleAction]
    public function actExampleBonus(int $activePlayerId, array $args)
    {
        if (!($args['canExampleBonus'] ?? false)) {
            throw new VisibleSystemException('The bonus can not be used now');
        }
        Game::$instance->commandManager->addCommand($activePlayerId,
            new GainActionsCommand($activePlayerId, null, [new ExampleBonusAction($activePlayerId)]));
        return PerformActionsStart::class;
    }

    #[PossibleAction]
    public function actExampleHandOver(int $activePlayerId, array $args)
    {
        if (!($args['canExampleHandOver'] ?? false)) {
            throw new VisibleSystemException('The hand-over can not be used now');
        }
        Game::$instance->commandManager->addCommand($activePlayerId,
            new GainActionsCommand($activePlayerId, null, [new ExampleHandOverAction($activePlayerId)]));
        return PerformActionsStart::class;
    }
}
