<?php

namespace Bga\Games\mygamejj\Actions;


use Bga\GameFramework\VisibleSystemException;
use Bga\Games\mygamejj\Commands\CompleteActionCommand;
use Bga\Games\mygamejj\Commands\SkipActionCommand;
use Bga\Games\mygamejj\Game;
use Bga\Games\mygamejj\Utils\ArrayUtils;
use BgaVisibleSystemException;
use JsonSerializable;
use stdClass;

class Choose1Action extends Action implements JsonSerializable
{
    public array $actionIds;
    public ?string $customMessage = null;
    private bool $mayChooseNone = false;

    public function __construct(int $playerId, array $actionIds, ?string $customMessage = null)
    {
        parent::__construct($playerId);
        $this->actionIds = $actionIds;
        $this->customMessage = $customMessage;
    }

    public function isAutoResolve(): bool
    {
        return false;
    }

    public function getActionDescription(): string
    {
        if ($this->customMessage != null) {
            return $this->customMessage;
        }
        if ($this->canSkip === true) {
            return clienttranslate('may choose 1 (${source})');
        }
        return clienttranslate('must choose 1 (${source})');
    }

    public function getActionDescriptionArgs(): array
    {
        return [
            'i18n' => ['source'],
            'source' => $this->source,
        ];
    }

    public function getActionArgs()
    {
        return [
            'actions' => Game::$instance->actionManager->getActions($this->actionIds),
        ];
    }

    public function do(?object $input)
    {
        $this->validateInput($input);

        if (property_exists($input, 'actionId')) {
            $actionsToDelete = array_filter(Game::$instance->actionManager->getActions($this->actionIds), fn($act) => $act->id !== $input->actionId);
        } else {
            $actionsToDelete = Game::$instance->actionManager->getActions($this->actionIds);
        }
        foreach ($actionsToDelete as $action) {
            Game::$instance->commandManager->addCommand($this->playerId, new CompleteActionCommand($action->id));
        }

        parent::do($input);
    }

    public function skip()
    {
        parent::skip();

        $actionsToDelete = Game::$instance->actionManager->getActions($this->actionIds);
        foreach ($actionsToDelete as $action) {
            Game::$instance->commandManager->addCommand($this->playerId, new CompleteActionCommand($action->id));
        }
    }

    private function validateInput(?object $input)
    {
        $args = $this->getActionArgs();

        if (!in_array($input->actionId, ArrayUtils::array_ids($args['actions']))) {
            throw new VisibleSystemException('Grow option not allowed!');
        }
    }

    public function zombie()
    {
        $input = new stdClass();

        $args = $this->getActionArgs();
        $actions = $args['actions'];
        shuffle($actions);
        foreach ($actions as $action) {
            if (!$action->isDisabled()) {
                $input->actionId = $action->id;
                $this->do($input);
                return;
            }
        }

        if ($this->canSkip()) {
            new SkipActionCommand($this->id)->do();
            return;
        }

        throw new BgaVisibleSystemException('Unable to resolve zombie action for Choose1Action');
    }
}