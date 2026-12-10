<?php

namespace Bga\Games\mygamejj\Commands;


use Bga\Games\mygamejj\Game;

class SetGlobalVariableCommand extends BaseCommand
{
    public string $key;
    public $oldValue;
    public $newValue;

    public function __construct(string $key, $newValue, $default = null)
    {
        $this->key = $key;
        $this->oldValue = Game::$instance->globals->get($key, $default);
        $this->newValue = $newValue;
    }


    public function do()
    {
        Game::$instance->globals->set($this->key, $this->newValue);
    }

    public function undo()
    {
        Game::$instance->globals->set($this->key, $this->oldValue);
    }
}