<?php

namespace Bga\Games\mygamejj\Commands;

use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;
use Bga\Games\mygamejj\Utils\ReflectionUtils;
use ReflectionClass;

class CommandManager
{
    private $isFirstCommand = [];

    function addCommand(int $playerId, BaseCommand $command)
    {
        if ($playerId === Constants::RIVAL_ID) {
            $command->do();
            return;
        }

        if (!in_array($playerId, $this->isFirstCommand)) {
            $this->isFirstCommand[] = $playerId;
            $this->addCommand($playerId, new StoreUndoPointCommand($playerId));
        }

        $jsonObject = json_encode(ReflectionUtils::extractAllPropertyValues($command));
        $className = get_class($command);
        $className = str_replace("\\", "\\\\", $className);
        Game::$instance->DbQuery("INSERT INTO `command_log`(`player_id`, `name`, `value`) VALUES ($playerId, '".$className."', '$jsonObject')");

        $command->do();
    }

    function addCommands(int $playerId, BaseCommand ...$commands)
    {
        foreach ($commands as $command) {
            $this->addCommand($playerId, $command);
        }
    }

    function hasCommands(int $playerId): bool
    {
        return intval(Game::$instance->getUniqueValueFromDB("SELECT count(1) from `command_log` WHERE player_id = ".$playerId)) > 0;
    }

    /** Number of undo checkpoints (one per undoable step) the player can go back to. */
    function countUndoPoints(int $playerId): int
    {
        return intval(Game::$instance->getUniqueValueFromDB("SELECT count(1) from `command_log` WHERE player_id = ".$playerId." AND `name` LIKE '%StoreUndoPointCommand'"));
    }

    public function removeLastCommand($playerId): BaseCommand
    {
        $idsToRemove = Game::$instance->getCollectionFromDB("SELECT id FROM `command_log` WHERE player_id = ". $playerId ." ORDER BY id DESC");
        $lastCommandRemoved = null;
        foreach ($idsToRemove as $id => $obj) {
            $lastCommandRemoved = $this->removeCommand(intval($id), $playerId, false);
            if (str_ends_with(get_class($lastCommandRemoved), "StoreUndoPointCommand")) {
                break;
            }
        }
        return $lastCommandRemoved;
    }

    public function removeAllCommands($playerId): BaseCommand
    {
        $idsToRemove = Game::$instance->getCollectionFromDB("SELECT id FROM `command_log` WHERE player_id = ". $playerId ." ORDER BY id DESC");
        $lastCommandRemoved = null;
        foreach ($idsToRemove as $id => $obj) {
            $lastCommandRemoved = $this->removeCommand(intval($id), $playerId, false);
        }
        return $lastCommandRemoved;
    }

    public function clearCommands()
    {
        Game::$instance->DbQuery("DELETE FROM `command_log`");
        $this->isFirstCommand = [];
    }

    public function clearCommandsForPlayer(int $playerId)
    {
        Game::$instance->DbQuery("DELETE FROM `command_log` WHERE player_id = $playerId");
        $this->isFirstCommand = array_values(array_filter($this->isFirstCommand, fn($pId) => $pId !== intval($playerId)));
    }

    public function getAllCommands()
    {
        $ids = Game::$instance->getCollectionFromDB("SELECT id FROM `command_log` ORDER BY id ASC");
        return array_map(fn($id) => $this->toCommandObject($id), array_keys($ids));
    }

    private function removeCommand($id, $playerId, $updateScore = true) {
        $command = $this->toCommandObject($id);
        Game::$instance->DbQuery("DELETE FROM `command_log` WHERE id = " .$id);
        $command->undo();

        return $command;
    }

    private function toCommandObject($id): BaseCommand
    {
        $commandFromDb = current(Game::$instance->getCollectionFromDB("SELECT * FROM `command_log` WHERE id = ".$id));
        $commandFromDbValue = json_decode($commandFromDb['value']);
        $classId = $commandFromDb['name'];
        return ReflectionUtils::rebuildAllPropertyValues($commandFromDbValue, $classId);
    }
}