<?php

namespace Bga\Games\mygamejj\Actions;

use BgaVisibleSystemException;
use JsonSerializable;

class DummyAction extends Action implements JsonSerializable
{
    public function __construct(int $playerId)
    {
        parent::__construct($playerId);
    }

    public function getActionDescription(): string
    {
        return 'dummy action ${iconPlaceholder}';
    }

    public function getActionDescriptionArgs(): array
    {
        return [
            'iconPlaceholder' => 'test'
        ];
    }

    public function canSkip(): bool
    {
        return true;
    }

    public function isAutoResolve(): bool
    {
        return false;
    }

    public function getActionArgs()
    {
        return [
            'actions' => [new Choose1Action($this->playerId, []), new Choose2Action($this->playerId, [])],
        ];
    }

    public function do(?object $input)
    {
        $this->validateInput($input);

        parent::do($input);
    }

    private function validateInput(?object $input)
    {
        $args = $this->getActionArgs();

    }

    public function zombie()
    {
        throw new BgaVisibleSystemException('Unable to perform zombie action for '.get_class($this));
    }
}