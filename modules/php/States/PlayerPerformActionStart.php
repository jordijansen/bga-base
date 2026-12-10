<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\VisibleSystemException;
use Bga\Games\mygamejj\Commands\SetGlobalVariableCommand;
use Bga\Games\mygamejj\Commands\SkipActionsCommand;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;
use Bga\Games\mygamejj\States\Traits\FreeActionsTrait;
use Bga\Games\mygamejj\States\Traits\UndoGameStateTrait;
use Bga\Games\mygamejj\Utils\ArrayUtils;
use stdClass;

/**
 * Part of the Action Framework
 *
 * The PlayerPerformActionConfirm lets the Player Confirm their moves. They can choose to Undo or Confirm (and most likely end their turn).
 */
class PlayerPerformActionStart extends GameState
{
    use UndoGameStateTrait;
    use FreeActionsTrait;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct($game,
            id: Constants::ST_PLAYER_PERFORM_ACTION_START,
            type: StateType::ACTIVE_PLAYER,
            description: clienttranslate('${actplayer} must choose'),
            descriptionMyTurn: clienttranslate('${you} must choose'),
        );
    }

    public function getArgs(): array
    {
        $playerId = intval(Game::$instance->getActivePlayerId());

        $actions = Game::$instance->actionManager->getAllActionsForPlayer(Game::$instance->actionManager->getCurrentStackId($playerId), $playerId);
        $skipActions = array_filter($actions, fn($action) => $action->canSkip());

        $canSkipRemainingActions = false;
        if (sizeof($actions) > 0 && sizeof($actions) === sizeof($skipActions)) {
            $canSkipRemainingActions = true;
        }

        return [
            'actions' => $actions,
            'canSkipRemainingActions' => $canSkipRemainingActions,
            'canUndoMoves' => Game::$instance->commandManager->hasCommands($playerId),
            'undoPoints' => Game::$instance->commandManager->countUndoPoints($playerId),
            ...$this->getFreeActionArgs($playerId),
        ];
    }

    #[PossibleAction]
    public function actEnterAction(int $actionId, int $activePlayerId, array $args) {
        if (!in_array($actionId, ArrayUtils::array_ids($args['actions']))) {
            throw new VisibleSystemException('Action not allowed!');
        }

        $action = Game::$instance->actionManager->toActionObject($actionId);
        if ($action->isDisabled()) {
            throw new VisibleSystemException('Action is disabled!');
        }

        if ($action->needsInput()) {
            $action->onEntered();
            Game::$instance->globals->set(Constants::CURRENT_ACTION_ID_ .$activePlayerId, $action->id);
            return PlayerPerformAction::class;
        } else {
            $action->do(new stdClass());
            return;
        }
    }

    #[PossibleAction]
    public function actSkipActions(int $activePlayerId, array $args) {
        if (!$args['canSkipRemainingActions']) {
            throw new VisibleSystemException('You can only skip if only skip actions remain');
        }

        Game::$instance->commandManager->addCommand($activePlayerId, new SkipActionsCommand($activePlayerId));
        return PerformActionsStart::class;
    }

    function zombie(int $playerId) {
        $args = $this->getArgs();
        foreach ($args['actions'] as $action) {
            if (!$action->isDisabled()) {
                return $this->actEnterAction($action->id, $playerId, $args);
            }
        }

        if ($args['canSkipRemainingActions']) {
            return $this->actSkipActions($playerId, $args);
        }
        throw new VisibleSystemException('Unable to manage Zombie for PlayerPerformActionStart State');
    }
}