<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\mygamejj\Actions\Action;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;
use stdClass;

/**
 * Part of the Action Framework
 *
 * The PerformActionsStart state will dispatch the player to the correct State based on the action(s) they can perform.
 */
class PerformActionsStart extends GameState
{
    function __construct(
        protected Game $game,
    ) {
        parent::__construct($game,
            id: Constants::ST_PERFORM_ACTIONS_START,
            type: StateType::GAME,
        );
    }

    public function getArgs(): array
    {
        return [
            '_no_notify' => true
        ];
    }

    function onEnteringState(int $activePlayerId) {
        $playerId = $activePlayerId;

        $stackId = Game::$instance->actionManager->getCurrentStackId($playerId);
        if ($stackId !== null) {
            $actions = Game::$instance->actionManager->getAllActionsForPlayer($stackId, $playerId);
            if (sizeof($actions) > 0) {
                // AUTOMATIC ACTIVATE AUTO RESOLVE ACTIONS IF AVAILABLE
                $autoResolveActions = array_filter($actions, fn($action) => !$action->isDisabled() && $action->isAutoResolve());
                if (sizeof($autoResolveActions) > 0) {
                    return $this->executeAllAutoResolveActions($playerId, $stackId, $autoResolveActions);
                }

                if (sizeof($actions) === 1) {
                    // IF THERE IS ONLY 1 ACTION WE SOMETIMES CAN IMMEDIATELY ENTER IT
                    /**
                     * @var Action $action
                     */
                    $action = current($actions);
                    if (!$action->isDisabled() && $action->needsInput()) {
                        $action->onEntered();
                        Game::$instance->globals->set(Constants::CURRENT_ACTION_ID_ .$playerId, $action->id);
                        return PlayerPerformAction::class;
                    }
                }

                return PlayerPerformActionStart::class;
            } else {
                // NO ACTIONS REMAIN IN THIS STACK
                Game::$instance->actionManager->endStack($playerId, $stackId);
                return PerformActionsStart::class;
            }
        } else {
            return PlayerPerformActionConfirm::class;
        }
    }

    private function executeAllAutoResolveActions($playerId, $stackId, $actions) : int
    {
        $stateAfterActions = Constants::ST_PERFORM_ACTIONS_START;
        while (sizeof($actions) > 0) {
            $canUndoBeforeAction = Game::$instance->commandManager->hasCommands($playerId);
            $action = array_pop($actions);
            $input = new stdClass();
            $input->_noRedirect = true;
            $action->do($input);
            $stateAfterActions = $action->stateAfterAction();

            if (!$canUndoBeforeAction) {
                Game::$instance->commandManager->clearCommandsForPlayer($playerId);
            }

            // REFETCH ACTIONS AS DISABLED OR AUTO RESOLVE STATUS CAN CHANGE FROM OTHER ACTIONS.
            $actions = Game::$instance->actionManager->getAllActionsForPlayer($stackId, $playerId);
            $actions = array_filter($actions, fn($action) => !$action->isDisabled() && $action->isAutoResolve());
        }
        return $stateAfterActions;
    }
}