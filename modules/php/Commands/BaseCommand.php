<?php

namespace Bga\Games\mygamejj\Commands;

class BaseCommand
{
    protected ?string $source = '';

    public function do()
    {
    }

    public function undo()
    {
    }

    public function setSource(?string $source): BaseCommand
    {
        $this->source = $source;
        return $this;
    }
}