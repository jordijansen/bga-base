<?php

namespace Bga\Games\mygamejj\Actions;


use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;
use Bga\Games\mygamejj\Utils\ArrayUtils;
use BgaVisibleSystemException;
use JsonSerializable;
use stdClass;

class ChangeActivePlayerAction extends Action implements JsonSerializable
{
    public int $newPlayerId;

    public function __construct(int $playerId, int $newPlayerId)
    {
        parent::__construct($playerId);
        $this->newPlayerId = $newPlayerId;
    }

    public function isAutoResolve(): bool
    {
        return !Game::$instance->commandManager->hasCommands($this->playerId);
    }

    public function needsInput(): bool
    {
        return false;
    }

    public function getActionDescription(): string
    {
        return clienttranslate('Switch turn to ${player_name}');
    }

    public function getActionDescriptionArgs(): array
    {
        return [
            'player_name' => Game::$instance->getPlayerNameById($this->newPlayerId)
        ];
    }

    public function canBeUndone(): bool
    {
        return false;
    }

    public function confirmationWarning()
    {
        return clienttranslate('This will switch turns to another player, you will not be able to undo past this point.');
    }

    public function stateAfterAction()
    {
        return Constants::ST_PERFORM_ACTIONS_START_CHANGE_PLAYER;
    }

    public function getActionArgs()
    {
        return [];
    }

    public function do(?object $input)
    {
        Game::$instance->globals->set(Constants::PERFORM_ACTIONS_CHANGE_PLAYER_ID, $this->newPlayerId);
        parent::do($input);
    }

    public function zombie()
    {
        $input = new stdClass();
        $this->do($input);
    }
}