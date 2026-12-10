<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\States;

use Bga\GameFramework\Actions\Types\JsonParam;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\UserException;
use Bga\GameFramework\VisibleSystemException;
use Bga\Games\mygamejj\Actions\Action;
use Bga\Games\mygamejj\Commands\SkipActionCommand;
use Bga\Games\mygamejj\Commands\SkipActionsCommand;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;
use Bga\Games\mygamejj\States\Traits\FreeActionsTrait;
use Bga\Games\mygamejj\States\Traits\UndoGameStateTrait;
use stdClass;

class PlayerPerformAction extends GameState
{
    use UndoGameStateTrait;
    use FreeActionsTrait;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct($game,
            id: Constants::ST_PLAYER_PERFORM_ACTION,
            type: StateType::ACTIVE_PLAYER,
            description: clienttranslate('${actplayer}: ${actDescription}'),
            descriptionMyTurn: clienttranslate('${you}: ${actDescription}'),
        );
    }

    public function getArgs(): array
    {
        $playerId = intval(Game::$instance->getActivePlayerId());

        $actionId = intval($this->globals->get(Constants::CURRENT_ACTION_ID_ .$playerId, null));
        $action = Game::$instance->actionManager->toActionObject($actionId);

        $private = $action->getPrivateActionArgs();
        return [
            ...($private !== null ? ['_private' => [$playerId => $private]] : []),
            'actDescription' => [
                'log' => $action->getActionDescription(),
                'args' => $action->getActionDescriptionArgs()
            ],
            'action' => $action,
            'canUndoMoves' => Game::$instance->commandManager->hasCommands($playerId),
            'undoPoints' => Game::$instance->commandManager->countUndoPoints($playerId),
            ...($action->allowsFreeActions() ? $this->getFreeActionArgs($playerId, $action) : []),
        ];
    }

    #[PossibleAction]
    public function actPerformAction(#[JsonParam(associative: false)] ?object $input, int $activePlayerId, array $args) {
        /**
         * @var $action Action
         */
        $action = $args['action'];

        if ($action->isDisabled()) {
            throw new VisibleSystemException('Action is not possible, action is disabled');
        }

        if (!$action->needsInput()) {
            throw new VisibleSystemException('Action needs no input!');
        }

        $action->do($input);
    }

    #[PossibleAction]
    public function actSkipAction(int $activePlayerId, array $args) {
        $action = $args['action'];
        if (!$action->canSkip()) {
            throw new VisibleSystemException('Action can not be skipped!');
        }

        Game::$instance->commandManager->addCommand($activePlayerId, new SkipActionsCommand($activePlayerId));
        return PerformActionsStart::class;
    }

    function zombie(int $playerId) {
        $actionId = intval($this->globals->get(Constants::CURRENT_ACTION_ID_ .$playerId, null));
        $action = Game::$instance->actionManager->getAction(Game::$instance->actionManager->getCurrentStackId($playerId), $playerId, $actionId);
        $action->zombie();
    }

}